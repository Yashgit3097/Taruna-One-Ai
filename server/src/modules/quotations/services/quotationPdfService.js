import { createRequire } from 'node:module';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { amountInWords, formatCurrency } from '../../../common/utils/currency.js';

const require = createRequire(import.meta.url);
const notoPkgDir = path.dirname(require.resolve('@expo-google-fonts/noto-sans/package.json'));

const FONT_PATHS = {
  regular: path.join(notoPkgDir, '400Regular', 'NotoSans_400Regular.ttf'),
  medium: path.join(notoPkgDir, '500Medium', 'NotoSans_500Medium.ttf'),
  semibold: path.join(notoPkgDir, '600SemiBold', 'NotoSans_600SemiBold.ttf'),
  bold: path.join(notoPkgDir, '700Bold', 'NotoSans_700Bold.ttf'),
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // 515.28
const FOOTER_Y = PAGE_HEIGHT - 54; // 787.89
const SAFE_BOTTOM_Y = FOOTER_Y - 18; // 769.89

function safeHexColor(color) {
  return /^#[0-9a-fA-F]{6}$/.test(String(color || '')) ? color : '#0f172a';
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function decodeSafeDataImage(logoUrl) {
  if (!logoUrl || typeof logoUrl !== 'string') return null;
  const match = logoUrl.match(/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  try {
    const buf = Buffer.from(match[2], 'base64');
    return buf.length > 0 && buf.length <= 2 * 1024 * 1024 ? buf : null;
  } catch {
    return null;
  }
}

function drawTableHeader(doc, y, brandColor) {
  doc.save();
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 24, 3).fill(brandColor);
  doc.fillColor('#ffffff').font('NotoBold').fontSize(8);

  const textY = y + 7.5;
  doc.text('#', MARGIN + 6, textY, { width: 20 });
  doc.text('ITEM & DESCRIPTION', MARGIN + 26, textY, { width: 192 });
  doc.text('QTY', MARGIN + 220, textY, { width: 52, align: 'right' });
  doc.text('UNIT PRICE', MARGIN + 274, textY, { width: 70, align: 'right' });
  doc.text('DISC.', MARGIN + 346, textY, { width: 50, align: 'right' });
  doc.text('TAX', MARGIN + 398, textY, { width: 42, align: 'right' });
  doc.text('AMOUNT', MARGIN + 442, textY, { width: 67, align: 'right' });
  doc.restore();
  return y + 28;
}

function formatItemDiscount(item, currency) {
  const val = Number(item.discountAmount || 0);
  if (val <= 0) return '—';
  if (item.discountType === 'PERCENTAGE' && Number(item.discountValue || 0) > 0) {
    return `${Number(item.discountValue)}%`;
  }
  return formatCurrency(val, currency);
}

export const quotationPdfService = {
  /**
   * Generates an A4 quotation PDF in memory as a Buffer from authoritative
   * saved quotation, line items, workspace, and template records.
   */
  async generateBuffer({ quotation, items = [], workspace, template = null }) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };

      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: MARGIN,
          bufferPages: true,
          info: {
            Title: `${quotation.quotationNumber} - ${quotation.title}`,
            Author: template?.companyName || workspace?.name || 'TARUNA ONE AI',
            Subject: quotation.title || 'Business Quotation',
          },
        });

        doc.registerFont('NotoRegular', FONT_PATHS.regular);
        doc.registerFont('NotoMedium', FONT_PATHS.medium);
        doc.registerFont('NotoSemiBold', FONT_PATHS.semibold);
        doc.registerFont('NotoBold', FONT_PATHS.bold);

        const chunks = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('error', fail);
        doc.on('end', () => {
          if (!settled) {
            settled = true;
            resolve(Buffer.concat(chunks));
          }
        });

        const brandColor = safeHexColor(template?.primaryColor);
        const currency = String(
          quotation.currency || template?.defaultCurrency || workspace?.currency || 'INR'
        ).toUpperCase();
        const companyName = template?.companyName || workspace?.name || 'Business Quotation';

        // Top brand accent strip
        doc.rect(0, 0, PAGE_WIDTH, 5).fill(brandColor);

        // Header: Left (Company Branding) & Right (Quotation Meta)
        let leftY = 28;
        const logoBuffer = decodeSafeDataImage(template?.logoUrl);
        if (logoBuffer) {
          try {
            doc.image(logoBuffer, MARGIN, leftY, { fit: [120, 40] });
            leftY += 46;
          } catch {
            // Fall back to typographic company name if image decoding fails
          }
        }

        doc.fillColor(brandColor).font('NotoBold').fontSize(16).text(companyName, MARGIN, leftY, {
          width: 285,
        });
        leftY = doc.y + 3;

        doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
        if (template?.companyAddress) {
          doc.text(template.companyAddress, MARGIN, leftY, { width: 285 });
          leftY = doc.y + 2;
        }
        const companyContact = [template?.companyEmail, template?.companyPhone]
          .filter(Boolean)
          .join('  •  ');
        if (companyContact) {
          doc.text(companyContact, MARGIN, leftY, { width: 285 });
          leftY = doc.y + 2;
        }
        if (template?.gstin) {
          doc.font('NotoMedium').text(`GSTIN: ${template.gstin}`, MARGIN, leftY, { width: 285 });
          leftY = doc.y + 2;
        }

        // Header Right: QUOTATION & Meta Box
        const rightX = 345;
        const rightW = PAGE_WIDTH - MARGIN - rightX;
        doc.fillColor('#0f172a').font('NotoBold').fontSize(20).text('QUOTATION', rightX, 28, {
          width: rightW,
          align: 'right',
        });
        doc
          .fillColor(brandColor)
          .font('NotoSemiBold')
          .fontSize(10.5)
          .text(quotation.quotationNumber, rightX, 54, { width: rightW, align: 'right' });

        doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
        doc.text(`Issue Date: ${formatDate(quotation.issueDate)}`, rightX, 72, {
          width: rightW,
          align: 'right',
        });
        doc.text(`Valid Until: ${formatDate(quotation.validUntil)}`, rightX, 85, {
          width: rightW,
          align: 'right',
        });
        doc.text(`Status: ${quotation.status}`, rightX, 98, {
          width: rightW,
          align: 'right',
        });

        let cursorY = Math.max(leftY, 114) + 12;
        doc
          .moveTo(MARGIN, cursorY)
          .lineTo(PAGE_WIDTH - MARGIN, cursorY)
          .strokeColor('#e2e8f0')
          .lineWidth(1)
          .stroke();
        cursorY += 14;

        // Customer (Bill To) & Subject Info Card
        const cardTopY = cursorY;
        const colLeftW = 250;
        const colRightX = MARGIN + 275;
        const colRightW = CONTENT_WIDTH - 275;

        doc.fillColor('#64748b').font('NotoBold').fontSize(7.5);
        doc.text('BILL TO', MARGIN + 12, cardTopY + 10, { width: colLeftW });
        doc.text('QUOTATION DETAILS', colRightX, cardTopY + 10, { width: colRightW });

        let billY = cardTopY + 23;
        doc.fillColor('#0f172a').font('NotoSemiBold').fontSize(10).text(
          quotation.customerNameSnapshot || 'Valued Customer',
          MARGIN + 12,
          billY,
          { width: colLeftW - 16 }
        );
        billY = doc.y + 2;
        doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
        if (quotation.customerEmailSnapshot) {
          doc.text(quotation.customerEmailSnapshot, MARGIN + 12, billY, { width: colLeftW - 16 });
          billY = doc.y + 2;
        }
        if (quotation.customerPhoneSnapshot) {
          doc.text(quotation.customerPhoneSnapshot, MARGIN + 12, billY, { width: colLeftW - 16 });
          billY = doc.y + 2;
        }
        if (quotation.customerAddressSnapshot) {
          doc.text(quotation.customerAddressSnapshot, MARGIN + 12, billY, { width: colLeftW - 16 });
          billY = doc.y + 2;
        }

        let metaY = cardTopY + 23;
        doc.fillColor('#0f172a').font('NotoSemiBold').fontSize(10).text(
          quotation.title || 'Commercial Quotation',
          colRightX,
          metaY,
          { width: colRightW - 12 }
        );
        metaY = doc.y + 3;
        doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
        doc.text(`Currency: ${currency}`, colRightX, metaY, { width: colRightW - 12 });
        metaY = doc.y + 2;
        if (quotation.assignee?.name) {
          doc.text(`Prepared For / Owner: ${quotation.assignee.name}`, colRightX, metaY, {
            width: colRightW - 12,
          });
          metaY = doc.y + 2;
        } else if (quotation.creator?.name) {
          doc.text(`Prepared By: ${quotation.creator.name}`, colRightX, metaY, {
            width: colRightW - 12,
          });
          metaY = doc.y + 2;
        }

        const cardHeight = Math.max(billY, metaY) - cardTopY + 10;
        doc.save();
        doc
          .roundedRect(MARGIN, cardTopY, CONTENT_WIDTH, cardHeight, 4)
          .strokeColor('#e2e8f0')
          .lineWidth(0.75)
          .stroke();
        doc.restore();

        cursorY = cardTopY + cardHeight + 16;

        // Items Table
        cursorY = drawTableHeader(doc, cursorY, brandColor);

        items.forEach((item, idx) => {
          doc.font('NotoSemiBold').fontSize(9);
          const nameH = doc.heightOfString(item.name || '', { width: 192 });
          doc.font('NotoRegular').fontSize(8);
          const descText = [item.description, item.sku ? `SKU: ${item.sku}` : '']
            .filter(Boolean)
            .join('\n');
          const descH = descText ? doc.heightOfString(descText, { width: 192 }) + 3 : 0;
          const rowHeight = Math.max(24, nameH + descH + 12);

          if (cursorY + rowHeight > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = drawTableHeader(doc, 32, brandColor);
          }

          if (idx % 2 === 1) {
            doc.save();
            doc.rect(MARGIN, cursorY - 2, CONTENT_WIDTH, rowHeight).fill('#f8fafc');
            doc.restore();
          }

          const rowY = cursorY + 4;
          doc.fillColor('#64748b').font('NotoRegular').fontSize(8.5).text(String(idx + 1), MARGIN + 6, rowY, {
            width: 20,
          });

          doc.fillColor('#0f172a').font('NotoSemiBold').fontSize(9).text(item.name || 'Item', MARGIN + 26, rowY, {
            width: 192,
          });
          if (descText) {
            doc
              .fillColor('#64748b')
              .font('NotoRegular')
              .fontSize(8)
              .text(descText, MARGIN + 26, doc.y + 2, { width: 192 });
          }

          const qtyLabel = `${Number(item.quantity || 0)}${item.unit ? ` ${item.unit}` : ''}`;
          doc.fillColor('#0f172a').font('NotoRegular').fontSize(8.5);
          doc.text(qtyLabel, MARGIN + 220, rowY, { width: 52, align: 'right' });
          doc.text(formatCurrency(item.unitPrice, currency), MARGIN + 274, rowY, {
            width: 70,
            align: 'right',
          });
          doc.text(formatItemDiscount(item, currency), MARGIN + 346, rowY, {
            width: 50,
            align: 'right',
          });
          doc.text(`${Number(item.taxRate || 0)}%`, MARGIN + 398, rowY, {
            width: 42,
            align: 'right',
          });
          doc.font('NotoSemiBold').text(formatCurrency(item.lineTotal, currency), MARGIN + 442, rowY, {
            width: 67,
            align: 'right',
          });

          cursorY += rowHeight;
          doc
            .moveTo(MARGIN, cursorY - 2)
            .lineTo(PAGE_WIDTH - MARGIN, cursorY - 2)
            .strokeColor('#e2e8f0')
            .lineWidth(0.5)
            .stroke();
        });

        cursorY += 16;

        // Financial Summary & Amount in Words
        const subtotalNum = Number(quotation.subtotal || 0);
        const totalDiscountNum = Number(quotation.discountAmount || 0);
        const itemDiscountSum = items.reduce((acc, it) => acc + Number(it.discountAmount || 0), 0);
        const overallDiscountNum = Math.max(0, totalDiscountNum - itemDiscountSum);
        const taxableNum = Math.max(0, subtotalNum - totalDiscountNum);
        const taxNum = Number(quotation.taxAmount || 0);
        const grandTotalNum = Number(quotation.grandTotal || 0);
        const wordsText = amountInWords(grandTotalNum, currency);

        const summaryRows = [
          { label: 'Subtotal', value: formatCurrency(subtotalNum, currency) },
        ];
        if (itemDiscountSum > 0) {
          summaryRows.push({
            label: 'Item Discounts',
            value: `-${formatCurrency(itemDiscountSum, currency)}`,
          });
        }
        if (overallDiscountNum > 0) {
          summaryRows.push({
            label: 'Quotation Discount',
            value: `-${formatCurrency(overallDiscountNum, currency)}`,
          });
        }
        summaryRows.push({ label: 'Taxable Amount', value: formatCurrency(taxableNum, currency) });
        summaryRows.push({ label: 'Total Tax', value: formatCurrency(taxNum, currency) });

        const summaryHeight = summaryRows.length * 18 + 44;
        if (cursorY + summaryHeight > SAFE_BOTTOM_Y) {
          doc.addPage();
          doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
          cursorY = 36;
        }

        const summaryStartY = cursorY;

        // Amount in Words (Left)
        if (wordsText) {
          doc.save();
          doc
            .roundedRect(MARGIN, summaryStartY, 250, 56, 4)
            .fillAndStroke('#f8fafc', '#e2e8f0');
          doc.restore();
          doc
            .fillColor('#64748b')
            .font('NotoBold')
            .fontSize(7.5)
            .text('AMOUNT IN WORDS', MARGIN + 10, summaryStartY + 10, { width: 230 });
          doc
            .fillColor('#0f172a')
            .font('NotoMedium')
            .fontSize(8.5)
            .text(wordsText, MARGIN + 10, summaryStartY + 23, { width: 230 });
        }

        // Totals Box (Right)
        const boxX = 315;
        const boxW = PAGE_WIDTH - MARGIN - boxX;
        let sumY = summaryStartY;
        summaryRows.forEach((row) => {
          doc.fillColor('#475569').font('NotoRegular').fontSize(9).text(row.label, boxX + 8, sumY, {
            width: 110,
          });
          doc
            .fillColor('#0f172a')
            .font('NotoMedium')
            .fontSize(9)
            .text(row.value, boxX + 115, sumY, { width: boxW - 123, align: 'right' });
          sumY += 18;
        });

        sumY += 4;
        doc.save();
        doc.roundedRect(boxX, sumY, boxW, 28, 4).fill(brandColor);
        doc.restore();
        doc
          .fillColor('#ffffff')
          .font('NotoBold')
          .fontSize(10)
          .text('Grand Total', boxX + 10, sumY + 7.5, { width: 95 });
        doc
          .fillColor('#ffffff')
          .font('NotoBold')
          .fontSize(11)
          .text(formatCurrency(grandTotalNum, currency), boxX + 100, sumY + 7, {
            width: boxW - 110,
            align: 'right',
          });

        cursorY = Math.max(sumY + 38, wordsText ? summaryStartY + 66 : summaryStartY + 38);

        // Customer-Facing Notes & Terms (never internalRemarks)
        const sections = [
          { title: 'NOTES', body: quotation.notes },
          { title: 'TERMS & CONDITIONS', body: quotation.termsAndConditions },
        ].filter((s) => s.body && String(s.body).trim());

        sections.forEach((sec) => {
          doc.font('NotoRegular').fontSize(8.5);
          const bodyStr = String(sec.body).trim();
          const estH = doc.heightOfString(bodyStr, { width: CONTENT_WIDTH }) + 24;
          if (cursorY + Math.min(estH, 70) > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = 36;
          }
          doc
            .fillColor('#64748b')
            .font('NotoBold')
            .fontSize(8)
            .text(sec.title, MARGIN, cursorY);
          cursorY = doc.y + 4;
          doc
            .fillColor('#334155')
            .font('NotoRegular')
            .fontSize(8.5)
            .text(bodyStr, MARGIN, cursorY, { width: CONTENT_WIDTH });
          cursorY = doc.y + 14;
        });

        // Footers across all buffered pages
        const range = doc.bufferedPageRange();
        const footerLeft = [companyName, quotation.quotationNumber, template?.companyEmail]
          .filter(Boolean)
          .join('  •  ');

        for (let i = range.start; i < range.start + range.count; i += 1) {
          doc.switchToPage(i);
          doc.save();
          doc
            .moveTo(MARGIN, FOOTER_Y - 6)
            .lineTo(PAGE_WIDTH - MARGIN, FOOTER_Y - 6)
            .strokeColor('#e2e8f0')
            .lineWidth(0.75)
            .stroke();
          doc
            .fillColor('#64748b')
            .font('NotoRegular')
            .fontSize(8)
            .text(footerLeft, MARGIN, FOOTER_Y, {
              width: 380,
              lineBreak: false,
            });
          doc.text(`Page ${i + 1} of ${range.count}`, MARGIN + 380, FOOTER_Y, {
            width: CONTENT_WIDTH - 380,
            align: 'right',
            lineBreak: false,
          });
          doc.restore();
        }

        doc.end();
      } catch (err) {
        fail(err);
      }
    });
  },
};
