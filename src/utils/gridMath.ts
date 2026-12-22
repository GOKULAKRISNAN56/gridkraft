import type { GridUnit, LabelFormat } from '../types/project.ts';
import { toMm } from './units.ts';

export interface GridCell {
  row: number;
  col: number;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  label: string;
}

export interface GridGeometry {
  cols: number;
  rows: number;
  innerWidthMm: number;
  innerHeightMm: number;
  boxWidthMm: number;
  boxHeightMm: number;
  cells: GridCell[];
}

export function rowIndexToLetters(rowIndex: number): string {
  let n = rowIndex;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

export function formatRowEdgeLabel(row: number, format: LabelFormat): string {
  switch (format) {
    case '1-1':
    case '1-A':
    case '1,2,3':
      return `${row + 1}`;
    case 'A-1':
    case 'A-A':
    case 'A1':
    default:
      return rowIndexToLetters(row);
  }
}

export function formatColEdgeLabel(col: number, format: LabelFormat): string {
  switch (format) {
    case '1-A':
    case 'A-A':
      return rowIndexToLetters(col);
    case '1-1':
    case 'A-1':
    case 'A1':
    case '1,2,3':
    default:
      return `${col + 1}`;
  }
}

export function formatCellLabel(
  row: number,
  col: number,
  cols: number,
  format: LabelFormat
): string {
  const rowLetter = rowIndexToLetters(row);
  const colLetter = rowIndexToLetters(col);
  const rowNum = row + 1;
  const colNum = col + 1;
  switch (format) {
    case '1-1':
      return `${rowNum}-${colNum}`;
    case '1-A':
      return `${rowNum}-${colLetter}`;
    case 'A-A':
      return `${rowLetter}-${colLetter}`;
    case 'A1':
      return `${rowLetter}${colNum}`;
    case '1,2,3':
      return `${row * cols + col + 1}`;
    case 'A-1':
    default:
      return `${rowLetter}-${colNum}`;
  }
}

export function computeGridGeometry(
  innerWidthMm: number,
  innerHeightMm: number,
  boxWidth: number,
  boxHeight: number,
  unit: GridUnit,
  labelFormat: LabelFormat
): GridGeometry {
  const safeW = Math.max(1, innerWidthMm);
  const safeH = Math.max(1, innerHeightMm);

  let cols: number;
  let rows: number;
  let boxWidthMm: number;
  let boxHeightMm: number;

  if (unit === 'box') {
    // Divide canvas into exact boxWidth x boxHeight equal cells (no clipped edge boxes)
    cols = Math.min(80, Math.max(1, Math.round(boxWidth)));
    rows = Math.min(80, Math.max(1, Math.round(boxHeight)));
    boxWidthMm = safeW / cols;
    boxHeightMm = safeH / rows;
  } else {
    boxWidthMm = Math.max(2, toMm(Math.max(0.1, boxWidth), unit));
    boxHeightMm = Math.max(2, toMm(Math.max(0.1, boxHeight), unit));
    // Cap max cells for browser rendering safety
    const rawCols = Math.ceil(safeW / boxWidthMm - 1e-6);
    const rawRows = Math.ceil(safeH / boxHeightMm - 1e-6);
    cols = Math.min(80, Math.max(1, rawCols));
    rows = Math.min(80, Math.max(1, rawRows));
  }

  const cells: GridCell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const xMm = c * boxWidthMm;
      const yMm = r * boxHeightMm;
      const wMm = Math.min(boxWidthMm, Math.max(0, safeW - xMm));
      const hMm = Math.min(boxHeightMm, Math.max(0, safeH - yMm));
      if (wMm <= 0.01 || hMm <= 0.01) continue;
      cells.push({
        row: r,
        col: c,
        xMm,
        yMm,
        wMm,
        hMm,
        label: formatCellLabel(r, c, cols, labelFormat)
      });
    }
  }

  return {
    cols,
    rows,
    innerWidthMm: safeW,
    innerHeightMm: safeH,
    boxWidthMm,
    boxHeightMm,
    cells
  };
}
