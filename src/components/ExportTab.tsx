import React, { useMemo, useRef, useState } from 'react';
import { Download, Printer, RefreshCw, Share2 } from 'lucide-react';
import { Project } from '../types/project';
import { AppTheme } from '../data/themes';
import { renderProjectToDataUrl } from '../utils/exportImage';
import { buildSingleImagePdfBlob } from '../utils/exportPdf';
import { EditorCanvasView } from './EditorCanvasView';
import { NumericField } from './NumericField';

interface ExportTabProps {
  project: Project;
  theme: AppTheme;
}

type ExportFormat = '.png' | '.jpg' | '.pdf';
const FORMAT_OPTIONS: ExportFormat[] = ['.png', '.jpg', '.pdf'];

export const ExportTab: React.FC<ExportTabProps> = ({
  project
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 360, h: 480 });
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aspect = Math.max(0.1, project.canvas.widthMm / Math.max(1, project.canvas.heightMm));

  // Default resolution derived from canvas aspect ratio (matches 664 x 940 portrait A4 scale)
  const defaultRes = useMemo(() => {
    const baseHeight = 940;
    if (aspect <= 1) {
      return { w: Math.max(1, Math.round(baseHeight * aspect)), h: baseHeight };
    }
    return { w: baseHeight, h: Math.max(1, Math.round(baseHeight / aspect)) };
  }, [aspect]);

  const sanitizedTitle = useMemo(() => {
    const cleaned = project.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return cleaned || 'filename';
  }, [project.title]);

  const [filename, setFilename] = useState(sanitizedTitle);
  const [format, setFormat] = useState<ExportFormat>('.png');
  const [resW, setResW] = useState(defaultRes.w);
  const [resH, setResH] = useState(defaultRes.h);

  React.useEffect(() => {
    setResW(defaultRes.w);
    setResH(defaultRes.h);
  }, [defaultRes.w, defaultRes.h]);

  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setStageSize({ w: Math.max(200, r.width - 28), h: Math.max(200, r.height - 20) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 1800);
  };

  const handleWidthChange = (nextW: number) => {
    const w = Math.max(1, nextW);
    setResW(w);
    setResH(Math.max(1, Math.round(w / aspect)));
  };

  const handleHeightChange = (nextH: number) => {
    const h = Math.max(1, nextH);
    setResH(h);
    setResW(Math.max(1, Math.round(h * aspect)));
  };

  const handleReset = () => {
    setResW(defaultRes.w);
    setResH(defaultRes.h);
  };

  const getCleanFilename = (ext: ExportFormat) => {
    const base = filename.trim().replace(/[<>:"/\\|?*]+/g, '_') || 'filename';
    return `${base}${ext}`;
  };

  const openPrintWindow = (dataUrl: string) => {
    const { widthMm, heightMm } = project.canvas;
    const html = `<!doctype html><html><head><title>${getCleanFilename('.pdf')}</title><style>@page{size:${widthMm}mm ${heightMm}mm;margin:0;}body{margin:0;display:flex;align-items:center;justify-content:center;background:#fff;}img{width:100vw;height:100vh;object-fit:contain;}</style></head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      return;
    }

    // Fallback for popup-blocked browsers & Android Capacitor WebView: print via hidden iframe
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (!doc || !iframe.contentWindow) {
        iframe.remove();
        flash('Print unavailable here — download .pdf instead');
        return;
      }
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          flash('Print unavailable here — download .pdf instead');
        }
        window.setTimeout(() => iframe.remove(), 4000);
      };
      doc.open();
      doc.write(html);
      doc.close();
    } catch {
      flash('Print unavailable here — download .pdf instead');
    }
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      if (format === '.pdf') {
        const jpegUrl = await renderProjectToDataUrl(project, 'image/jpeg', 2200, resW, resH);
        const pdfBlob = buildSingleImagePdfBlob(
          jpegUrl,
          resW,
          resH,
          project.canvas.widthMm,
          project.canvas.heightMm
        );
        const blobUrl = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = getCleanFilename('.pdf');
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        flash(`Saved ${getCleanFilename('.pdf')}`);
        return;
      }
      const mime = format === '.jpg' ? 'image/jpeg' : 'image/png';
      const dataUrl = await renderProjectToDataUrl(project, mime, 2200, resW, resH);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = getCleanFilename(format);
      a.click();
      flash(`Saved ${getCleanFilename(format)}`);
    } catch {
      flash('Export failed — try a smaller resolution');
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    setBusy(true);
    try {
      const dataUrl = await renderProjectToDataUrl(project, 'image/png', 2200, resW, resH);
      openPrintWindow(dataUrl);
    } catch {
      flash('Could not prepare print sheet');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      let file: File;
      let downloadFallbackUrl: string;
      if (format === '.pdf') {
        const jpegUrl = await renderProjectToDataUrl(project, 'image/jpeg', 2200, resW, resH);
        const pdfBlob = buildSingleImagePdfBlob(
          jpegUrl,
          resW,
          resH,
          project.canvas.widthMm,
          project.canvas.heightMm
        );
        file = new File([pdfBlob], getCleanFilename('.pdf'), { type: 'application/pdf' });
        downloadFallbackUrl = URL.createObjectURL(pdfBlob);
      } else {
        const mime = format === '.jpg' ? 'image/jpeg' : 'image/png';
        const dataUrl = await renderProjectToDataUrl(project, mime, 2200, resW, resH);
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        file = new File([blob], getCleanFilename(format), { type: mime });
        downloadFallbackUrl = dataUrl;
      }
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: project.title });
      } else {
        const a = document.createElement('a');
        a.href = downloadFallbackUrl;
        a.download = file.name;
        a.click();
        flash('Share unavailable — downloaded instead');
      }
      if (downloadFallbackUrl.startsWith('blob:')) {
        window.setTimeout(() => URL.revokeObjectURL(downloadFallbackUrl), 2500);
      }
    } catch {
      // User cancelled share dialog
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="editor-workspace">
      <div
        ref={stageRef}
        className="editor-stage-area"
        onClick={() => setFormatMenuOpen(false)}
        style={{
          background: '#080F1C',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14
        }}
      >
        <EditorCanvasView
          project={project}
          showGrid={true}
          showBorderFrame={true}
          maxWidth={stageSize.w}
          maxHeight={stageSize.h}
        />

        {statusMsg && (
          <div
            style={{
              position: 'absolute',
              top: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '6px 14px',
              borderRadius: 16,
              background: '#2a76d9',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 500,
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)'
            }}
          >
            {statusMsg}
          </div>
        )}
      </div>

      <div
        className="editor-panel-area"
        onClick={() => setFormatMenuOpen(false)}
        style={{
          background: '#111C2E',
          padding: '12px 16px 16px',
          gap: 12,
          color: '#FFFFFF',
          position: 'relative'
        }}
      >
        {/* Row 1: Filename + Format (.png / .jpg / .pdf) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
          <span style={{ fontSize: 11.5, color: '#e6edf5', paddingLeft: 2 }}>Filename</span>
          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              height: 44,
              background: '#000000',
              border: '1px solid #6e7885',
              borderRadius: 5,
              overflow: 'hidden'
            }}
          >
            <input
              type="text"
              value={filename}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setFilename(e.target.value)}
              placeholder="filename"
              aria-label="Export filename"
              style={{
                flex: 1,
                minWidth: 0,
                border: 'none',
                borderRight: '1px solid #5c6672',
                background: '#000000',
                color: '#ffffff',
                fontSize: 15,
                padding: '0 10px',
                outline: 'none'
              }}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFormatMenuOpen((v) => !v);
              }}
              aria-label="Export file format"
              style={{
                width: 96,
                border: 'none',
                background: '#000000',
                color: '#ffffff',
                fontSize: 14.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 10px',
                cursor: 'pointer'
              }}
            >
              <span>{format}</span>
              <span style={{ fontSize: 10 }}>▼</span>
            </button>
          </div>

          {formatMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                bottom: 50,
                right: 0,
                width: 108,
                background: '#2583F5',
                borderRadius: 6,
                boxShadow: '0 8px 24px rgba(0,0,0,0.52)',
                zIndex: 80,
                padding: '4px 0',
                overflow: 'hidden'
              }}
            >
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setFormat(opt);
                    setFormatMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 16px',
                    border: 'none',
                    background: format === opt ? 'rgba(255,255,255,0.2)' : 'transparent',
                    color: '#ffffff',
                    fontSize: 14.5,
                    cursor: 'pointer'
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Row 2: Resolution (W x H with gold star) + Reset button */}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 11.5, color: '#e6edf5', paddingLeft: 2 }}>Resolution</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                height: 44,
                background: '#000000',
                border: '1px solid #6e7885',
                borderRadius: 5,
                overflow: 'hidden'
              }}
            >
              <NumericField
                value={resW}
                min={1}
                max={10000}
                ariaLabel="Export width in pixels"
                onChange={handleWidthChange}
                style={{
                  flex: 1,
                  height: '100%',
                  borderRight: '1px solid #5c6672',
                  padding: '0 6px'
                }}
                inputStyle={{ textAlign: 'center', fontSize: 15 }}
              />
              <span
                style={{
                  width: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRight: '1px solid #5c6672',
                  color: '#d8e0e8',
                  fontSize: 13
                }}
              >
                x
              </span>
              <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
                <NumericField
                  value={resH}
                  min={1}
                  max={10000}
                  ariaLabel="Export height in pixels"
                  onChange={handleHeightChange}
                  style={{ width: '100%', height: '100%', padding: '0 6px' }}
                  inputStyle={{ textAlign: 'center', fontSize: 15 }}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, color: '#e6edf5' }}>Reset</span>
            <button
              type="button"
              onClick={handleReset}
              title="Reset resolution"
              aria-label="Reset resolution"
              style={{
                width: 48,
                height: 44,
                borderRadius: 5,
                border: '1px solid #6e7885',
                background: '#000000',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={20} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Row 3: 3 Centered White Action Icons — Share | Print | Download */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-evenly',
            paddingTop: 6
          }}
        >
          <button
            type="button"
            disabled={busy}
            onClick={handleShare}
            title="Share image"
            aria-label="Share image"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              padding: 8,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.6 : 1,
              display: 'flex'
            }}
          >
            <Share2 size={24} strokeWidth={2.1} />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handlePrint}
            title="Print / Save as PDF"
            aria-label="Print or save PDF"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              padding: 8,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.6 : 1,
              display: 'flex'
            }}
          >
            <Printer size={25} strokeWidth={2.1} />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleDownload}
            title="Save / Download"
            aria-label="Save or download file"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              padding: 8,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.6 : 1,
              display: 'flex'
            }}
          >
            <Download size={25} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
};
