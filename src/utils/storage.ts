import {
  AppSettings,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_CANVAS,
  DEFAULT_DRAWING,
  DEFAULT_GRID,
  DEFAULT_GRID_CONFIG,
  DEFAULT_SETTINGS,
  DEFAULT_VIEWPORT,
  DefaultGridConfig,
  Project
} from '../types/project';
import { toMm } from './units';

const PROJECTS_KEY = 'grid_app_projects_v1';
const SETTINGS_KEY = 'grid_app_settings_v1';
const DB_NAME = 'GridAppArtistsDB';
const DB_STORE = 'kv';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export function validateImageFile(file: File): string | null {
  const mimeOk = file.type ? ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) : false;
  const extOk = ALLOWED_EXTENSIONS.test(file.name || '');
  if (!mimeOk && !extOk) {
    return 'Please select a JPG, JPEG, PNG, or WEBP image.';
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    return 'Image is too large (max 25 MB). Please choose a smaller file.';
  }
  return null;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllStoredProjects(): Promise<void> {
  await idbSet(PROJECTS_KEY, []);
  try {
    localStorage.removeItem(PROJECTS_KEY);
  } catch {
    // ignore
  }
}

export function estimateStorageUsageLabel(projects: Project[]): string {
  const bytes = projects.reduce(
    (sum, p) =>
      sum +
      (p.sourceDataUrl?.length ?? 0) +
      (p.thumbnailDataUrl?.length ?? 0) +
      JSON.stringify(p.drawing?.strokes ?? []).length,
    0
  );
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function loadProjects(): Promise<Project[]> {
  const items = await idbGet<Project[]>(PROJECTS_KEY);
  if (Array.isArray(items) && items.length > 0) {
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }
  return [];
}

export async function saveProjects(projects: Project[]): Promise<void> {
  await idbSet(PROJECTS_KEY, projects);
}

export async function loadSettings(): Promise<AppSettings> {
  const saved = await idbGet<Partial<AppSettings>>(SETTINGS_KEY);
  return {
    ...DEFAULT_SETTINGS,
    ...(saved ?? {}),
    defaultGrid: {
      ...DEFAULT_GRID_CONFIG,
      ...(saved?.defaultGrid ?? {})
    }
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await idbSet(SETTINGS_KEY, settings);
}

export function createProjectFromImage(
  title: string,
  sourceDataUrl: string,
  thumbnailDataUrl: string,
  imageWidth: number,
  imageHeight: number,
  defaultUnit: AppSettings['defaultUnit'],
  defaultGrid?: Partial<DefaultGridConfig>
): Project {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const gCfg = { ...DEFAULT_GRID_CONFIG, ...(defaultGrid ?? {}) };
  return {
    id,
    title,
    sourceDataUrl,
    thumbnailDataUrl,
    imageWidth,
    imageHeight,
    createdAt: now,
    updatedAt: now,
    canvas: {
      ...DEFAULT_CANVAS,
      preset: 'Default',
      canvasUnit: 'px',
      widthMm: toMm(imageWidth, 'px'),
      heightMm: toMm(imageHeight, 'px'),
      orientation: imageHeight >= imageWidth ? 'portrait' : 'landscape',
      borderValue: 0,
      borderUnit: defaultUnit,
      borderColorHex: '#ffffff',
      borderOpacity: 0,
      cropRect: { left: 0, top: 0, right: 1, bottom: 1 }
    },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    grid: {
      ...DEFAULT_GRID,
      unit: gCfg.unit ?? defaultUnit,
      boxWidth: gCfg.boxWidth,
      boxHeight: gCfg.boxHeight,
      lineStyle: gCfg.lineStyle,
      lineWidthPx: gCfg.lineWidthPx,
      opacity: gCfg.opacity,
      showDiagonals: gCfg.showDiagonals,
      labelMode: gCfg.labelMode,
      labelFormat: gCfg.labelFormat,
      colorHex: gCfg.colorHex,
      isCustomized: false
    },
    viewport: { ...DEFAULT_VIEWPORT },
    drawing: { ...DEFAULT_DRAWING, strokes: [], redoStack: [] }
  };
}

export async function processImageFile(file: File): Promise<{
  sourceDataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
}> {
  const validationErr = validateImageFile(file);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    el.src = rawUrl;
  });

  // Cap display proxy at 1800px max edge for smooth mobile editing & memory efficiency
  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const mainCanvas = document.createElement('canvas');
  mainCanvas.width = w;
  mainCanvas.height = h;
  const mainCtx = mainCanvas.getContext('2d');
  if (!mainCtx) throw new Error('Unable to initialize image canvas.');
  mainCtx.drawImage(img, 0, 0, w, h);
  const sourceDataUrl = mainCanvas.toDataURL('image/jpeg', 0.9);

  // Thumbnail (~300px max edge)
  const thumbScale = Math.min(1, 300 / Math.max(img.width, img.height));
  const tw = Math.max(1, Math.round(img.width * thumbScale));
  const th = Math.max(1, Math.round(img.height * thumbScale));
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = tw;
  thumbCanvas.height = th;
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(img, 0, 0, tw, th);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.78);

  return { sourceDataUrl, thumbnailDataUrl, width: w, height: h };
}

/**
 * Generates clean starter sample portraits using canvas art so the Recent strip
 * looks rich out-of-the-box on first load.
 */
export function buildSampleArtDataUrl(variant: number): {
  sourceDataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
} {
  const w = 600;
  const h = 840;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palettes = [
    ['#1d3557', '#457b9d', '#a8dadc', '#f1c2a2', '#264653'],
    ['#8f1d21', '#d9483b', '#f2b880', '#3d251e', '#f7ede2'],
    ['#7f5539', '#b08968', '#ddb892', '#e6ccb2', '#4a3222'],
    ['#1f3a4d', '#5c7c89', '#c7d3d4', '#f2d0b6', '#212529']
  ];
  const p = palettes[variant % palettes.length];

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, p[0]);
  bg.addColorStop(0.55, p[1]);
  bg.addColorStop(1, p[4]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(80 + i * 90, 120 + (i % 3) * 180, 60 + (i % 2) * 35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = p[4];
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.92, 230, 220, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p[3];
  ctx.fillRect(w / 2 - 42, h * 0.48, 84, 150);

  ctx.fillStyle = variant === 1 ? '#2e1b18' : variant === 2 ? '#a17347' : '#1f232c';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.36, 158, 195, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p[3];
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.38, 112, 146, 0, 0, Math.PI * 2);
  ctx.fill();

  const shade = ctx.createLinearGradient(w / 2 - 110, 0, w / 2 + 110, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.2)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(255,255,255,0.16)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.38, 112, 146, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(40,26,20,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 68, h * 0.335);
  ctx.quadraticCurveTo(w / 2 - 42, h * 0.322, w / 2 - 18, h * 0.338);
  ctx.moveTo(w / 2 + 18, h * 0.338);
  ctx.quadraticCurveTo(w / 2 + 42, h * 0.322, w / 2 + 68, h * 0.335);
  ctx.stroke();

  ctx.fillStyle = '#2d2320';
  ctx.beginPath();
  ctx.ellipse(w / 2 - 42, h * 0.362, 14, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(w / 2 + 42, h * 0.362, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130,80,60,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2, h * 0.36);
  ctx.lineTo(w / 2 - 8, h * 0.425);
  ctx.lineTo(w / 2 + 12, h * 0.428);
  ctx.stroke();

  ctx.fillStyle = variant === 1 ? '#b83c3c' : '#c97b6d';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.468, 34, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.moveTo(w / 2 - 115, h * 0.62);
  ctx.quadraticCurveTo(w / 2, h * 0.72, w / 2 + 115, h * 0.62);
  ctx.lineTo(w / 2 + 145, h * 0.74);
  ctx.quadraticCurveTo(w / 2, h * 0.85, w / 2 - 145, h * 0.74);
  ctx.closePath();
  ctx.fill();

  const sourceDataUrl = canvas.toDataURL('image/jpeg', 0.9);
  const thumb = document.createElement('canvas');
  thumb.width = 200;
  thumb.height = 280;
  thumb.getContext('2d')!.drawImage(canvas, 0, 0, 200, 280);
  const thumbnailDataUrl = thumb.toDataURL('image/jpeg', 0.75);

  return { sourceDataUrl, thumbnailDataUrl, width: w, height: h };
}
