import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {PDFDocument, degrees} from 'pdf-lib';

// Configure PDF.js worker locally for 100% offline execution (no CDN required)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface PdfInspectResult {
  pageCount: number;
  encrypted: boolean;
  needsPassword: boolean;
  error?: string;
}

export interface RenderedPageThumb {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export async function openPdfWithPdfJs(data: ArrayBuffer, password?: string) {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(data.slice(0)),
    password: password || undefined,
  });
  return loadingTask;
}

export async function inspectPdfFile(file: File, password?: string): Promise<PdfInspectResult> {
  const buf = await file.arrayBuffer();
  const loadingTask = await openPdfWithPdfJs(buf, password);
  try {
    const doc = await loadingTask.promise;
    const pageCount = doc.numPages;
    await loadingTask.destroy();
    return {pageCount, encrypted: Boolean(password), needsPassword: false};
  } catch (err) {
    const e = err as {name?: string; message?: string; code?: number};
    if (e?.name === 'PasswordException') {
      return {
        pageCount: 0,
        encrypted: true,
        needsPassword: true,
        error: e.code === 2 ? 'Incorrect password. Please try again.' : 'This PDF is password-protected.',
      };
    }
    return {
      pageCount: 0,
      encrypted: false,
      needsPassword: false,
      error: e?.message || 'Could not parse PDF file.',
    };
  }
}

export async function renderPdfPagesToDataUrls(
  file: File,
  options: {password?: string; maxPages?: number; scale?: number; quality?: number; format?: 'image/jpeg' | 'image/png'} = {}
): Promise<RenderedPageThumb[]> {
  const buf = await file.arrayBuffer();
  const loadingTask = await openPdfWithPdfJs(buf, options.password);
  const doc = await loadingTask.promise;
  const total = Math.min(doc.numPages, options.maxPages ?? 30);
  const scale = options.scale ?? 0.65;
  const format = options.format ?? 'image/jpeg';
  const quality = options.quality ?? 0.82;

  const thumbs: RenderedPageThumb[] = [];
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({scale});
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({canvasContext: ctx, viewport, canvas}).promise;
      thumbs.push({
        pageNumber: i,
        dataUrl: canvas.toDataURL(format, quality),
        width: canvas.width,
        height: canvas.height,
      });
    }
    page.cleanup();
  }
  await loadingTask.destroy();
  return thumbs;
}

export async function unlockPdfToCleanBytes(file: File, password: string): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const loadingTask = await openPdfWithPdfJs(buf, password);
  const srcDoc = await loadingTask.promise;
  const outPdf = await PDFDocument.create();
  for (let i = 1; i <= srcDoc.numPages; i++) {
    const page = await srcDoc.getPage(i);
    const viewport = page.getViewport({scale: 1.8});
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({canvasContext: ctx, viewport, canvas}).promise;
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.9);
    const imgBytes = await fetch(jpegUrl).then((r) => r.arrayBuffer());
    const img = await outPdf.embedJpg(imgBytes);
    const baseVp = page.getViewport({scale: 1});
    const p = outPdf.addPage([baseVp.width, baseVp.height]);
    p.drawImage(img, {x: 0, y: 0, width: baseVp.width, height: baseVp.height});
    page.cleanup();
  }
  await loadingTask.destroy();
  const saved = await outPdf.save();
  return new Blob([saved.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function mergePdfs(files: File[]): Promise<Blob> {
  const out = await PDFDocument.create();
  for (const file of files) {
    const buf = await file.arrayBuffer();
    const doc = await PDFDocument.load(buf, {ignoreEncryption: false});
    const copied = await out.copyPages(doc, doc.getPageIndices());
    for (const p of copied) out.addPage(p);
  }
  const bytes = await out.save();
  return new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function extractReorderRotatePdf(
  file: File,
  pageOrderOneBased: number[],
  rotationsByPage: Record<number, number> = {}
): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, {ignoreEncryption: false});
  const out = await PDFDocument.create();
  const zeroIndices = pageOrderOneBased.map((n) => n - 1).filter((idx) => idx >= 0 && idx < src.getPageCount());
  const copied = await out.copyPages(src, zeroIndices);
  copied.forEach((p, idx) => {
    const origPageNum = pageOrderOneBased[idx];
    const addDeg = rotationsByPage[origPageNum] || 0;
    if (addDeg !== 0) {
      const current = p.getRotation().angle;
      p.setRotation(degrees((current + addDeg) % 360));
    }
    out.addPage(p);
  });
  const bytes = await out.save();
  return new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function splitPdfIntoSinglePages(file: File, selectedPages?: number[]): Promise<Array<{name: string; blob: Blob}>> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, {ignoreEncryption: false});
  const indices =
    selectedPages && selectedPages.length > 0
      ? selectedPages.map((p) => p - 1).filter((i) => i >= 0 && i < src.getPageCount())
      : src.getPageIndices();
  const baseName = file.name.replace(/\.pdf$/i, '');
  const outputs: Array<{name: string; blob: Blob}> = [];
  for (const idx of indices) {
    const out = await PDFDocument.create();
    const [p] = await out.copyPages(src, [idx]);
    out.addPage(p);
    const bytes = await out.save();
    outputs.push({
      name: `${baseName}-page-${idx + 1}.pdf`,
      blob: new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'}),
    });
  }
  return outputs;
}

export async function cropPdfPages(
  file: File,
  marginsPercent: {top: number; right: number; bottom: number; left: number}
): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, {ignoreEncryption: false});
  for (const page of doc.getPages()) {
    const {x, y, width, height} = page.getMediaBox();
    const top = Math.min(40, Math.max(0, marginsPercent.top)) / 100;
    const right = Math.min(40, Math.max(0, marginsPercent.right)) / 100;
    const bottom = Math.min(40, Math.max(0, marginsPercent.bottom)) / 100;
    const left = Math.min(40, Math.max(0, marginsPercent.left)) / 100;
    const cropX = x + width * left;
    const cropY = y + height * bottom;
    const cropW = Math.max(50, width * (1 - left - right));
    const cropH = Math.max(50, height * (1 - top - bottom));
    page.setCropBox(cropX, cropY, cropW, cropH);
    page.setMediaBox(cropX, cropY, cropW, cropH);
  }
  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function compressPdfClientSide(
  file: File,
  options: {scale: number; quality: number; onProgress?: (done: number, total: number) => void; password?: string}
): Promise<Blob> {
  const buf = await file.arrayBuffer();
  const loadingTask = await openPdfWithPdfJs(buf, options.password);
  const srcDoc = await loadingTask.promise;
  const out = await PDFDocument.create();
  const total = srcDoc.numPages;

  for (let i = 1; i <= total; i++) {
    const page = await srcDoc.getPage(i);
    const vp = page.getViewport({scale: options.scale});
    const baseVp = page.getViewport({scale: 1});
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', options.quality);
      const jpgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      const embedded = await out.embedJpg(jpgBytes);
      const p = out.addPage([baseVp.width, baseVp.height]);
      p.drawImage(embedded, {x: 0, y: 0, width: baseVp.width, height: baseVp.height});
    }
    page.cleanup();
    options.onProgress?.(i, total);
  }
  await loadingTask.destroy();
  const bytes = await out.save({useObjectStreams: true});
  return new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function convertImagesToPdf(
  images: Array<{file: File; rotation?: number}>,
  options: {pageSize: 'A4' | 'fit'; marginPt?: number}
): Promise<Blob> {
  const out = await PDFDocument.create();
  const margin = options.marginPt ?? 24;
  const A4_W = 595.28;
  const A4_H = 841.89;

  for (const item of images) {
    const rotatedBlob = await transformImageCanvas(item.file, {
      rotation: item.rotation || 0,
      crop: {top: 0, right: 0, bottom: 0, left: 0},
      mimeType: 'image/jpeg',
      quality: 0.9,
    });
    const bytes = await rotatedBlob.arrayBuffer();
    const img = await out.embedJpg(bytes);

    if (options.pageSize === 'fit') {
      const p = out.addPage([img.width, img.height]);
      p.drawImage(img, {x: 0, y: 0, width: img.width, height: img.height});
    } else {
      const landscape = img.width > img.height;
      const pageW = landscape ? A4_H : A4_W;
      const pageH = landscape ? A4_W : A4_H;
      const p = out.addPage([pageW, pageH]);
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const scale = Math.min(maxW / img.width, maxH / img.height, 1);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      p.drawImage(img, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }
  const saved = await out.save();
  return new Blob([saved.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function transformImageCanvas(
  file: File,
  options: {
    rotation: number;
    crop: {top: number; right: number; bottom: number; left: number};
    mimeType?: 'image/jpeg' | 'image/png';
    quality?: number;
  }
): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = url;
    });

    const sx = Math.floor(img.naturalWidth * (Math.min(40, Math.max(0, options.crop.left)) / 100));
    const sy = Math.floor(img.naturalHeight * (Math.min(40, Math.max(0, options.crop.top)) / 100));
    const sw = Math.max(
      1,
      Math.floor(
        img.naturalWidth *
          (1 - Math.min(40, Math.max(0, options.crop.left)) / 100 - Math.min(40, Math.max(0, options.crop.right)) / 100)
      )
    );
    const sh = Math.max(
      1,
      Math.floor(
        img.naturalHeight *
          (1 - Math.min(40, Math.max(0, options.crop.top)) / 100 - Math.min(40, Math.max(0, options.crop.bottom)) / 100)
      )
    );

    const rot = ((options.rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swap ? sh : sw;
    canvas.height = swap ? sw : sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');

    if ((options.mimeType || 'image/jpeg') === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to export processed image.'));
        },
        options.mimeType || 'image/jpeg',
        options.quality ?? 0.92
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
