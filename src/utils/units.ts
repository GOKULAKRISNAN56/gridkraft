export type PhysicalUnit = 'mm' | 'cm' | 'inch' | 'px';

// Standard 96 DPI mapping for px <-> mm conversion
const MM_PER_INCH = 25.4;
const PX_PER_INCH = 96;
const MM_PER_PX = MM_PER_INCH / PX_PER_INCH;

export function toMm(value: number, unit: PhysicalUnit | 'in'): number {
  if (!Number.isFinite(value)) return 0;
  switch (unit) {
    case 'cm':
      return value * 10;
    case 'inch':
    case 'in':
      return value * MM_PER_INCH;
    case 'px':
      return value * MM_PER_PX;
    case 'mm':
    default:
      return value;
  }
}

export function fromMm(mm: number, unit: PhysicalUnit | 'in'): number {
  if (!Number.isFinite(mm)) return 0;
  switch (unit) {
    case 'cm':
      return mm / 10;
    case 'inch':
    case 'in':
      return mm / MM_PER_INCH;
    case 'px':
      return mm / MM_PER_PX;
    case 'mm':
    default:
      return mm;
  }
}

export function clampBorderMm(
  borderValue: number,
  borderUnit: PhysicalUnit | 'in',
  canvasWidthMm: number,
  canvasHeightMm: number
): number {
  const raw = Math.max(0, toMm(borderValue, borderUnit));
  const maxAllowed = Math.max(0, Math.min(canvasWidthMm, canvasHeightMm) / 2 - 2);
  return Math.min(raw, maxAllowed);
}
