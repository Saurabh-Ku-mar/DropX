import {PDFDocument, StandardFonts, rgb} from 'pdf-lib';
import type {CenterPublicConfig, PrintJobView} from './cscApi';

/**
 * Generates an offline-capable printable PDF invoice/receipt for a CSC print job.
 * Note: pdf-lib StandardFonts use WinAnsi encoding, so text is rendered cleanly in ASCII/INR format.
 */
export async function generateReceiptPdfBlob(
  job: PrintJobView,
  center?: Partial<CenterPublicConfig>
): Promise<Blob> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([420, 560]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.06, 0.1, 0.18);
  const muted = rgb(0.35, 0.42, 0.52);
  const accent = rgb(0.02, 0.58, 0.72);
  const line = rgb(0.84, 0.88, 0.92);

  let y = 520;
  const x = 32;
  const right = 388;

  const safe = (v: string) => v.replace(/[^\x20-\x7E]/g, ' ').trim();

  // Header
  page.drawText(safe(center?.centerName || 'DROPX CSC Digital Seva Centre'), {
    x,
    y,
    size: 15,
    font: bold,
    color: ink,
  });
  y -= 16;
  if (center?.address) {
    page.drawText(safe(center.address).slice(0, 62), {x, y, size: 8.5, font, color: muted});
    y -= 12;
  }
  if (center?.contactPhone) {
    page.drawText(`Phone: ${safe(center.contactPhone)}`, {x, y, size: 8.5, font, color: muted});
    y -= 12;
  }
  y -= 4;
  page.drawLine({start: {x, y}, end: {x: right, y}, thickness: 1.5, color: accent});
  y -= 24;

  // Token Box
  page.drawRectangle({x, y: y - 34, width: right - x, height: 46, color: rgb(0.94, 0.98, 1), borderColor: accent, borderWidth: 0.8});
  page.drawText('PRINT TOKEN', {x: x + 12, y: y - 4, size: 8, font: bold, color: accent});
  page.drawText(safe(job.tokenNumber), {x: x + 12, y: y - 24, size: 18, font: bold, color: ink});
  page.drawText(`JOB: ${safe(job.id)}`, {x: 220, y: y - 8, size: 8.5, font, color: muted});
  page.drawText(`STATUS: ${safe(job.status.toUpperCase())}`, {x: 220, y: y - 22, size: 9, font: bold, color: ink});
  y -= 56;

  const drawRow = (label: string, value: string, isBold = false) => {
    page.drawText(safe(label), {x, y, size: 9.5, font, color: muted});
    const text = safe(value).slice(0, 42);
    const w = (isBold ? bold : font).widthOfTextAtSize(text, 9.5);
    page.drawText(text, {x: right - w, y, size: 9.5, font: isBold ? bold : font, color: ink});
    y -= 18;
  };

  drawRow('Date & Time', new Date(job.createdAt).toLocaleString('en-IN'));
  drawRow('Customer', job.customerName || 'Walk-in Customer');
  if (job.mobileNumber) drawRow('Mobile', job.mobileNumber);
  drawRow('Document', job.fileName.length > 34 ? `${job.fileName.slice(0, 31)}...` : job.fileName);
  drawRow('Paper & Color', `${job.paperSize} / ${job.colorMode === 'color' ? 'Color' : 'B&W'}`);
  drawRow('Sides / Layout', `${job.duplex === 'double' ? 'Double-sided' : 'Single-sided'} / ${job.orientation}`);
  drawRow('Pages x Copies', `${job.selectedPageCount} x ${job.copies} (${job.selectedPageCount * job.copies} units)`);
  drawRow('Priority', job.priority === 'urgent' ? 'Urgent' : 'Normal');
  drawRow('Source Mode', job.sourceMode === 'local' ? 'Local Wi-Fi' : 'Online');

  y -= 4;
  page.drawLine({start: {x, y}, end: {x: right, y}, thickness: 0.75, color: line});
  y -= 18;

  drawRow('Rate per page', `INR ${job.pricePerPage.toFixed(2)}`);
  drawRow('Print Subtotal', `INR ${job.subtotal.toFixed(2)}`);
  if (job.urgentFee > 0) drawRow('Urgent Fee', `INR ${job.urgentFee.toFixed(2)}`);

  y -= 2;
  page.drawLine({start: {x, y}, end: {x: right, y}, thickness: 1.2, color: ink});
  y -= 20;

  page.drawText('TOTAL AMOUNT', {x, y, size: 11, font: bold, color: ink});
  const totalStr = `INR ${job.totalPrice.toFixed(2)}`;
  page.drawText(totalStr, {
    x: right - bold.widthOfTextAtSize(totalStr, 13),
    y,
    size: 13,
    font: bold,
    color: accent,
  });
  y -= 22;

  drawRow('Payment Status', job.paymentStatus.replace('_', ' ').toUpperCase(), true);
  if (job.paymentRef) drawRow('Payment Ref', job.paymentRef);
  drawRow('Spooler Confirmed', job.agentConfirmed ? 'Yes (Print Agent)' : 'No (Pending/Manual)');

  y -= 12;
  page.drawLine({start: {x, y}, end: {x: right, y}, thickness: 0.75, color: line});
  y -= 16;
  page.drawText('Thank you for using DROPX CSC. Files auto-delete per retention policy.', {
    x,
    y,
    size: 8,
    font,
    color: muted,
  });
  y -= 12;
  page.drawText('Note: Payment status is verified by the CSC operator before final settlement.', {
    x,
    y,
    size: 7.5,
    font,
    color: muted,
  });

  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], {type: 'application/pdf'});
}

export async function downloadReceiptPdf(job: PrintJobView, center?: Partial<CenterPublicConfig>): Promise<void> {
  const blob = await generateReceiptPdfBlob(job, center);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DROPX-Receipt-${job.tokenNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
