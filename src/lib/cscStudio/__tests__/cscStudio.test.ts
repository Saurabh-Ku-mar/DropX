import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {
  computePassportGridCapacity,
  DEFAULT_PASSPORT_SHEET_CONFIG,
  getPaperSizeMm,
  PASSPORT_PRESETS,
  type PassportPresetId,
  type SheetPaperId,
} from '../imageEngine';
import {getCscWorkspaceCopy} from '../copy';
import {calculatePrintPrice, CscStore, DEFAULT_PRICING} from '../../../../server/cscStore';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('getPaperSizeMm clamps custom dimensions safely', () => {
  const low = getPaperSizeMm('Custom', 10, 5);
  assert.deepEqual(low, {w: 50, h: 50});

  const high = getPaperSizeMm('Custom', 1200, 1500);
  assert.deepEqual(high, {w: 600, h: 900});

  const a3 = getPaperSizeMm('A3');
  assert.deepEqual(a3, {w: 297, h: 420});

  const a5 = getPaperSizeMm('A5');
  assert.deepEqual(a5, {w: 148, h: 210});
});

test('computePassportGridCapacity calculates valid positive grids across presets and papers', () => {
  const papers: SheetPaperId[] = ['A4', 'A3', '4x6', 'Legal', 'Letter', 'Custom'];
  const presets = Object.keys(PASSPORT_PRESETS) as PassportPresetId[];

  for (const paper of papers) {
    for (const preset of presets) {
      const res = computePassportGridCapacity({
        ...DEFAULT_PASSPORT_SHEET_CONFIG,
        paper,
        preset,
        customPaperWidthMm: 210,
        customPaperHeightMm: 297,
      });
      assert.ok(res.cols >= 1, `${paper}/${preset} cols >= 1`);
      assert.ok(res.rows >= 1, `${paper}/${preset} rows >= 1`);
      assert.equal(res.maxFit, res.cols * res.rows);
    }
  }

  // Standard Indian 35×45mm on A4 (210×297mm, 10mm margins, 4mm gap) fits 4×5 = 20 photos
  const stdA4 = computePassportGridCapacity({
    ...DEFAULT_PASSPORT_SHEET_CONFIG,
    paper: 'A4',
    preset: 'in_35x45',
    marginMm: 10,
    gapMm: 4,
  });
  assert.equal(stdA4.cols, 4);
  assert.equal(stdA4.rows, 5);
  assert.equal(stdA4.maxFit, 20);
});

test('EN and HI workspace copy bundles have exact key parity', () => {
  const enKeys = collectKeys(getCscWorkspaceCopy('en') as unknown as Record<string, unknown>);
  const hiKeys = collectKeys(getCscWorkspaceCopy('hi') as unknown as Record<string, unknown>);
  assert.deepEqual(enKeys, hiKeys);
});

test('calculatePrintPrice supports A3, Custom, and legacy pricing without A3 fields', () => {
  const a3Bw = calculatePrintPrice(DEFAULT_PRICING, {
    paperSize: 'A3',
    colorMode: 'bw',
    duplex: 'single',
    priority: 'normal',
    selectedPageCount: 2,
    copies: 3,
  });
  assert.equal(a3Bw.pricePerPage, DEFAULT_PRICING.a3Bw);
  assert.equal(a3Bw.totalPrice, (DEFAULT_PRICING.a3Bw || 8) * 6);

  // Legacy pricing JSON missing a3Bw / a3Color falls back gracefully
  const legacyPricing = {...DEFAULT_PRICING};
  delete legacyPricing.a3Bw;
  delete legacyPricing.a3Color;
  const a3Fallback = calculatePrintPrice(legacyPricing, {
    paperSize: 'A3',
    colorMode: 'color',
    duplex: 'single',
    priority: 'normal',
    selectedPageCount: 1,
    copies: 2,
  });
  assert.equal(a3Fallback.pricePerPage, 25);
  assert.equal(a3Fallback.totalPrice, 50);

  // Custom falls back to A4 pricing rate
  const custom = calculatePrintPrice(DEFAULT_PRICING, {
    paperSize: 'Custom',
    colorMode: 'bw',
    duplex: 'single',
    priority: 'normal',
    selectedPageCount: 4,
    copies: 1,
  });
  assert.equal(custom.pricePerPage, DEFAULT_PRICING.a4Bw);
  assert.equal(custom.totalPrice, DEFAULT_PRICING.a4Bw * 4);
});

test('CscStore keeps customer original untouched when creating a linked edited print job', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dropx-csc-studio-test-'));
  const prevDir = process.env.CSC_DATA_DIR;
  process.env.CSC_DATA_DIR = tmpDir;

  try {
    const store = new CscStore();
    const orig = await store.createJob({
      customerTokenHash: 'hash_orig_1',
      idempotencyKey: 'idem_orig_1',
      sha256: 'abc123',
      currency: 'INR',
      customerName: 'Asha',
      mobileNumber: '',
      fileName: 'aadhaar.pdf',
      storedFileName: 'orig-aadhaar.pdf',
      mimeType: 'application/pdf',
      fileSize: 1234,
      totalDocumentPages: 2,
      selectedPageCount: 2,
      paperSize: 'A4',
      colorMode: 'bw',
      duplex: 'single',
      orientation: 'portrait',
      copies: 1,
      pageSelection: 'all',
      pageRange: '',
      instructions: 'Original upload',
      priority: 'normal',
      printerName: 'Default Printer',
      pricePerPage: 2,
      subtotal: 4,
      urgentFee: 0,
      totalPrice: 4,
      paymentStatus: 'unpaid',
      paymentRef: '',
      status: 'pending',
      statusNote: '',
      errorMessage: '',
      fileDeleted: false,
      sourceMode: 'local',
    });

    const confirmedTs = Date.now();
    const edited = await store.createJob({
      customerTokenHash: 'hash_edit_1',
      idempotencyKey: 'idem_edit_1',
      sha256: 'def456',
      currency: 'INR',
      customerName: 'Asha',
      mobileNumber: '',
      fileName: 'edited-aadhaar.pdf',
      storedFileName: 'edited-aadhaar.pdf',
      mimeType: 'application/pdf',
      fileSize: 2048,
      totalDocumentPages: 2,
      selectedPageCount: 2,
      paperSize: 'Custom',
      customWidthMm: 180,
      customHeightMm: 260,
      scaleMode: 'actual',
      marginMm: 8,
      printQuality: 'high',
      editedFromJobId: orig.id,
      operatorConfirmedAt: confirmedTs,
      colorMode: 'color',
      duplex: 'double',
      orientation: 'landscape',
      copies: 2,
      pageSelection: 'all',
      pageRange: '',
      instructions: 'Edited in studio',
      priority: 'normal',
      printerName: 'HP LaserJet',
      pricePerPage: 8,
      subtotal: 32,
      urgentFee: 0,
      totalPrice: 32,
      paymentStatus: 'unpaid',
      paymentRef: '',
      status: 'pending',
      statusNote: 'Operator edited',
      errorMessage: '',
      fileDeleted: false,
      sourceMode: 'local',
    });

    assert.notEqual(edited.id, orig.id);
    assert.notEqual(edited.tokenNumber, orig.tokenNumber);
    assert.equal(edited.editedFromJobId, orig.id);
    assert.equal(edited.operatorConfirmedAt, confirmedTs);
    assert.equal(edited.customWidthMm, 180);
    assert.equal(edited.customHeightMm, 260);
    assert.equal(edited.scaleMode, 'actual');
    assert.equal(edited.marginMm, 8);
    assert.equal(edited.printQuality, 'high');

    const persistedOrig = store.getJobById(orig.id);
    assert.ok(persistedOrig);
    assert.equal(persistedOrig!.fileName, 'aadhaar.pdf');
    assert.equal(persistedOrig!.storedFileName, 'orig-aadhaar.pdf');
    assert.equal(persistedOrig!.paperSize, 'A4');
  } finally {
    if (prevDir === undefined) delete process.env.CSC_DATA_DIR;
    else process.env.CSC_DATA_DIR = prevDir;
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});
