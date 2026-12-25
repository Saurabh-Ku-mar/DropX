import {PDFDocument} from 'pdf-lib';

export type ImageOutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type PassportPresetId = 'in_35x45' | 'us_51x51' | 'visa_25x35' | 'stamp_20x25';
export type SheetPaperId = 'A4' | 'A3' | '4x6' | 'Legal' | 'Letter' | 'Custom';
export type BgReplaceMode = 'none' | 'white' | 'blue' | 'gray' | 'transparent' | 'custom';

export interface ImageEditState {
  crop: {top: number; right: number; bottom: number; left: number};
  rotation: number; // multiples of 90
  straighten: number; // -15..15
  flipH: boolean;
  flipV: boolean;
  resizeEnabled: boolean;
  targetWidth: number;
  targetHeight: number;
  aspectLocked: boolean;
  brightness: number; // 50..180 (%)
  contrast: number; // 50..180 (%)
  saturation: number; // 0..200 (%)
  grayscale: boolean;
  bgMode: BgReplaceMode;
  bgCustomColor: string;
  bgTolerance: number; // 5..95
  outputFormat: ImageOutputFormat;
  quality: number; // 0.3..1.0
}

export interface PassportSheetConfig {
  enabled: boolean;
  preset: PassportPresetId;
  paper: SheetPaperId;
  customPaperWidthMm: number;
  customPaperHeightMm: number;
  copies: number;
  gapMm: number;
  marginMm: number;
  showCutGuides: boolean;
  showPhotoBorder: boolean;
}

export const DEFAULT_IMAGE_EDIT_STATE: ImageEditState = {
  crop: {top: 0, right: 0, bottom: 0, left: 0},
  rotation: 0,
  straighten: 0,
  flipH: false,
  flipV: false,
  resizeEnabled: false,
  targetWidth: 800,
  targetHeight: 1000,
  aspectLocked: true,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  grayscale: false,
  bgMode: 'none',
  bgCustomColor: '#d8ecff',
  bgTolerance: 36,
  outputFormat: 'image/jpeg',
  quality: 0.92,
};

export const DEFAULT_PASSPORT_SHEET_CONFIG: PassportSheetConfig = {
  enabled: false,
  preset: 'in_35x45',
  paper: 'A4',
  customPaperWidthMm: 210,
  customPaperHeightMm: 297,
  copies: 12,
  gapMm: 4,
  marginMm: 10,
  showCutGuides: true,
  showPhotoBorder: true,
};

export const PASSPORT_PRESETS: Record<
  PassportPresetId,
  {label: string; labelHi: string; widthMm: number; heightMm: number}
> = {
  in_35x45: {label: 'India Passport (35×45 mm)', labelHi: 'भारत पासपोर्ट (35×45 मिमी)', widthMm: 35, heightMm: 45},
  us_51x51: {label: 'US Visa / Passport (2×2 in)', labelHi: 'US वीज़ा / पासपोर्ट (2×2 इंच)', widthMm: 51, heightMm: 51},
  visa_25x35: {label: 'PAN / Mini ID (25×35 mm)', labelHi: 'PAN / मिनी ID (25×35 मिमी)', widthMm: 25, heightMm: 35},
  stamp_20x25: {label: 'Stamp Size (20×25 mm)', labelHi: 'स्टाम्प साइज (20×25 मिमी)', widthMm: 20, heightMm: 25},
};

export const PAPER_DIMENSIONS_MM: Record<SheetPaperId, {w: number; h: number}> = {
  A4: {w: 210, h: 297},
  A3: {w: 297, h: 420},
  '4x6': {w: 101.6, h: 152.4},
  Legal: {w: 215.9, h: 355.6},
  Letter: {w: 215.9, h: 279.4},
  Custom: {w: 210, h: 297},
};

export function getPaperSizeMm(
  paper: SheetPaperId | 'A5',
  customW = 210,
  customH = 297
): {w: number; h: number} {
  if (paper === 'A5') return {w: 148, h: 210};
  if (paper === 'Custom') {
    return {
      w: Math.max(50, Math.min(600, customW || 210)),
      h: Math.max(50, Math.min(900, customH || 297)),
    };
  }
  return PAPER_DIMENSIONS_MM[paper] || PAPER_DIMENSIONS_MM.A4;
}

export function computePassportGridCapacity(config: PassportSheetConfig): {
  cols: number;
  rows: number;
  maxFit: number;
  sheetW: number;
  sheetH: number;
  photoW: number;
  photoH: number;
} {
  const sheet = getPaperSizeMm(config.paper, config.customPaperWidthMm, config.customPaperHeightMm);
  const preset = PASSPORT_PRESETS[config.preset];
  const availW = Math.max(10, sheet.w - config.marginMm * 2);
  const availH = Math.max(10, sheet.h - config.marginMm * 2);
  const cols = Math.max(1, Math.floor((availW + config.gapMm) / (preset.widthMm + config.gapMm)));
  const rows = Math.max(1, Math.floor((availH + config.gapMm) / (preset.heightMm + config.gapMm)));
  return {
    cols,
    rows,
    maxFit: cols * rows,
    sheetW: sheet.w,
    sheetH: sheet.h,
    photoW: preset.widthMm,
    photoH: preset.heightMm,
  };
}

function hexToRgba(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [255, 255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function getBgFillRgba(mode: BgReplaceMode, customColor: string): [number, number, number, number] | null {
  if (mode === 'none') return null;
  if (mode === 'white') return [255, 255, 255, 255];
  if (mode === 'blue') return [216, 236, 255, 255];
  if (mode === 'gray') return [226, 232, 240, 255];
  if (mode === 'transparent') return [0, 0, 0, 0];
  return hexToRgba(customColor);
}

/**
 * Flood-fills plain background pixels connected to the four borders/corners
 * so subjects wearing light clothing inside the frame stay intact.
 */
export function applyEdgeBackgroundReplacement(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: BgReplaceMode,
  customColor: string,
  tolerance: number
): void {
  const replacement = getBgFillRgba(mode, customColor);
  if (!replacement || width < 4 || height < 4) return;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Sample average border background color from top corners & top middle
  const samples = [
    [2, 2],
    [width - 3, 2],
    [Math.floor(width / 2), 2],
    [2, Math.floor(height * 0.25)],
    [width - 3, Math.floor(height * 0.25)],
  ];
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (const [sx, sy] of samples) {
    const idx = (sy * width + sx) * 4;
    sr += data[idx];
    sg += data[idx + 1];
    sb += data[idx + 2];
  }
  sr /= samples.length;
  sg /= samples.length;
  sb /= samples.length;

  const tolSq = Math.pow(Math.max(8, Math.min(120, tolerance * 1.9)), 2) * 3;
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];

  const pushIfMatch = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    const i = p * 4;
    const dr = data[i] - sr;
    const dg = data[i + 1] - sg;
    const db = data[i + 2] - sb;
    if (dr * dr + dg * dg + db * db <= tolSq) {
      visited[p] = 1;
      stack.push(p);
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfMatch(x, 0);
    pushIfMatch(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushIfMatch(0, y);
    pushIfMatch(width - 1, y);
  }

  const [rr, rg, rb, ra] = replacement;
  while (stack.length > 0) {
    const p = stack.pop()!;
    const i = p * 4;
    data[i] = rr;
    data[i + 1] = rg;
    data[i + 2] = rb;
    data[i + 3] = ra;

    const x = p % width;
    const y = (p - x) / width;
    pushIfMatch(x - 1, y);
    pushIfMatch(x + 1, y);
    pushIfMatch(x, y - 1);
    pushIfMatch(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
}

export function loadImageElement(srcUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = srcUrl;
  });
}

export async function renderEditedImageCanvas(
  img: HTMLImageElement,
  state: ImageEditState,
  maxPreviewDim?: number
): Promise<HTMLCanvasElement> {
  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);

  const left = Math.min(40, Math.max(0, state.crop.left)) / 100;
  const right = Math.min(40, Math.max(0, state.crop.right)) / 100;
  const top = Math.min(40, Math.max(0, state.crop.top)) / 100;
  const bottom = Math.min(40, Math.max(0, state.crop.bottom)) / 100;

  const sx = Math.floor(natW * left);
  const sy = Math.floor(natH * top);
  const sw = Math.max(1, Math.floor(natW * (1 - left - right)));
  const sh = Math.max(1, Math.floor(natH * (1 - top - bottom)));

  const rot = ((state.rotation % 360) + 360) % 360;
  const swap = rot === 90 || rot === 270;
  let outW = swap ? sh : sw;
  let outH = swap ? sw : sh;

  if (state.resizeEnabled && state.targetWidth >= 16 && state.targetHeight >= 16) {
    outW = Math.min(6000, Math.round(state.targetWidth));
    outH = Math.min(6000, Math.round(state.targetHeight));
  }

  if (maxPreviewDim && (outW > maxPreviewDim || outH > maxPreviewDim)) {
    const s = maxPreviewDim / Math.max(outW, outH);
    outW = Math.max(16, Math.round(outW * s));
    outH = Math.max(16, Math.round(outH * s));
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  if (state.outputFormat === 'image/jpeg' && state.bgMode !== 'transparent') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }

  ctx.save();
  ctx.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturation}%) ${state.grayscale ? 'grayscale(100%)' : ''}`.trim();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(((rot + state.straighten) * Math.PI) / 180);
  ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

  const drawW = swap ? outH : outW;
  const drawH = swap ? outW : outH;
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (state.bgMode !== 'none') {
    // Run background replacement on a reasonably sized buffer for smooth speed
    applyEdgeBackgroundReplacement(ctx, outW, outH, state.bgMode, state.bgCustomColor, state.bgTolerance);
  }

  return canvas;
}

export async function exportEditedImageBlob(
  img: HTMLImageElement,
  state: ImageEditState
): Promise<Blob> {
  const canvas = await renderEditedImageCanvas(img, state);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image export failed.'))),
      state.outputFormat,
      state.outputFormat === 'image/png' ? undefined : state.quality
    );
  });
}

export async function renderPassportSheetCanvas(
  photoCanvas: HTMLCanvasElement,
  config: PassportSheetConfig,
  dpi = 150
): Promise<HTMLCanvasElement> {
  const grid = computePassportGridCapacity(config);
  const pxPerMm = dpi / 25.4;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = Math.max(100, Math.round(grid.sheetW * pxPerMm));
  sheetCanvas.height = Math.max(100, Math.round(grid.sheetH * pxPerMm));
  const ctx = sheetCanvas.getContext('2d');
  if (!ctx) throw new Error('Could not create passport sheet canvas.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

  const marginPx = config.marginMm * pxPerMm;
  const gapPx = config.gapMm * pxPerMm;
  const pw = grid.photoW * pxPerMm;
  const ph = grid.photoH * pxPerMm;

  // Center grid neatly inside printable margins
  const actualCols = Math.min(grid.cols, Math.max(1, config.copies));
  const totalGridW = actualCols * pw + Math.max(0, actualCols - 1) * gapPx;
  const startX = Math.max(marginPx, (sheetCanvas.width - totalGridW) / 2);

  // Center-crop photo to match exact passport aspect ratio without stretching
  const targetRatio = grid.photoW / grid.photoH;
  const srcRatio = photoCanvas.width / Math.max(1, photoCanvas.height);
  let sx = 0;
  let sy = 0;
  let sw = photoCanvas.width;
  let sh = photoCanvas.height;
  if (srcRatio > targetRatio) {
    sw = photoCanvas.height * targetRatio;
    sx = (photoCanvas.width - sw) / 2;
  } else {
    sh = photoCanvas.width / targetRatio;
    sy = (photoCanvas.height - sh) / 2;
  }

  const count = Math.min(Math.max(1, config.copies), grid.maxFit);
  for (let i = 0; i < count; i++) {
    const col = i % grid.cols;
    const row = Math.floor(i / grid.cols);
    const x = startX + col * (pw + gapPx);
    const y = marginPx + row * (ph + gapPx);

    ctx.drawImage(photoCanvas, sx, sy, sw, sh, x, y, pw, ph);

    if (config.showPhotoBorder) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1, dpi / 140);
      ctx.strokeRect(x, y, pw, ph);
    }

    if (config.showCutGuides) {
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(0.75, dpi / 200);
      ctx.setLineDash([4, 4]);
      const pad = Math.max(2, gapPx / 2);
      ctx.strokeRect(x - pad / 2, y - pad / 2, pw + pad, ph + pad);
      ctx.restore();
    }
  }

  return sheetCanvas;
}

export async function exportPassportSheetPdf(
  img: HTMLImageElement,
  editState: ImageEditState,
  sheetConfig: PassportSheetConfig
): Promise<Blob> {
  const photoCanvas = await renderEditedImageCanvas(img, editState);
  const sheetCanvas = await renderPassportSheetCanvas(photoCanvas, sheetConfig, 240);
  const dataUrl = sheetCanvas.toDataURL('image/jpeg', 0.94);
  const jpgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());

  const grid = computePassportGridCapacity(sheetConfig);
  const mmToPt = 72 / 25.4;
  const pageW = grid.sheetW * mmToPt;
  const pageH = grid.sheetH * mmToPt;

  const pdfDoc = await PDFDocument.create();
  const embedded = await pdfDoc.embedJpg(jpgBytes);
  const page = pdfDoc.addPage([pageW, pageH]);
  page.drawImage(embedded, {x: 0, y: 0, width: pageW, height: pageH});
  const bytes = await pdfDoc.save();
  return new Blob([bytes.slice().buffer as ArrayBuffer], {type: 'application/pdf'});
}
