export type EditorMode = 'edit' | 'pages' | 'forms' | 'security' | 'convert' | 'compare';

export type ActiveTool =
  | 'select'
  | 'text'
  | 'cover_replace'
  | 'image'
  | 'signature'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'draw'
  | 'note'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'whiteout'
  | 'redact'
  | 'form_text'
  | 'form_checkbox';

export type OverlayKind =
  | 'text'
  | 'cover_replace'
  | 'image'
  | 'signature'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'draw'
  | 'note'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'whiteout'
  | 'redact'
  | 'form_text'
  | 'form_checkbox';

export type FontFamilyKey = 'Helvetica' | 'TimesRoman' | 'Courier';

export interface CropMarginsPct {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageDescriptor {
  /** Stable unique ID for React keys, drag-reorder, and overlay ownership */
  id: string;
  /** 1-based original page index in source PDF, or null for an inserted blank page */
  sourcePageNumber: number | null;
  /** Additional rotation degrees applied on top of source rotation (0, 90, 180, 270) */
  rotation: number;
  /** Intrinsic unscaled PDF page width in points (72 dpi) */
  widthPt: number;
  /** Intrinsic unscaled PDF page height in points (72 dpi) */
  heightPt: number;
  /** Crop percentages (0..40) */
  crop: CropMarginsPct;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface OverlayObject {
  id: string;
  pageId: string;
  kind: OverlayKind;
  /** Top-left coordinates in normalized PDF points (origin = top-left of unrotated display page) */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  // Text / Note / Cover-Replace / Form-Text properties
  text?: string;
  fontFamily?: FontFamilyKey;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  backgroundColor?: string;
  align?: 'left' | 'center' | 'right';
  // Shape / Stroke properties
  strokeColor?: string;
  fillColor?: string;
  strokeWidth?: number;
  // Freehand polyline points relative to page top-left in PDF points
  points?: Point2D[];
  // Image / Signature data URL (PNG/JPEG)
  dataUrl?: string;
  aspectLocked?: boolean;
  // Form field properties
  fieldName?: string;
  checked?: boolean;
}

export interface DetectedFormField {
  name: string;
  type: 'text' | 'multiline' | 'checkbox' | 'radio' | 'dropdown' | 'date';
  options?: string[];
  value: string | boolean;
  pageNumber?: number;
  rectPt?: {x: number; y: number; width: number; height: number};
}

export interface PdfOutlineItem {
  title: string;
  pageNumber: number | null;
  items: PdfOutlineItem[];
}

export interface TextSearchMatch {
  id: string;
  pageNumber: number;
  pageId: string;
  text: string;
  /** Top-left coordinates in PDF points */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfMetadataFields {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
}

export interface WatermarkOptions {
  enabled: boolean;
  text: string;
  fontSize: number;
  opacity: number;
  color: string;
  rotation: number;
}

export interface PageNumberOptions {
  enabled: boolean;
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center';
  startAt: number;
  fontSize: number;
  color: string;
  format: 'n' | 'n_of_total' | 'page_n';
}

export interface ExportOptions {
  selectedPageIds?: string[];
  flattenAnnotations?: boolean;
  removeExistingAnnotations?: boolean;
  optimizeStreams?: boolean;
  encryptPassword?: string;
  watermark?: WatermarkOptions;
  pageNumbers?: PageNumberOptions;
  metadata?: Partial<PdfMetadataFields>;
  onProgress?: (done: number, total: number, label: string) => void;
}

export interface EditorSnapshot {
  pages: PageDescriptor[];
  overlays: OverlayObject[];
  formValues: Record<string, string | boolean>;
}

export const MAX_EDITOR_FILE_BYTES = 100 * 1024 * 1024; // 100 MB soft browser guardrail
export const MAX_EDITOR_PAGES = 200; // 200 pages soft browser guardrail

export function createObjectId(prefix = 'obj'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function hexToRgbNormalized(hex: string): {r: number; g: number; b: number} {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return {r: 0, g: 0, b: 0};
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}
