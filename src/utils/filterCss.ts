import { AdjustmentsState } from '../types/project';

/**
 * Generates a single CSS / Canvas2D filter string matching Module 03 specs.
 */
export function buildFilterCss(adj: AdjustmentsState): string {
  const brightness = Math.max(0, 1 + adj.brightness);
  const contrast = Math.max(0, 1 + adj.contrast);
  const saturate = Math.max(0, 1 + adj.saturation);
  const hue = adj.hue;
  const grayscale = adj.grayscale ? 100 : 0;
  const invert = adj.invert ? 100 : 0;

  return [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
    `hue-rotate(${hue.toFixed(1)}deg)`,
    `grayscale(${grayscale}%)`,
    `invert(${invert}%)`
  ].join(' ');
}
