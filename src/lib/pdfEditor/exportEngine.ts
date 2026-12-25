import JSZip from 'jszip';
import * as pdfLib from 'pdf-lib';
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import {configure as configurePdfEncrypt, lock as encryptPdfBytes, unlockInPlace} from 'pdf-lib-encrypt';
import {openPdfDocumentForEditing, type PdfJsDocumentProxy} from './renderEngine';
import type {
  ExportOptions,
  FontFamilyKey,
  OverlayObject,
  PageDescriptor,
  PdfMetadataFields,
} from './types';
import {hexToRgbNormalized} from './types';

// Configure AES-256 PDF 2.0 Web Crypto encryption handler once
configurePdfEncrypt(pdfLib);

function getStandardFontKey(
  family: FontFamilyKey | undefined,
  bold: boolean | undefined,
  italic: boolean | undefined
): StandardFonts {
  if (family === 'TimesRoman') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'Courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

/**
 * Fallback helper to draw Unicode/Devanagari text cleanly as a crisp transparent PNG
 * whenever characters fall outside WinAnsi (StandardFonts) encoding.
 */
function hasNonWinAnsiChars(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 0xff) return true;
  }
  return false;
}

async function rasterizeTextToPngBytes(obj: OverlayObject, scale = 3): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(16, Math.ceil(obj.width * scale));
  canvas.height = Math.max(16, Math.ceil(obj.height * scale));
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  if (obj.backgroundColor) {
    ctx.fillStyle = obj.backgroundColor;
    ctx.fillRect(0, 0, obj.width, obj.height);
  }
  const fontSize = obj.fontSize || 14;
  const weight = obj.bold ? '700' : '400';
  const style = obj.italic ? 'italic' : 'normal';
  const fam =
    obj.fontFamily === 'TimesRoman'
      ? 'Georgia, serif'
      : obj.fontFamily === 'Courier'
        ? 'monospace'
        : "'DM Sans', 'Noto Sans Devanagari', sans-serif";
  ctx.font = `${style} ${weight} ${fontSize}px ${fam}`;
  ctx.fillStyle = obj.color || '#0f172a';
  ctx.textBaseline = 'top';
  ctx.globalAlpha = obj.opacity ?? 1;

  const lines = (obj.text || '').split('\n');
  let curY = 2;
  for (const line of lines) {
    ctx.fillText(line, 2, curY, Math.max(10, obj.width - 4));
    curY += fontSize * 1.25;
  }
  const dataUrl = canvas.toDataURL('image/png');
  return dataUrlToBytes(dataUrl);
}

async function dataUrlToBytes(dataUrl: string): Promise<Uint8Array> {
  const res = await fetch(dataUrl);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

async function ensurePngOrJpgBytes(
  dataUrl: string
): Promise<{bytes: Uint8Array; kind: 'png' | 'jpg'}> {
  if (dataUrl.startsWith('data:image/png')) {
    return {bytes: await dataUrlToBytes(dataUrl), kind: 'png'};
  }
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return {bytes: await dataUrlToBytes(dataUrl), kind: 'jpg'};
  }
  // Convert WebP or other browser-supported image formats to PNG via canvas
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image overlay.'));
    el.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 100;
  canvas.height = img.naturalHeight || 100;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return {bytes: await dataUrlToBytes(canvas.toDataURL('image/png')), kind: 'png'};
}

async function drawOverlaysOnPdfPage(
  outDoc: PDFDocument,
  page: PDFPage,
  overlays: OverlayObject[],
  fontCache: Map<StandardFonts, PDFFont>,
  options: {includeRedactions: boolean}
): Promise<void> {
  const {width: pageW, height: pageH} = page.getSize();
  const getFont = async (key: StandardFonts) => {
    const cached = fontCache.get(key);
    if (cached) return cached;
    const f = await outDoc.embedFont(key);
    fontCache.set(key, f);
    return f;
  };

  for (const obj of overlays) {
    if (obj.kind === 'redact' && !options.includeRedactions) continue;
    const pdfX = obj.x;
    const pdfYTop = pageH - obj.y;
    const pdfYBottom = pageH - obj.y - obj.height;
    const opacity = Math.min(1, Math.max(0.05, obj.opacity ?? 1));

    if (obj.kind === 'whiteout') {
      page.drawRectangle({
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        color: rgb(1, 1, 1),
        opacity,
      });
      continue;
    }

    if (obj.kind === 'redact') {
      page.drawRectangle({
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        color: rgb(0, 0, 0),
        opacity: 1,
      });
      continue;
    }

    if (obj.kind === 'highlight') {
      const c = hexToRgbNormalized(obj.fillColor || '#fde047');
      page.drawRectangle({
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        color: rgb(c.r, c.g, c.b),
        opacity: Math.min(0.45, opacity),
      });
      continue;
    }

    if (obj.kind === 'underline' || obj.kind === 'strikethrough') {
      const c = hexToRgbNormalized(obj.strokeColor || obj.color || '#06b6d4');
      const lineY = obj.kind === 'underline' ? pdfYBottom + 1 : pdfYBottom + obj.height / 2;
      page.drawLine({
        start: {x: pdfX, y: lineY},
        end: {x: pdfX + obj.width, y: lineY},
        thickness: Math.max(1.2, obj.strokeWidth || 2),
        color: rgb(c.r, c.g, c.b),
        opacity,
      });
      continue;
    }

    if (obj.kind === 'rect') {
      const stroke = hexToRgbNormalized(obj.strokeColor || '#06b6d4');
      const hasFill = obj.fillColor && obj.fillColor !== 'transparent';
      const fill = hasFill ? hexToRgbNormalized(obj.fillColor!) : undefined;
      page.drawRectangle({
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        borderColor: rgb(stroke.r, stroke.g, stroke.b),
        borderWidth: obj.strokeWidth ?? 2,
        color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
        opacity,
      });
      continue;
    }

    if (obj.kind === 'circle') {
      const stroke = hexToRgbNormalized(obj.strokeColor || '#06b6d4');
      const hasFill = obj.fillColor && obj.fillColor !== 'transparent';
      const fill = hasFill ? hexToRgbNormalized(obj.fillColor!) : undefined;
      page.drawEllipse({
        x: pdfX + obj.width / 2,
        y: pdfYBottom + obj.height / 2,
        xScale: obj.width / 2,
        yScale: obj.height / 2,
        borderColor: rgb(stroke.r, stroke.g, stroke.b),
        borderWidth: obj.strokeWidth ?? 2,
        color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
        opacity,
      });
      continue;
    }

    if (obj.kind === 'line' || obj.kind === 'arrow') {
      const stroke = hexToRgbNormalized(obj.strokeColor || '#06b6d4');
      const sx = pdfX;
      const sy = pdfYTop;
      const ex = pdfX + obj.width;
      const ey = pdfYBottom;
      const thickness = obj.strokeWidth ?? 2;
      page.drawLine({
        start: {x: sx, y: sy},
        end: {x: ex, y: ey},
        thickness,
        color: rgb(stroke.r, stroke.g, stroke.b),
        opacity,
      });
      if (obj.kind === 'arrow') {
        const ang = Math.atan2(ey - sy, ex - sx);
        const head = 10 + thickness;
        page.drawLine({
          start: {x: ex, y: ey},
          end: {x: ex - head * Math.cos(ang - 0.5), y: ey - head * Math.sin(ang - 0.5)},
          thickness,
          color: rgb(stroke.r, stroke.g, stroke.b),
          opacity,
        });
        page.drawLine({
          start: {x: ex, y: ey},
          end: {x: ex - head * Math.cos(ang + 0.5), y: ey - head * Math.sin(ang + 0.5)},
          thickness,
          color: rgb(stroke.r, stroke.g, stroke.b),
          opacity,
        });
      }
      continue;
    }

    if (obj.kind === 'draw' && obj.points && obj.points.length > 1) {
      const stroke = hexToRgbNormalized(obj.strokeColor || '#0f172a');
      const thickness = obj.strokeWidth ?? 2;
      for (let i = 1; i < obj.points.length; i++) {
        const p0 = obj.points[i - 1];
        const p1 = obj.points[i];
        page.drawLine({
          start: {x: p0.x, y: pageH - p0.y},
          end: {x: p1.x, y: pageH - p1.y},
          thickness,
          color: rgb(stroke.r, stroke.g, stroke.b),
          opacity,
        });
      }
      continue;
    }

    if (obj.kind === 'note') {
      const fill = hexToRgbNormalized(obj.fillColor || '#fef08a');
      page.drawRectangle({
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        color: rgb(fill.r, fill.g, fill.b),
        borderColor: rgb(0.85, 0.65, 0.05),
        borderWidth: 1,
        opacity,
      });
      if (obj.text) {
        const f = await getFont(StandardFonts.Helvetica);
        const safeText = hasNonWinAnsiChars(obj.text) ? undefined : obj.text;
        if (safeText) {
          page.drawText(safeText.slice(0, 260), {
            x: pdfX + 6,
            y: pdfYTop - 16,
            size: Math.max(8, obj.fontSize || 10),
            font: f,
            color: rgb(0.15, 0.15, 0.1),
            maxWidth: Math.max(20, obj.width - 12),
            lineHeight: 12,
          });
        } else {
          const png = await rasterizeTextToPngBytes({...obj, color: '#1c1917', fontSize: obj.fontSize || 10});
          const embedded = await outDoc.embedPng(png);
          page.drawImage(embedded, {x: pdfX + 4, y: pdfYBottom + 4, width: obj.width - 8, height: obj.height - 8});
        }
      }
      continue;
    }

    if ((obj.kind === 'text' || obj.kind === 'cover_replace') && (obj.text || obj.kind === 'cover_replace')) {
      if (obj.kind === 'cover_replace' || obj.backgroundColor) {
        const bg = hexToRgbNormalized(obj.backgroundColor || '#ffffff');
        page.drawRectangle({
          x: pdfX,
          y: pdfYBottom,
          width: obj.width,
          height: obj.height,
          color: rgb(bg.r, bg.g, bg.b),
          opacity: 1,
        });
      }
      const content = obj.text || '';
      if (!content) continue;

      if (hasNonWinAnsiChars(content) && typeof document !== 'undefined') {
        const png = await rasterizeTextToPngBytes(obj);
        const img = await outDoc.embedPng(png);
        page.drawImage(img, {
          x: pdfX,
          y: pdfYBottom,
          width: obj.width,
          height: obj.height,
          opacity,
          rotate: obj.rotation ? degrees(-obj.rotation) : undefined,
        });
      } else {
        const font = await getFont(getStandardFontKey(obj.fontFamily, obj.bold, obj.italic));
        const size = obj.fontSize || 14;
        const c = hexToRgbNormalized(obj.color || '#0f172a');
        const lines = content.split('\n');
        let curY = pdfYTop - size;
        for (const line of lines) {
          let drawX = pdfX + 2;
          if (obj.align === 'center') {
            drawX = pdfX + Math.max(0, (obj.width - font.widthOfTextAtSize(line, size)) / 2);
          } else if (obj.align === 'right') {
            drawX = pdfX + Math.max(0, obj.width - font.widthOfTextAtSize(line, size) - 2);
          }
          page.drawText(line, {
            x: drawX,
            y: curY,
            size,
            font,
            color: rgb(c.r, c.g, c.b),
            opacity,
            rotate: obj.rotation ? degrees(-obj.rotation) : undefined,
          });
          if (obj.underline) {
            page.drawLine({
              start: {x: drawX, y: curY - 2},
              end: {x: drawX + font.widthOfTextAtSize(line, size), y: curY - 2},
              thickness: Math.max(0.8, size * 0.06),
              color: rgb(c.r, c.g, c.b),
              opacity,
            });
          }
          curY -= size * 1.25;
        }
      }
      continue;
    }

    if ((obj.kind === 'image' || obj.kind === 'signature') && obj.dataUrl) {
      const {bytes, kind} = await ensurePngOrJpgBytes(obj.dataUrl);
      const embedded = kind === 'png' ? await outDoc.embedPng(bytes) : await outDoc.embedJpg(bytes);
      page.drawImage(embedded, {
        x: pdfX,
        y: pdfYBottom,
        width: obj.width,
        height: obj.height,
        opacity,
        rotate: obj.rotation ? degrees(-obj.rotation) : undefined,
      });
      continue;
    }

    if (obj.kind === 'form_text') {
      const form = outDoc.getForm();
      const fieldName = obj.fieldName || `dropx_text_${obj.id}`;
      try {
        const tf = form.createTextField(fieldName);
        if (obj.text) tf.setText(obj.text);
        tf.addToPage(page, {
          x: pdfX,
          y: pdfYBottom,
          width: Math.max(40, obj.width),
          height: Math.max(18, obj.height),
        });
      } catch {
        // Fallback when duplicate name exists
      }
      continue;
    }

    if (obj.kind === 'form_checkbox') {
      const form = outDoc.getForm();
      const fieldName = obj.fieldName || `dropx_chk_${obj.id}`;
      try {
        const cb = form.createCheckBox(fieldName);
        cb.addToPage(page, {
          x: pdfX,
          y: pdfYBottom,
          width: Math.max(14, Math.min(obj.width, obj.height)),
          height: Math.max(14, Math.min(obj.width, obj.height)),
        });
        if (obj.checked) cb.check();
      } catch {
        // Skip duplicate name
      }
    }
  }

  void pageW;
}

/**
 * Permanently rasterizes a page containing Redact objects so underlying text,
 * vector glyphs, and annotations in redacted regions are physically destroyed.
 */
async function buildRedactedRasterPage(
  outDoc: PDFDocument,
  pdfJsDoc: PdfJsDocumentProxy,
  pageDesc: PageDescriptor,
  pageOverlays: OverlayObject[]
): Promise<PDFPage> {
  const scale = 2.0;
  const page = await pdfJsDoc.getPage(pageDesc.sourcePageNumber!);
  const totalRot = ((page.rotate + pageDesc.rotation) % 360 + 360) % 360;
  const baseVp = page.getViewport({scale: 1, rotation: totalRot});
  const vp = page.getViewport({scale, rotation: totalRot});

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;

  // Burn permanent opaque redaction rectangles directly into the bitmap
  ctx.fillStyle = '#000000';
  for (const r of pageOverlays.filter((o) => o.kind === 'redact')) {
    ctx.fillRect(r.x * scale, r.y * scale, r.width * scale, r.height * scale);
  }
  page.cleanup();

  const jpgBytes = await dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92));
  const embedded = await outDoc.embedJpg(jpgBytes);
  const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
  outPage.drawImage(embedded, {x: 0, y: 0, width: baseVp.width, height: baseVp.height});
  return outPage;
}

function applyCropToPage(page: PDFPage, crop: PageDescriptor['crop']) {
  const hasCrop = crop.top > 0 || crop.right > 0 || crop.bottom > 0 || crop.left > 0;
  if (!hasCrop) return;
  const {x, y, width, height} = page.getMediaBox();
  const top = Math.min(40, Math.max(0, crop.top)) / 100;
  const right = Math.min(40, Math.max(0, crop.right)) / 100;
  const bottom = Math.min(40, Math.max(0, crop.bottom)) / 100;
  const left = Math.min(40, Math.max(0, crop.left)) / 100;
  const cx = x + width * left;
  const cy = y + height * bottom;
  const cw = Math.max(40, width * (1 - left - right));
  const ch = Math.max(40, height * (1 - top - bottom));
  page.setCropBox(cx, cy, cw, ch);
  page.setMediaBox(cx, cy, cw, ch);
}

function applyFormValues(doc: PDFDocument, values: Record<string, string | boolean>) {
  const entries = Object.entries(values);
  if (entries.length === 0) return;
  try {
    const form = doc.getForm();
    for (const [name, val] of entries) {
      try {
        const field = form.getField(name);
        if (field instanceof PDFTextField && typeof val === 'string') {
          field.setText(val);
        } else if (field instanceof PDFCheckBox && typeof val === 'boolean') {
          if (val) field.check();
          else field.uncheck();
        } else if (field instanceof PDFDropdown && typeof val === 'string') {
          field.select(val);
        } else if (field instanceof PDFRadioGroup && typeof val === 'string') {
          field.select(val);
        }
      } catch {
        // Skip field mismatch cleanly
      }
    }
  } catch {
    // Document has no AcroForm dictionary
  }
}

export async function exportEditedPdf(params: {
  sourceBytes: ArrayBuffer;
  sourcePassword?: string;
  pages: PageDescriptor[];
  overlays: OverlayObject[];
  formValues: Record<string, string | boolean>;
  options?: ExportOptions;
}): Promise<Uint8Array> {
  const opts = params.options || {};
  const targetPages =
    opts.selectedPageIds && opts.selectedPageIds.length > 0
      ? params.pages.filter((p) => opts.selectedPageIds!.includes(p.id))
      : params.pages;

  if (targetPages.length === 0) {
    throw new Error('Cannot export a PDF with zero pages.');
  }

  let srcDoc: PDFDocument;
  try {
    srcDoc = await PDFDocument.load(params.sourceBytes.slice(0), {ignoreEncryption: true});
    if (params.sourcePassword) {
      await unlockInPlace(srcDoc, params.sourcePassword);
    }
  } catch {
    srcDoc = await PDFDocument.load(params.sourceBytes.slice(0), {ignoreEncryption: true});
  }

  // Apply existing AcroForm edits before copying pages (when single-source intact)
  applyFormValues(srcDoc, params.formValues);

  const hasAnyRedaction = targetPages.some((p) =>
    params.overlays.some((o) => o.pageId === p.id && o.kind === 'redact')
  );
  const pdfJsHandle = hasAnyRedaction
    ? await openPdfDocumentForEditing(params.sourceBytes, params.sourcePassword)
    : null;

  const outDoc = await PDFDocument.create();
  const fontCache = new Map<StandardFonts, PDFFont>();

  try {
    const total = targetPages.length;
    for (let i = 0; i < total; i++) {
      const desc = targetPages[i];
      const pageOverlays = params.overlays.filter((o) => o.pageId === desc.id);
      const hasRedaction = pageOverlays.some((o) => o.kind === 'redact');
      let outPage: PDFPage;

      if (hasRedaction && desc.sourcePageNumber && pdfJsHandle) {
        outPage = await buildRedactedRasterPage(outDoc, pdfJsHandle.doc, desc, pageOverlays);
        await drawOverlaysOnPdfPage(outDoc, outPage, pageOverlays, fontCache, {
          includeRedactions: false,
        });
      } else if (desc.sourcePageNumber) {
        const [copied] = await outDoc.copyPages(srcDoc, [desc.sourcePageNumber - 1]);
        if (desc.rotation) {
          const cur = copied.getRotation().angle;
          copied.setRotation(degrees((cur + desc.rotation) % 360));
        }
        applyCropToPage(copied, desc.crop);
        outPage = outDoc.addPage(copied);

        if (opts.removeExistingAnnotations) {
          try {
            outPage.node.delete(pdfLib.PDFName.of('Annots'));
          } catch {
            // No annots
          }
        }
        await drawOverlaysOnPdfPage(outDoc, outPage, pageOverlays, fontCache, {
          includeRedactions: false,
        });
      } else {
        outPage = outDoc.addPage([desc.widthPt || 595.28, desc.heightPt || 841.89]);
        await drawOverlaysOnPdfPage(outDoc, outPage, pageOverlays, fontCache, {
          includeRedactions: true,
        });
      }

      // Optional watermark
      if (opts.watermark?.enabled && opts.watermark.text.trim()) {
        const {width: w, height: h} = outPage.getSize();
        const wmFont = fontCache.get(StandardFonts.HelveticaBold) || (await outDoc.embedFont(StandardFonts.HelveticaBold));
        fontCache.set(StandardFonts.HelveticaBold, wmFont);
        const wmColor = hexToRgbNormalized(opts.watermark.color || '#06b6d4');
        const wmText = opts.watermark.text.trim();
        const wmSize = opts.watermark.fontSize || 42;
        const textWidth = wmFont.widthOfTextAtSize(wmText, wmSize);
        outPage.drawText(wmText, {
          x: (w - textWidth * Math.cos(((opts.watermark.rotation || 35) * Math.PI) / 180)) / 2,
          y: h / 2 - wmSize / 2,
          size: wmSize,
          font: wmFont,
          color: rgb(wmColor.r, wmColor.g, wmColor.b),
          opacity: Math.min(1, Math.max(0.05, opts.watermark.opacity ?? 0.2)),
          rotate: degrees(opts.watermark.rotation ?? 35),
        });
      }

      // Optional page numbers
      if (opts.pageNumbers?.enabled) {
        const {width: w, height: h} = outPage.getSize();
        const numFont = fontCache.get(StandardFonts.Helvetica) || (await outDoc.embedFont(StandardFonts.Helvetica));
        fontCache.set(StandardFonts.Helvetica, numFont);
        const numColor = hexToRgbNormalized(opts.pageNumbers.color || '#475569');
        const numSize = opts.pageNumbers.fontSize || 10;
        const displayNum = opts.pageNumbers.startAt + i;
        const label =
          opts.pageNumbers.format === 'n_of_total'
            ? `${displayNum} / ${opts.pageNumbers.startAt + total - 1}`
            : opts.pageNumbers.format === 'page_n'
              ? `Page ${displayNum}`
              : `${displayNum}`;
        const tw = numFont.widthOfTextAtSize(label, numSize);
        let nx = (w - tw) / 2;
        let ny = 20;
        if (opts.pageNumbers.position === 'bottom-left') nx = 28;
        if (opts.pageNumbers.position === 'bottom-right') nx = w - tw - 28;
        if (opts.pageNumbers.position === 'top-center') ny = h - 26;
        outPage.drawText(label, {
          x: nx,
          y: ny,
          size: numSize,
          font: numFont,
          color: rgb(numColor.r, numColor.g, numColor.b),
        });
      }

      opts.onProgress?.(i + 1, total, `Exporting page ${i + 1} of ${total}`);
    }

    if (opts.flattenAnnotations) {
      try {
        outDoc.getForm().flatten();
      } catch {
        // No form fields to flatten
      }
    }

    if (opts.metadata) {
      applyMetadata(outDoc, opts.metadata);
    }

    const useObjectStreams = opts.encryptPassword ? false : Boolean(opts.optimizeStreams);
    const plainBytes = await outDoc.save({useObjectStreams});

    if (opts.encryptPassword && opts.encryptPassword.trim()) {
      return await encryptPdfBytes(plainBytes, opts.encryptPassword);
    }
    return plainBytes;
  } finally {
    if (pdfJsHandle) await pdfJsHandle.destroy();
  }
}

function applyMetadata(doc: PDFDocument, meta: Partial<PdfMetadataFields>) {
  if (meta.title !== undefined) doc.setTitle(meta.title);
  if (meta.author !== undefined) doc.setAuthor(meta.author);
  if (meta.subject !== undefined) doc.setSubject(meta.subject);
  if (meta.keywords !== undefined) {
    const arr = meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    doc.setKeywords(arr);
  }
  if (meta.creator !== undefined) doc.setCreator(meta.creator || 'DropX PDF Editor');
}

export async function unlockPdfBytesLosslessOrRaster(
  bytes: ArrayBuffer,
  password: string
): Promise<{bytes: Uint8Array; mode: 'lossless' | 'rasterized'}> {
  try {
    const doc = await PDFDocument.load(bytes.slice(0), {ignoreEncryption: true});
    await unlockInPlace(doc, password);
    const out = await doc.save({useObjectStreams: false});
    return {bytes: out, mode: 'lossless'};
  } catch {
    // Fallback via PDF.js rendering for encrypted object-stream or AES-128 PDFs
    const handle = await openPdfDocumentForEditing(bytes, password);
    try {
      const outDoc = await PDFDocument.create();
      for (let i = 1; i <= handle.doc.numPages; i++) {
        const page = await handle.doc.getPage(i);
        const baseVp = page.getViewport({scale: 1});
        const vp = page.getViewport({scale: 1.8});
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;
        const jpgBytes = await dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92));
        const img = await outDoc.embedJpg(jpgBytes);
        const p = outDoc.addPage([baseVp.width, baseVp.height]);
        p.drawImage(img, {x: 0, y: 0, width: baseVp.width, height: baseVp.height});
        page.cleanup();
      }
      return {bytes: await outDoc.save(), mode: 'rasterized'};
    } finally {
      await handle.destroy();
    }
  }
}

export async function mergePdfByteArrays(items: Uint8Array[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const bytes of items) {
    const src = await PDFDocument.load(bytes, {ignoreEncryption: false});
    const copied = await out.copyPages(src, src.getPageIndices());
    for (const p of copied) out.addPage(p);
  }
  return await out.save({useObjectStreams: true});
}

export async function repairRebuildPdf(bytes: ArrayBuffer): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes.slice(0), {ignoreEncryption: true});
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  for (const p of copied) out.addPage(p);
  return await out.save({useObjectStreams: true});
}

export async function splitPagesToZipBlob(params: {
  sourceBytes: ArrayBuffer;
  sourcePassword?: string;
  pages: PageDescriptor[];
  overlays: OverlayObject[];
  formValues: Record<string, string | boolean>;
  baseName: string;
  selectedOnly?: boolean;
  selectedPageIds?: string[];
  onProgress?: (done: number, total: number) => void;
}): Promise<Blob> {
  const zip = new JSZip();
  const target =
    params.selectedOnly && params.selectedPageIds && params.selectedPageIds.length > 0
      ? params.pages.filter((p) => params.selectedPageIds!.includes(p.id))
      : params.pages;
  const cleanName = params.baseName.replace(/\.pdf$/i, '') || 'document';

  for (let i = 0; i < target.length; i++) {
    const singleBytes = await exportEditedPdf({
      sourceBytes: params.sourceBytes,
      sourcePassword: params.sourcePassword,
      pages: params.pages,
      overlays: params.overlays,
      formValues: params.formValues,
      options: {selectedPageIds: [target[i].id]},
    });
    zip.file(`${cleanName}-page-${i + 1}.pdf`, singleBytes);
    params.onProgress?.(i + 1, target.length);
  }
  return await zip.generateAsync({type: 'blob'});
}

export async function convertPdfPagesToImagesZip(params: {
  pdfJsDoc: PdfJsDocumentProxy;
  pages: PageDescriptor[];
  baseName: string;
  format: 'jpeg' | 'png';
  scale?: number;
  quality?: number;
  onProgress?: (done: number, total: number) => void;
}): Promise<Blob> {
  const zip = new JSZip();
  const cleanName = params.baseName.replace(/\.pdf$/i, '') || 'document';
  const scale = params.scale ?? 1.8;
  const mime = params.format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = params.format === 'png' ? 'png' : 'jpg';

  for (let i = 0; i < params.pages.length; i++) {
    const desc = params.pages[i];
    if (!desc.sourcePageNumber) continue;
    const page = await params.pdfJsDoc.getPage(desc.sourcePageNumber);
    const totalRot = ((page.rotate + desc.rotation) % 360 + 360) % 360;
    const vp = page.getViewport({scale, rotation: totalRot});
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({canvasContext: ctx, viewport: vp, canvas}).promise;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image export failed'))),
        mime,
        params.quality ?? 0.9
      );
    });
    zip.file(`${cleanName}-page-${i + 1}.${ext}`, blob);
    page.cleanup();
    params.onProgress?.(i + 1, params.pages.length);
  }
  return await zip.generateAsync({type: 'blob'});
}
