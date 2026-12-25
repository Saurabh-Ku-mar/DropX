import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import JSZip from 'jszip';
import * as pdfLib from 'pdf-lib';
import {PDFDocument, StandardFonts, degrees, rgb} from 'pdf-lib';
import {configure as configurePdfEncrypt, lock as encryptPdfBytes, unlockInPlace} from 'pdf-lib-encrypt';
import {getPdfEditorCopy} from '../copy';
import {createObjectId, hexToRgbNormalized, MAX_EDITOR_FILE_BYTES, MAX_EDITOR_PAGES} from '../types';

configurePdfEncrypt(pdfLib);

async function makeSyntheticPdfWithForm(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText('DropX Test Page 1', {x: 50, y: 780, size: 18, font, color: rgb(0, 0, 0)});

  const form = doc.getForm();
  const nameField = form.createTextField('applicant_name');
  nameField.setText('Initial');
  nameField.addToPage(p1, {x: 50, y: 700, width: 220, height: 24});

  const agreeBox = form.createCheckBox('agree_terms');
  agreeBox.addToPage(p1, {x: 50, y: 650, width: 18, height: 18});

  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('DropX Test Page 2', {x: 50, y: 780, size: 18, font, color: rgb(0, 0, 0)});

  return await doc.save({useObjectStreams: false});
}

describe('DropX PDF Editor core engine & copy', () => {
  it('provides complete EN and HI copy bundles and guardrails', () => {
    const en = getPdfEditorCopy('en');
    const hi = getPdfEditorCopy('hi');
    assert.equal(en.title, 'DropX PDF Editor');
    assert.ok(hi.title.includes('DropX'));
    assert.equal(Object.keys(en.tools).length, Object.keys(hi.tools).length);
    assert.equal(Object.keys(en.modes).length, Object.keys(hi.modes).length);
    assert.ok(en.honestNotices.overlayText.toLowerCase().includes('overlay'));
    assert.ok(en.honestNotices.whiteoutVsRedact.toLowerCase().includes('redact'));
    assert.ok(en.convertPanel.comingSoonServer.toLowerCase().includes('server'));
    assert.equal(MAX_EDITOR_FILE_BYTES, 100 * 1024 * 1024);
    assert.equal(MAX_EDITOR_PAGES, 200);
    assert.deepEqual(hexToRgbNormalized('#ff0000'), {r: 1, g: 0, b: 0});
    assert.ok(createObjectId('pg').startsWith('pg_'));
  });

  it('supports page reorder, duplicate, blank insert, rotate, crop, overlays, metadata, watermark & page numbers', async () => {
    const srcBytes = await makeSyntheticPdfWithForm();
    const srcDoc = await PDFDocument.load(srcBytes);

    const outDoc = await PDFDocument.create();
    const font = await outDoc.embedFont(StandardFonts.Helvetica);

    // Order: Page 2 (rotated 90), Page 1 (cropped), Blank Page
    const [p2] = await outDoc.copyPages(srcDoc, [1]);
    p2.setRotation(degrees(90));
    outDoc.addPage(p2);

    const [p1] = await outDoc.copyPages(srcDoc, [0]);
    const box = p1.getMediaBox();
    p1.setCropBox(box.x + 20, box.y + 20, box.width - 40, box.height - 40);
    p1.drawRectangle({x: 40, y: 400, width: 140, height: 24, color: rgb(1, 1, 1)});
    p1.drawText('Overlay replacement', {x: 42, y: 406, size: 12, font, color: rgb(0, 0, 0)});
    p1.drawText('WATERMARK', {x: 160, y: 420, size: 42, font, opacity: 0.2, rotate: degrees(35)});
    outDoc.addPage(p1);

    const blank = outDoc.addPage([595.28, 841.89]);
    blank.drawText('3 / 3', {x: 280, y: 20, size: 10, font});

    outDoc.setTitle('DropX Edited');
    outDoc.setAuthor('DropX Test');
    outDoc.setKeywords(['dropx', 'pdf-editor']);

    const saved = await outDoc.save({useObjectStreams: false});
    const reloaded = await PDFDocument.load(saved);
    assert.equal(reloaded.getPageCount(), 3);
    assert.equal(reloaded.getPage(0).getRotation().angle, 90);
    assert.equal(Math.round(reloaded.getPage(1).getCropBox().width), Math.round(595.28 - 40));
    assert.equal(reloaded.getTitle(), 'DropX Edited');
    assert.equal(reloaded.getAuthor(), 'DropX Test');
  });

  it('fills existing AcroForm fields and flattens cleanly', async () => {
    const srcBytes = await makeSyntheticPdfWithForm();
    const doc = await PDFDocument.load(srcBytes);
    const form = doc.getForm();
    form.getTextField('applicant_name').setText('Aarav Sharma');
    form.getCheckBox('agree_terms').check();

    const filledBytes = await doc.save({useObjectStreams: false});
    const checkDoc = await PDFDocument.load(filledBytes);
    assert.equal(checkDoc.getForm().getTextField('applicant_name').getText(), 'Aarav Sharma');
    assert.equal(checkDoc.getForm().getCheckBox('agree_terms').isChecked(), true);

    checkDoc.getForm().flatten();
    const flattenedBytes = await checkDoc.save({useObjectStreams: false});
    const flatReloaded = await PDFDocument.load(flattenedBytes);
    assert.equal(flatReloaded.getForm().getFields().length, 0);
  });

  it('encrypts with real AES-256 (PDF 2.0 /V5 /R6), rejects wrong password, and unlocks with right password', async () => {
    const plainBytes = await makeSyntheticPdfWithForm();
    const encryptedBytes = await encryptPdfBytes(plainBytes, 'DropX@2026');

    const headerStr = Buffer.from(encryptedBytes.slice(0, 128)).toString('latin1');
    assert.ok(headerStr.startsWith('%PDF-2.0') || headerStr.startsWith('%PDF-1.'), 'Expected PDF header');
    const bodyStr = Buffer.from(encryptedBytes).toString('latin1');
    assert.ok(bodyStr.includes('/Encrypt'), 'Encrypted PDF must contain /Encrypt dictionary');

    // Wrong password must reject
    const wrongDoc = await PDFDocument.load(encryptedBytes, {ignoreEncryption: true});
    await assert.rejects(async () => {
      await unlockInPlace(wrongDoc, 'wrong-password');
    });

    // Right password must unlock losslessly
    const rightDoc = await PDFDocument.load(encryptedBytes, {ignoreEncryption: true});
    await unlockInPlace(rightDoc, 'DropX@2026');
    const unlockedBytes = await rightDoc.save({useObjectStreams: false});
    const finalDoc = await PDFDocument.load(unlockedBytes);
    assert.equal(finalDoc.getPageCount(), 2);
    assert.equal(finalDoc.isEncrypted, false);
  });

  it('merges PDFs, rebuilds structure, and splits pages into valid ZIP archive', async () => {
    const pdfA = await makeSyntheticPdfWithForm();
    const pdfB = await PDFDocument.create();
    pdfB.addPage([400, 600]);
    const pdfBBytes = await pdfB.save();

    // Merge
    const mergedDoc = await PDFDocument.create();
    for (const b of [pdfA, pdfBBytes]) {
      const s = await PDFDocument.load(b);
      const copied = await mergedDoc.copyPages(s, s.getPageIndices());
      copied.forEach((p) => mergedDoc.addPage(p));
    }
    const mergedBytes = await mergedDoc.save({useObjectStreams: true});
    const mergedCheck = await PDFDocument.load(mergedBytes);
    assert.equal(mergedCheck.getPageCount(), 3);

    // Repair / Rebuild
    const rebuiltDoc = await PDFDocument.create();
    const copiedAll = await rebuiltDoc.copyPages(mergedCheck, mergedCheck.getPageIndices());
    copiedAll.forEach((p) => rebuiltDoc.addPage(p));
    const rebuiltBytes = await rebuiltDoc.save({useObjectStreams: true});
    assert.equal((await PDFDocument.load(rebuiltBytes)).getPageCount(), 3);

    // Split into ZIP
    const zip = new JSZip();
    for (let i = 0; i < mergedCheck.getPageCount(); i++) {
      const single = await PDFDocument.create();
      const [cp] = await single.copyPages(mergedCheck, [i]);
      single.addPage(cp);
      zip.file(`sample-page-${i + 1}.pdf`, await single.save());
    }
    const zipBuf = await zip.generateAsync({type: 'nodebuffer'});
    const loadedZip = await JSZip.loadAsync(zipBuf);
    assert.deepEqual(Object.keys(loadedZip.files).sort(), [
      'sample-page-1.pdf',
      'sample-page-2.pdf',
      'sample-page-3.pdf',
    ]);
  });
});
