import assert from 'node:assert/strict';
import { toMm, fromMm, clampBorderMm } from '../src/utils/units.ts';
import { fitCropRectToAspect, containCropRectToAspect, zoomCropRect, zoomCropRectAtPoint, adaptCropRectToAspect, clampViewportScale, zoomViewportAtPoint, panCropRect, resizeCropRectLocked } from '../src/utils/cropMath.ts';
import { computeGridGeometry, formatCellLabel, formatColEdgeLabel, formatRowEdgeLabel, rowIndexToLetters } from '../src/utils/gridMath.ts';
import { rgbToHex, hexToRgb, rgbToHsl, rgbToHsv, hsvToRgb, rgbToLab, deltaE2000, deltaEToMatchPercent } from '../src/utils/colorMath.ts';
import { buildSingleImagePdfBlob } from '../src/utils/exportPdf.ts';

// 1. Unit conversions
assert.equal(toMm(5, 'cm'), 50);
assert.equal(toMm(1, 'inch'), 25.4);
assert.equal(Math.round(toMm(96, 'px') * 10) / 10, 25.4);
assert.equal(fromMm(100, 'cm'), 10);
assert.equal(Math.round(fromMm(25.4, 'px')), 96);
assert.equal(clampBorderMm(1, 'cm', 297, 420), 10);
assert.equal(clampBorderMm(500, 'cm', 297, 420), 146.5);

// 2. Grid geometry (A3 portrait minus 1cm border = 277x400 mm, box 5x5 cm = 50x50 mm)
const geom = computeGridGeometry(277, 400, 5, 5, 'cm', 'A-1');
assert.equal(geom.cols, 6); // ceil(277/50) = 6 (last clipped to 27mm)
assert.equal(geom.rows, 8); // 400/50 = 8
assert.equal(geom.cells[geom.cols - 1].wMm, 27); // partial edge box clipped cleanly
assert.equal(rowIndexToLetters(0), 'A');
assert.equal(rowIndexToLetters(25), 'Z');
assert.equal(rowIndexToLetters(26), 'AA');
assert.equal(formatCellLabel(0, 0, 6, 'A-1'), 'A-1');
assert.equal(formatCellLabel(0, 1, 6, '1-A'), '1-B');
assert.equal(formatCellLabel(1, 2, 6, '1-1'), '2-3');
assert.equal(formatCellLabel(0, 1, 6, 'A-A'), 'A-B');
assert.equal(formatCellLabel(1, 0, 6, '1,2,3'), '7');
assert.equal(formatRowEdgeLabel(0, '1-1'), '1');
assert.equal(formatColEdgeLabel(2, '1-1'), '3');
assert.equal(formatColEdgeLabel(1, '1-A'), 'B');

// 2b. Box division mode (exact 2 x 2 equal cells, zero partial edge clipping)
const boxGeom = computeGridGeometry(277, 400, 2, 2, 'box', '1-1');
assert.equal(boxGeom.cols, 2);
assert.equal(boxGeom.rows, 2);
assert.equal(boxGeom.cells.length, 4);
assert.equal(boxGeom.cells[0].wMm, 138.5);
assert.equal(boxGeom.cells[0].hMm, 200);

// 3. Color math (exact sample #dcb095 from Ref Page 7)
const rgb = hexToRgb('#dcb095');
assert.deepEqual(rgb, { r: 220, g: 176, b: 149 });
assert.equal(rgbToHex(rgb), '#dcb095');
const hsl = rgbToHsl(rgb);
assert.equal(hsl.h, 23); // ~22-23 deg warm peach

const labSelf = rgbToLab(rgb);
assert.equal(deltaE2000(labSelf, labSelf), 0);
assert.equal(deltaEToMatchPercent(0), 100);

// Round-trip HSV conversion for ColorPickerPopup
const redHsv = rgbToHsv({ r: 255, g: 0, b: 0 });
assert.equal(redHsv.h, 0);
assert.equal(redHsv.s, 1);
assert.equal(redHsv.v, 1);
assert.deepEqual(hsvToRgb(redHsv), { r: 255, g: 0, b: 0 });
assert.deepEqual(hsvToRgb(rgbToHsv(rgb)), rgb);

const burntOchreLab = rgbToLab(hexToRgb('#c98552'));
const de = deltaE2000(labSelf, burntOchreLab);
assert.ok(de > 0 && de < 25, `Expected close perceptual match, got dE=${de}`);

// 4. Crop aspect ratio locking (exact 736x1308 portrait -> A4 portrait 210x297)
const a4Crop = fitCropRectToAspect(736, 1308, 210 / 297);
assert.equal(Math.round((a4Crop.right - a4Crop.left) * 100), 100);
assert.ok(Math.abs((a4Crop.bottom - a4Crop.top) - (736 / 1308) / (210 / 297)) < 1e-4);

const shrunk = resizeCropRectLocked(a4Crop, 'se', -0.2, -0.2, 736, 1308, 210 / 297);
const shrunkAspect = ((shrunk.right - shrunk.left) * 736) / ((shrunk.bottom - shrunk.top) * 1308);
assert.ok(Math.abs(shrunkAspect - 210 / 297) < 0.01, `Expected A4 aspect lock, got ${shrunkAspect}`);

// 5. Zoom out to fit (contain) & free zoom/pan inside grid frame
const containA4 = containCropRectToAspect(736, 1308, 210 / 297);
assert.ok(containA4.left < 0 && containA4.right > 1, 'Expected horizontal letterbox margins for tall photo inside A4');
assert.equal(containA4.top, 0);
assert.equal(containA4.bottom, 1);

const zoomedOut = zoomCropRect(a4Crop, 0.5);
assert.ok((zoomedOut.right - zoomedOut.left) > (a4Crop.right - a4Crop.left), 'Expected wider window when zooming out');
const zoomedIn = zoomCropRect(a4Crop, 2.0);
assert.ok((zoomedIn.right - zoomedIn.left) < (a4Crop.right - a4Crop.left), 'Expected tighter window when zooming in');
const panned = panCropRect(zoomedOut, 0.1, -0.1);
assert.ok(panned.left < zoomedOut.left && panned.top > zoomedOut.top, 'Expected panCropRect to shift window opposite to drag');

// 6. Fixed paper canvas: anchored zoom, adapt on paper size change & out-of-bounds resize
const anchored = zoomCropRectAtPoint(containA4, 2.0, 0.25, 0.25);
const origAnchorX = containA4.left + 0.25 * (containA4.right - containA4.left);
const newAnchorX = anchored.left + 0.25 * (anchored.right - anchored.left);
assert.ok(Math.abs(origAnchorX - newAnchorX) < 1e-6, 'Expected anchored zoom to preserve point under pointer');

const adaptedA4 = adaptCropRectToAspect({ left: 0, top: 0, right: 1, bottom: 1 }, 736, 1308, 210 / 297);
assert.ok(adaptedA4.left < 0 && adaptedA4.right > 1, 'Expected Default -> A4 to contain photo with black side margins');

const adaptedZoomed = adaptCropRectToAspect({ left: 0.2, top: 0.2, right: 0.6, bottom: 0.6 }, 736, 1308, 297 / 420);
const adaptedCx = (adaptedZoomed.left + adaptedZoomed.right) / 2;
const adaptedCy = (adaptedZoomed.top + adaptedZoomed.bottom) / 2;
assert.ok(Math.abs(adaptedCx - 0.4) < 1e-4 && Math.abs(adaptedCy - 0.4) < 1e-4, 'Expected zoomed paper change to preserve center');

const expandedOut = resizeCropRectLocked(containA4, 'e', 0.2, 0, 736, 1308, 210 / 297, 0.05, true);
assert.ok((expandedOut.right - expandedOut.left) > (containA4.right - containA4.left), 'Expected outward handle drag to expand out-of-bounds margin');

// 7. Offline single-page PDF generator check (exact A4 MediaBox + valid xref offsets)
const fakeJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const pdfBlob = buildSingleImagePdfBlob(fakeJpeg, 1, 1, 210, 297);
assert.equal(pdfBlob.type, 'application/pdf');
const pdfText = new TextDecoder('latin1').decode(new Uint8Array(await pdfBlob.arrayBuffer()));
assert.ok(pdfText.startsWith('%PDF-1.4\n'), 'Expected PDF 1.4 header');
assert.ok(pdfText.includes('/MediaBox [0 0 595.28 841.89]'), 'Expected exact A4 MediaBox in points');
assert.ok(pdfText.includes('%%EOF'), 'Expected PDF EOF trailer');
const startXrefMatch = pdfText.match(/startxref\n(\d+)\n%%EOF/);
assert.ok(startXrefMatch, 'Expected startxref byte offset');
assert.equal(pdfText.slice(Number(startXrefMatch[1]), Number(startXrefMatch[1]) + 4), 'xref', 'Expected xref table at exact byte offset');

// 8. Shared synchronized viewport zoom across Adjust / Grid / Tools / Export (10% - 2,000%)
assert.equal(clampViewportScale(0.01), 0.1);
assert.equal(clampViewportScale(50), 20);
const zOut = zoomViewportAtPoint({ scale: 1, offsetX: 0, offsetY: 0 }, 0.25, 40, -20);
assert.equal(zOut.scale, 0.25);
assert.equal(zOut.offsetX, 30);
assert.equal(zOut.offsetY, -15);

console.log('ALL MATH TESTS PASSED');
