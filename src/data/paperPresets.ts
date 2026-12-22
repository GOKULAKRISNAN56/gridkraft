import { PhysicalUnit } from '../types/project';

export interface PaperPreset {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
  displayUnit: PhysicalUnit;
}

/** ISO A-series row (matches Row 1 of Canvas blue popup) */
export const ISO_PRESETS: PaperPreset[] = [
  { id: 'A0', label: 'A0', widthMm: 841.0, heightMm: 1189.0, displayUnit: 'cm' },
  { id: 'A1', label: 'A1', widthMm: 594.0, heightMm: 841.0, displayUnit: 'cm' },
  { id: 'A2', label: 'A2', widthMm: 420.0, heightMm: 594.0, displayUnit: 'cm' },
  { id: 'A3', label: 'A3', widthMm: 297.0, heightMm: 420.0, displayUnit: 'cm' },
  { id: 'A4', label: 'A4', widthMm: 210.0, heightMm: 297.0, displayUnit: 'cm' },
  { id: 'A5', label: 'A5', widthMm: 148.0, heightMm: 210.0, displayUnit: 'cm' }
];

/** Imperial canvas presets (matches Rows 2 & 3 of Canvas blue popup) */
export const INCH_PRESETS: PaperPreset[] = [
  { id: '9x12 inch', label: '9x12 inch', widthMm: 9 * 25.4, heightMm: 12 * 25.4, displayUnit: 'inch' },
  { id: '11x14 inch', label: '11x14 inch', widthMm: 11 * 25.4, heightMm: 14 * 25.4, displayUnit: 'inch' },
  { id: '14x17 inch', label: '14x17 inch', widthMm: 14 * 25.4, heightMm: 17 * 25.4, displayUnit: 'inch' },
  { id: '18x24 inch', label: '18x24 inch', widthMm: 18 * 25.4, heightMm: 24 * 25.4, displayUnit: 'inch' }
];

export const PAPER_PRESETS: PaperPreset[] = [...ISO_PRESETS, ...INCH_PRESETS];
