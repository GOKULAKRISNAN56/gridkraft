export type PhysicalUnit = 'mm' | 'cm' | 'inch' | 'px';

export type GridUnit = PhysicalUnit | 'box';

export type Orientation = 'portrait' | 'landscape';

export type LineStyle = 'solid' | 'dashed' | 'point';

export type LabelMode = 'all_boxes' | 'edges_only' | 'off';

export type LabelSize = 'smaller' | 'small' | 'medium' | 'large' | 'larger';

export type LabelFormat = '1-1' | '1-A' | 'A-1' | 'A-A' | 'A1' | '1,2,3';

export type ThemeId =
  | 'deep_navy'
  | 'dark_charcoal'
  | 'mauve_slate'
  | 'classic_light'
  | 'pastel_gradient';

export type EditorTab = 'canvas' | 'adjustments' | 'grid' | 'tools' | 'export';

export type DrawingToolType = 'pen' | 'line' | 'eraser';

export interface DrawingPoint {
  x: number; // normalized 0..1 relative to inner cropped image width
  y: number; // normalized 0..1 relative to inner cropped image height
}

export interface DrawingStroke {
  id: string;
  tool: DrawingToolType;
  color: string;
  widthPx: number;
  points: DrawingPoint[];
}

export interface DrawingState {
  strokes: DrawingStroke[];
  redoStack: DrawingStroke[];
}

export interface CropRect {
  left: number;   // 0..1
  top: number;    // 0..1
  right: number;  // 0..1
  bottom: number; // 0..1
}

export interface CanvasState {
  preset: string;
  canvasUnit?: PhysicalUnit;
  widthMm: number;
  heightMm: number;
  orientation: Orientation;
  borderValue: number;
  borderUnit: PhysicalUnit;
  borderColorHex?: string;
  borderOpacity?: number;
  cropRect: CropRect;
  rotationDeg: number;     // -45..45 fine straighten
  quarterTurns: number;    // 0, 1, 2, 3
  flipHorizontal: boolean;
}

export interface AdjustmentsState {
  brightness: number; // -1..1
  contrast: number;   // -1..1
  saturation: number; // -1..1
  hue: number;        // -180..180 deg
  grayscale: boolean;
  invert: boolean;
}

export interface GridState {
  visible: boolean;
  isCustomized?: boolean;
  opacity: number; // 0..1
  lineStyle: LineStyle;
  lineWidthPx: number;
  colorHex: string;
  diagonalColorHex?: string;
  diagonalOpacity?: number;
  labelColorHex?: string;
  labelOpacity?: number;
  boxWidth: number;
  boxHeight: number;
  unit: GridUnit;
  showDiagonals: boolean;
  showFrameBorder?: boolean;
  labelMode: LabelMode;
  labelSize: LabelSize;
  labelFormat: LabelFormat;
}

export interface ViewportState {
  scale: number;
  offsetX: number;
  offsetY: number;
  viewQuarterTurns: number;
  isRealSize: boolean;
  isLocked: boolean;
  isFullscreen: boolean;
  gridMasterOpacity?: number; // 0..1 non-destructive HideGrid multiplier in Tab 4
}

export interface Project {
  id: string;
  title: string;
  sourceDataUrl: string;
  thumbnailDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  createdAt: string;
  updatedAt: string;
  canvas: CanvasState;
  adjustments: AdjustmentsState;
  grid: GridState;
  viewport: ViewportState;
  drawing?: DrawingState;
}

export interface DefaultGridConfig {
  unit: GridUnit;
  boxWidth: number;
  boxHeight: number;
  lineStyle: LineStyle;
  lineWidthPx: number;
  opacity: number;
  showDiagonals: boolean;
  showFrameBorder?: boolean;
  labelMode: LabelMode;
  labelFormat: LabelFormat;
  colorHex: string;
}

export interface AppSettings {
  themeId: ThemeId;
  dpiCalibrationFactor: number; // multiplier around 1.0 (default 96 CSS dpi -> physical mm)
  defaultUnit: PhysicalUnit;
  defaultGrid: DefaultGridConfig;
  language?: string;
  isProUnlocked: boolean;
}

export const DEFAULT_CANVAS: CanvasState = {
  preset: 'Default',
  canvasUnit: 'px',
  widthMm: 210.0,
  heightMm: 297.0,
  orientation: 'portrait',
  borderValue: 0,
  borderUnit: 'cm',
  borderColorHex: '#ffffff',
  borderOpacity: 0,
  cropRect: { left: 0, top: 0, right: 1, bottom: 1 },
  rotationDeg: 0,
  quarterTurns: 0,
  flipHorizontal: false
};

export const DEFAULT_ADJUSTMENTS: AdjustmentsState = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  grayscale: false,
  invert: false
};

export const DEFAULT_GRID: GridState = {
  visible: true,
  isCustomized: false,
  opacity: 0.72,
  lineStyle: 'solid',
  lineWidthPx: 1,
  colorHex: '#2583F5',
  boxWidth: 5,
  boxHeight: 5,
  unit: 'cm',
  showDiagonals: false,
  showFrameBorder: true,
  labelMode: 'off',
  labelSize: 'medium',
  labelFormat: 'A-1'
};

export const DEFAULT_DRAWING: DrawingState = {
  strokes: [],
  redoStack: []
};

export const DEFAULT_VIEWPORT: ViewportState = {
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  viewQuarterTurns: 0,
  isRealSize: false,
  isLocked: false,
  isFullscreen: false,
  gridMasterOpacity: 1
};

export const DEFAULT_GRID_CONFIG: DefaultGridConfig = {
  unit: 'cm',
  boxWidth: 5,
  boxHeight: 5,
  lineStyle: 'solid',
  lineWidthPx: 1,
  opacity: 0.72,
  showDiagonals: false,
  showFrameBorder: true,
  labelMode: 'off',
  labelFormat: 'A-1',
  colorHex: '#2583F5'
};

export const DEFAULT_SETTINGS: AppSettings = {
  themeId: 'deep_navy',
  dpiCalibrationFactor: 1.0,
  defaultUnit: 'cm',
  defaultGrid: { ...DEFAULT_GRID_CONFIG },
  language: 'Default',
  isProUnlocked: false
};
