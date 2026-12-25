import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  DetectedFormField,
  PageDescriptor,
  PdfMetadataFields,
  PdfOutlineItem,
  TextSearchMatch,
} from './types';
import {createObjectId} from './types';

// Reuse DropX's local precached PDF.js worker for 100% offline execution
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export type PdfJsDocumentProxy = Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;

export interface LoadedPdfSessionInfo {
  doc: PdfJsDocumentProxy;
  destroy: () => Promise<void>;
  pageCount: number;
  pages: PageDescriptor[];
  outline: PdfOutlineItem[];
  metadata: PdfMetadataFields;
  encrypted: boolean;
}

export async function openPdfDocumentForEditing(
  bytes: ArrayBuffer,
  password?: string
): Promise<LoadedPdfSessionInfo> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(bytes.slice(0)),
    password: password || undefined,
  });

  const doc = await loadingTask.promise;
  const pages: PageDescriptor[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({scale: 1});
    pages.push({
      id: createObjectId('pg'),
      sourcePageNumber: i,
      rotation: 0,
      widthPt: vp.width,
      heightPt: vp.height,
      crop: {top: 0, right: 0, bottom: 0, left: 0},
    });
    page.cleanup();
  }

  let outline: PdfOutlineItem[] = [];
  try {
    const rawOutline = await doc.getOutline();
    if (rawOutline && rawOutline.length > 0) {
      outline = await resolveOutlineItems(doc, rawOutline);
    }
  } catch {
    outline = [];
  }

  let metadata: PdfMetadataFields = {
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: 'DropX PDF Editor',
  };
  try {
    const meta = await doc.getMetadata();
    const info = (meta.info || {}) as Record<string, unknown>;
    metadata = {
      title: typeof info.Title === 'string' ? info.Title : '',
      author: typeof info.Author === 'string' ? info.Author : '',
      subject: typeof info.Subject === 'string' ? info.Subject : '',
      keywords: typeof info.Keywords === 'string' ? info.Keywords : '',
      creator: typeof info.Creator === 'string' ? info.Creator : 'DropX PDF Editor',
    };
  } catch {
    // Ignore metadata read errors
  }

  return {
    doc,
    destroy: async () => {
      try {
        await loadingTask.destroy();
      } catch {
        // Already destroyed
      }
    },
    pageCount: doc.numPages,
    pages,
    outline,
    metadata,
    encrypted: Boolean(password),
  };
}

async function resolveOutlineItems(
  doc: PdfJsDocumentProxy,
  items: Array<{title: string; dest: unknown; items?: unknown[]}>
): Promise<PdfOutlineItem[]> {
  const out: PdfOutlineItem[] = [];
  for (const item of items) {
    let pageNumber: number | null = null;
    try {
      let dest = item.dest;
      if (typeof dest === 'string') {
        dest = await doc.getDestination(dest);
      }
      if (Array.isArray(dest) && dest[0]) {
        const idx = await doc.getPageIndex(dest[0] as Parameters<PdfJsDocumentProxy['getPageIndex']>[0]);
        pageNumber = idx + 1;
      }
    } catch {
      pageNumber = null;
    }
    const children =
      Array.isArray(item.items) && item.items.length > 0
        ? await resolveOutlineItems(
            doc,
            item.items as Array<{title: string; dest: unknown; items?: unknown[]}>
          )
        : [];
    out.push({title: item.title || 'Bookmark', pageNumber, items: children});
  }
  return out;
}

export async function renderPageToCanvas(
  doc: PdfJsDocumentProxy,
  sourcePageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  addRotation = 0
): Promise<{width: number; height: number}> {
  const page = await doc.getPage(sourcePageNumber);
  const totalRot = ((page.rotate + addRotation) % 360 + 360) % 360;
  const vp = page.getViewport({scale, rotation: totalRot});
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  canvas.width = Math.max(1, Math.floor(vp.width * dpr));
  canvas.height = Math.max(1, Math.floor(vp.height * dpr));
  canvas.style.width = `${Math.floor(vp.width)}px`;
  canvas.style.height = `${Math.floor(vp.height)}px`;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, vp.width, vp.height);
    await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;
  }
  page.cleanup();
  return {width: vp.width, height: vp.height};
}

export async function renderThumbnailDataUrl(
  doc: PdfJsDocumentProxy,
  sourcePageNumber: number,
  addRotation = 0,
  targetWidth = 140
): Promise<string> {
  const page = await doc.getPage(sourcePageNumber);
  const totalRot = ((page.rotate + addRotation) % 360 + 360) % 360;
  const baseVp = page.getViewport({scale: 1, rotation: totalRot});
  const scale = targetWidth / Math.max(1, baseVp.width);
  const vp = page.getViewport({scale, rotation: totalRot});
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;
  }
  page.cleanup();
  return canvas.toDataURL('image/jpeg', 0.78);
}

export async function findTextAcrossPages(
  doc: PdfJsDocumentProxy,
  pages: PageDescriptor[],
  query: string
): Promise<TextSearchMatch[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches: TextSearchMatch[] = [];

  for (const pageDesc of pages) {
    if (!pageDesc.sourcePageNumber) continue;
    const page = await doc.getPage(pageDesc.sourcePageNumber);
    const vp = page.getViewport({scale: 1, rotation: ((page.rotate + pageDesc.rotation) % 360 + 360) % 360});
    const textContent = await page.getTextContent();
    for (const rawItem of textContent.items) {
      const item = rawItem as {
        str?: string;
        transform?: number[];
        width?: number;
        height?: number;
      };
      if (!item.str || !item.transform) continue;
      if (item.str.toLowerCase().includes(q)) {
        const tx = pdfjsLib.Util.transform(vp.transform, item.transform);
        const h = Math.max(8, Math.abs(item.height || Math.hypot(tx[2], tx[3]) || 12));
        const w = Math.max(12, Math.abs(item.width || item.str.length * h * 0.5));
        matches.push({
          id: createObjectId('hit'),
          pageNumber: pageDesc.sourcePageNumber,
          pageId: pageDesc.id,
          text: item.str,
          x: Math.max(0, tx[4]),
          y: Math.max(0, tx[5] - h),
          width: Math.min(vp.width, w),
          height: h * 1.18,
        });
      }
    }
    page.cleanup();
  }
  return matches;
}

export async function extractFullTextFromPdf(
  doc: PdfJsDocumentProxy,
  onProgress?: (done: number, total: number) => void
): Promise<Array<{pageNumber: number; text: string}>> {
  const out: Array<{pageNumber: number; text: string}> = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const lines: string[] = [];
    let lastY: number | null = null;
    let buf: string[] = [];
    for (const raw of tc.items) {
      const item = raw as {str?: string; transform?: number[]};
      if (!item.str) continue;
      const y = item.transform ? Math.round(item.transform[5]) : 0;
      if (lastY !== null && Math.abs(y - lastY) > 6) {
        lines.push(buf.join(' ').trim());
        buf = [];
      }
      buf.push(item.str);
      lastY = y;
    }
    if (buf.length > 0) lines.push(buf.join(' ').trim());
    out.push({pageNumber: i, text: lines.filter(Boolean).join('\n')});
    page.cleanup();
    onProgress?.(i, doc.numPages);
  }
  return out;
}

/** Heuristic CSV table extractor based on horizontal Y-row clustering and X gaps */
export async function extractTablesToCsv(doc: PdfJsDocumentProxy): Promise<string> {
  const rowsOut: string[] = [];
  const csvEscape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const items = (tc.items as Array<{str?: string; transform?: number[]}>)
      .filter((it) => it.str && it.str.trim() && it.transform)
      .map((it) => ({
        text: it.str!.trim(),
        x: it.transform![4],
        y: Math.round(it.transform![5] / 5) * 5,
      }));

    const byY = new Map<number, Array<{text: string; x: number}>>();
    for (const it of items) {
      const arr = byY.get(it.y) || [];
      arr.push({text: it.text, x: it.x});
      byY.set(it.y, arr);
    }

    const sortedYs = Array.from(byY.keys()).sort((a, b) => b - a);
    rowsOut.push(csvEscape(`--- Page ${i} ---`));
    for (const y of sortedYs) {
      const row = byY.get(y)!.sort((a, b) => a.x - b.x);
      rowsOut.push(row.map((c) => csvEscape(c.text)).join(','));
    }
    page.cleanup();
  }
  return rowsOut.join('\r\n');
}

export async function detectPdfFormFields(doc: PdfJsDocumentProxy): Promise<DetectedFormField[]> {
  const results: DetectedFormField[] = [];
  const seen = new Set<string>();

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({scale: 1});
    const annots = (await page.getAnnotations({intent: 'display'})) as Array<Record<string, unknown>>;
    for (const a of annots) {
      if (a.subtype !== 'Widget') continue;
      const name = String(a.fieldName || a.id || '');
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const ft = String(a.fieldType || 'Tx');
      const rect = Array.isArray(a.rect) ? (a.rect as number[]) : undefined;
      const rectPt = rect
        ? {
            x: rect[0],
            y: vp.height - rect[3],
            width: Math.max(20, rect[2] - rect[0]),
            height: Math.max(14, rect[3] - rect[1]),
          }
        : undefined;
      let type: DetectedFormField['type'] = 'text';
      let value: string | boolean = '';
      let options: string[] | undefined;

      if (ft === 'Btn') {
        type = a.radioButton ? 'radio' : 'checkbox';
        value = Boolean(a.fieldValue && a.fieldValue !== 'Off');
      } else if (ft === 'Ch') {
        type = 'dropdown';
        options = Array.isArray(a.options)
          ? a.options.map((o: unknown) =>
              typeof o === 'string'
                ? o
                : String((o as {exportValue?: string; displayValue?: string})?.displayValue || '')
            )
          : [];
        value = String(a.fieldValue || '');
      } else {
        type = a.multiLine ? 'multiline' : 'text';
        value = String(a.fieldValue || '');
      }

      results.push({name, type, options, value, pageNumber: i, rectPt});
    }
    page.cleanup();
  }
  return results;
}
