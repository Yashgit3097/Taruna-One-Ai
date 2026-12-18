import { createRequire } from 'node:module';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { amountInWords, formatCurrency } from '../../../common/utils/currency.js';
import {
  DEFAULT_LAYOUT_CONFIG,
  DEFAULT_VISIBILITY_CONFIG,
} from '../constants/builtInTemplates.js';
import { resolveImageBuffers } from '../utils/logoLoader.js';
import { renderVisualDesignPdf } from './visualPdfRenderer.js';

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
const FOOTER_Y = PAGE_HEIGHT - 54;
const SAFE_BOTTOM_Y = FOOTER_Y - 20;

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

function formatItemDiscount(item, currency) {
  const val = Number(item.discountAmount || 0);
  if (val <= 0) return '—';
  if (item.discountType === 'PERCENTAGE' && Number(item.discountValue || 0) > 0) {
    return `${Number(item.discountValue)}%`;
  }
  return formatCurrency(val, currency);
}

function drawTableHeader(doc, y, brandColor, layoutCfg, vis) {
  const style = layoutCfg.tableStyle || 'striped';
  doc.save();
  if (style === 'clean') {
    doc
      .moveTo(MARGIN, y + 22)
      .lineTo(PAGE_WIDTH - MARGIN, y + 22)
      .strokeColor(brandColor)
      .lineWidth(1.2)
      .stroke();
    doc.fillColor(brandColor);
  } else {
    doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 24, style === 'grid' ? 0 : 3).fill(brandColor);
    doc.fillColor('#ffffff');
  }

  doc.font('NotoBold').fontSize(8);
  const textY = y + 7.5;
  doc.text('#', MARGIN + 6, textY, { width: 20 });
  doc.text('ITEM & DESCRIPTION', MARGIN + 26, textY, { width: 192 });
  if (vis.showQuantityUnit) doc.text('QTY / BASIS', MARGIN + 220, textY, { width: 52, align: 'right' });
  if (vis.showUnitPrice) doc.text('RATE', MARGIN + 274, textY, { width: 70, align: 'right' });
  if (vis.showDiscount) doc.text('DISC.', MARGIN + 346, textY, { width: 50, align: 'right' });
  if (vis.showTax) doc.text('TAX', MARGIN + 398, textY, { width: 42, align: 'right' });
  doc.text('AMOUNT', MARGIN + 442, textY, { width: 67, align: 'right' });
  doc.restore();
  return y + 28;
}

function renderHeader(doc, { quotation, template, companyName, brandColor, layoutKey, layoutCfg, vis, logoBuffer: preloadedLogo = null }) {
  const headerStyle = layoutCfg.headerStyle || layoutKey || 'split';
  const logoBuffer = vis.showLogo ? preloadedLogo || decodeSafeDataImage(template?.logoUrl) : null;

  if (headerStyle === 'banner') {
    // Corporate full-width dark banner
    doc.rect(0, 0, PAGE_WIDTH, 96).fill(brandColor);
    let leftY = 20;
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, MARGIN, leftY, { fit: [100, 32] });
        leftY += 36;
      } catch {
        // fallback to text
      }
    }
    doc.fillColor('#ffffff').font('NotoBold').fontSize(16).text(companyName, MARGIN, leftY, { width: 290 });
    leftY = doc.y + 2;
    doc.fillColor('#e2e8f0').font('NotoRegular').fontSize(8);
    const contactLine = [
      vis.showCompanyAddress ? template?.companyAddress : null,
      template?.companyEmail,
      template?.companyPhone,
      template?.companyWebsite,
    ]
      .filter(Boolean)
      .join('  •  ');
    if (contactLine) {
      doc.text(contactLine, MARGIN, leftY, { width: 310 });
    }
    if (template?.gstin) {
      doc.text(`GSTIN: ${template.gstin}`, MARGIN, doc.y + 1, { width: 310 });
    }

    doc.fillColor('#ffffff').font('NotoBold').fontSize(20).text('QUOTATION', 355, 22, {
      width: 200,
      align: 'right',
    });
    if (vis.showQuotationNumber) {
      doc.font('NotoSemiBold').fontSize(10).text(quotation.quotationNumber, 355, 48, {
        width: 200,
        align: 'right',
      });
    }
    doc.font('NotoRegular').fontSize(8).fillColor('#cbd5e1');
    const metaLines = [
      vis.showIssueDate ? `Issued: ${formatDate(quotation.issueDate)}` : null,
      vis.showValidUntil ? `Valid Until: ${formatDate(quotation.validUntil)}` : null,
    ].filter(Boolean);
    doc.text(metaLines.join('   |   '), 345, 65, { width: 210, align: 'right' });
    return 112;
  }

  if (headerStyle === 'centered') {
    // Elegant centered editorial header
    doc.rect(0, 0, PAGE_WIDTH, 3).fill(brandColor);
    let y = 26;
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, (PAGE_WIDTH - 100) / 2, y, { fit: [100, 36] });
        y += 42;
      } catch {
        // fallback
      }
    }
    doc.fillColor(brandColor).font('NotoBold').fontSize(17).text(companyName, MARGIN, y, {
      width: CONTENT_WIDTH,
      align: 'center',
    });
    y = doc.y + 3;
    doc.fillColor('#64748b').font('NotoRegular').fontSize(8.5);
    const sub = [
      vis.showCompanyAddress ? template?.companyAddress : null,
      template?.companyEmail,
      template?.companyPhone,
      template?.gstin ? `GSTIN: ${template.gstin}` : null,
    ]
      .filter(Boolean)
      .join('  •  ');
    if (sub) {
      doc.text(sub, MARGIN, y, { width: CONTENT_WIDTH, align: 'center' });
      y = doc.y + 8;
    } else {
      y += 6;
    }
    doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).strokeColor(brandColor).lineWidth(1).stroke();
    y += 10;
    doc.fillColor('#0f172a').font('NotoBold').fontSize(13).text(
      vis.showQuotationNumber ? `QUOTATION  —  ${quotation.quotationNumber}` : 'QUOTATION',
      MARGIN,
      y,
      { width: 280 }
    );
    const rightMeta = [
      vis.showIssueDate ? `Issue: ${formatDate(quotation.issueDate)}` : null,
      vis.showValidUntil ? `Valid: ${formatDate(quotation.validUntil)}` : null,
      `Status: ${quotation.status}`,
    ]
      .filter(Boolean)
      .join('  •  ');
    doc.fillColor('#475569').font('NotoRegular').fontSize(8.5).text(rightMeta, MARGIN + 260, y + 3, {
      width: CONTENT_WIDTH - 260,
      align: 'right',
    });
    return doc.y + 14;
  }

  if (headerStyle === 'technical') {
    // Industrial / Manufacturing technical spec header
    doc.rect(0, 0, PAGE_WIDTH, 6).fill(brandColor);
    doc.save();
    doc.rect(MARGIN, 24, CONTENT_WIDTH, 82).strokeColor('#cbd5e1').lineWidth(0.75).stroke();
    doc.moveTo(MARGIN + 315, 24).lineTo(MARGIN + 315, 106).strokeColor('#cbd5e1').stroke();
    doc.restore();

    let ly = 32;
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, MARGIN + 10, ly, { fit: [90, 28] });
        ly += 32;
      } catch {
        // fallback
      }
    }
    doc.fillColor(brandColor).font('NotoBold').fontSize(14).text(companyName, MARGIN + 10, ly, {
      width: 295,
    });
    ly = doc.y + 2;
    doc.fillColor('#475569').font('NotoRegular').fontSize(8);
    if (vis.showCompanyAddress && template?.companyAddress) {
      doc.text(template.companyAddress, MARGIN + 10, ly, { width: 295 });
      ly = doc.y + 1;
    }
    const techContact = [template?.companyEmail, template?.companyPhone, template?.gstin ? `GSTIN: ${template.gstin}` : null]
      .filter(Boolean)
      .join(' | ');
    if (techContact) {
      doc.text(techContact, MARGIN + 10, ly, { width: 295 });
    }

    const rx = MARGIN + 325;
    const rw = CONTENT_WIDTH - 335;
    doc.fillColor('#0f172a').font('NotoBold').fontSize(15).text('COMMERCIAL QUOTATION', rx, 32, { width: rw });
    if (vis.showQuotationNumber) {
      doc.fillColor(brandColor).font('NotoSemiBold').fontSize(10).text(quotation.quotationNumber, rx, 52, { width: rw });
    }
    doc.fillColor('#475569').font('NotoRegular').fontSize(8);
    if (vis.showIssueDate) doc.text(`Issue Date: ${formatDate(quotation.issueDate)}`, rx, 68, { width: rw });
    if (vis.showValidUntil) doc.text(`Valid Until: ${formatDate(quotation.validUntil)}`, rx, 80, { width: rw });
    doc.text(`Revision: v${quotation.currentVersion || 1} (${quotation.status})`, rx, 92, { width: rw });
    return 120;
  }

  // 'split' (Classic) or 'minimal' (Modern Minimal)
  const isMinimal = headerStyle === 'minimal';
  if (!isMinimal) {
    doc.rect(0, 0, PAGE_WIDTH, 5).fill(brandColor);
  }

  let leftY = 28;
  if (logoBuffer) {
    try {
      doc.image(logoBuffer, MARGIN, leftY, { fit: [120, 40] });
      leftY += 46;
    } catch {
      // fallback
    }
  }

  doc
    .fillColor(isMinimal ? '#0f172a' : brandColor)
    .font('NotoBold')
    .fontSize(isMinimal ? 15 : 16)
    .text(companyName, MARGIN, leftY, { width: 285 });
  leftY = doc.y + 3;

  doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
  if (vis.showCompanyAddress && template?.companyAddress) {
    doc.text(template.companyAddress, MARGIN, leftY, { width: 285 });
    leftY = doc.y + 2;
  }
  const companyContact = [template?.companyEmail, template?.companyPhone, template?.companyWebsite]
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

  const rightX = 345;
  const rightW = PAGE_WIDTH - MARGIN - rightX;
  doc
    .fillColor('#0f172a')
    .font('NotoBold')
    .fontSize(isMinimal ? 18 : 20)
    .text('QUOTATION', rightX, 28, { width: rightW, align: 'right' });

  if (vis.showQuotationNumber) {
    doc
      .fillColor(brandColor)
      .font('NotoSemiBold')
      .fontSize(10.5)
      .text(quotation.quotationNumber, rightX, 54, { width: rightW, align: 'right' });
  }
  doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
  if (vis.showIssueDate) {
    doc.text(`Issue Date: ${formatDate(quotation.issueDate)}`, rightX, 72, { width: rightW, align: 'right' });
  }
  if (vis.showValidUntil) {
    doc.text(`Valid Until: ${formatDate(quotation.validUntil)}`, rightX, 85, { width: rightW, align: 'right' });
  }
  doc.text(`Status: ${quotation.status}`, rightX, 98, { width: rightW, align: 'right' });

  const cursorY = Math.max(leftY, 114) + 12;
  doc
    .moveTo(MARGIN, cursorY)
    .lineTo(PAGE_WIDTH - MARGIN, cursorY)
    .strokeColor('#e2e8f0')
    .lineWidth(isMinimal ? 0.5 : 1)
    .stroke();
  return cursorY + 14;
}

export const quotationPdfService = {
  /**
   * Generates an A4 quotation PDF in memory as a Buffer using the selected
   * template's layout, branding, and visibility configuration.
   */
  async generateBuffer({ quotation, items = [], workspace, template = null, quotationFields = [] }) {
    const hasVisualDesign = Boolean(template?.designDocument?.elements?.length);
    const urlsToLoad = [template?.logoUrl];
    if (hasVisualDesign) {
      template.designDocument.elements.forEach((el) => {
        if (el?.imageUrl) urlsToLoad.push(el.imageUrl);
      });
    }
    const imageBuffers = await resolveImageBuffers(urlsToLoad);
    const preloadedLogo = template?.logoUrl ? imageBuffers.get(template.logoUrl) || null : null;

    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };

      try {
        const layoutKey = template?.layoutKey || 'classic';
        const layoutCfg = { ...DEFAULT_LAYOUT_CONFIG, ...(template?.layoutConfig || {}) };
        const vis = { ...DEFAULT_VISIBILITY_CONFIG, ...(template?.visibilityConfig || {}) };
        const isLandscape =
          hasVisualDesign && template.designDocument.page?.orientation === 'landscape';

        const doc = new PDFDocument({
          size: 'A4',
          layout: isLandscape ? 'landscape' : 'portrait',
          margin: hasVisualDesign ? 0 : MARGIN,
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

        if (hasVisualDesign) {
          renderVisualDesignPdf(doc, {
            designDocument: template.designDocument,
            quotation,
            items,
            workspace,
            template,
            quotationFields,
            imageBuffers,
          });
          doc.end();
          return;
        }

        const brandColor = safeHexColor(template?.primaryColor);
        const currency = String(
          quotation.currency || template?.defaultCurrency || workspace?.currency || 'INR'
        ).toUpperCase();
        const companyName = template?.companyName || workspace?.name || 'Business Quotation';

        let cursorY = renderHeader(doc, {
          quotation,
          template,
          companyName,
          brandColor,
          layoutKey,
          layoutCfg,
          vis,
          logoBuffer: preloadedLogo,
        });

        // Customer (Bill To) & Subject Info Section
        const cardTopY = cursorY;
        const colLeftW = 250;
        const colRightX = MARGIN + 275;
        const colRightW = CONTENT_WIDTH - 275;

        doc.fillColor('#64748b').font('NotoBold').fontSize(7.5);
        doc.text('BILL TO', MARGIN + 12, cardTopY + 10, { width: colLeftW });
        doc.text('QUOTATION DETAILS', colRightX, cardTopY + 10, { width: colRightW });

        let billY = cardTopY + 23;
        doc
          .fillColor('#0f172a')
          .font('NotoSemiBold')
          .fontSize(10)
          .text(quotation.customerNameSnapshot || 'Valued Customer', MARGIN + 12, billY, {
            width: colLeftW - 16,
          });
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
        if (vis.showCustomerAddress && quotation.customerAddressSnapshot) {
          doc.text(quotation.customerAddressSnapshot, MARGIN + 12, billY, { width: colLeftW - 16 });
          billY = doc.y + 2;
        }

        let metaY = cardTopY + 23;
        doc
          .fillColor('#0f172a')
          .font('NotoSemiBold')
          .fontSize(10)
          .text(quotation.title || 'Commercial Quotation', colRightX, metaY, {
            width: colRightW - 12,
          });
        metaY = doc.y + 3;
        doc.fillColor('#475569').font('NotoRegular').fontSize(8.5);
        doc.text(`Currency: ${currency}`, colRightX, metaY, { width: colRightW - 12 });
        metaY = doc.y + 2;
        if (vis.showLeadReference && quotation.lead?.title) {
          doc.text(`Lead Ref: ${quotation.lead.title}`, colRightX, metaY, {
            width: colRightW - 12,
          });
          metaY = doc.y + 2;
        }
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
        if (layoutCfg.borderStyle !== 'none') {
          doc.save();
          doc
            .roundedRect(MARGIN, cardTopY, CONTENT_WIDTH, cardHeight, layoutCfg.borderStyle === 'crisp' ? 0 : 4)
            .strokeColor(layoutCfg.borderStyle === 'crisp' ? '#cbd5e1' : '#e2e8f0')
            .lineWidth(0.75)
            .stroke();
          doc.restore();
        }

        cursorY = cardTopY + cardHeight + 16;

        // Items Table
        cursorY = drawTableHeader(doc, cursorY, brandColor, layoutCfg, vis);

        items.forEach((item, idx) => {
          doc.font('NotoSemiBold').fontSize(9);
          const nameH = doc.heightOfString(item.name || '', { width: 192 });
          doc.font('NotoRegular').fontSize(8);
          const descText = [
            vis.showItemDescriptions ? item.description : null,
            item.sku ? `SKU: ${item.sku}` : null,
          ]
            .filter(Boolean)
            .join('\n');
          const descH = descText ? doc.heightOfString(descText, { width: 192 }) + 3 : 0;
          const rowHeight = Math.max(24, nameH + descH + 12);

          if (cursorY + rowHeight > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = drawTableHeader(doc, 32, brandColor, layoutCfg, vis);
          }

          if (layoutCfg.tableStyle === 'striped' && idx % 2 === 1) {
            doc.save();
            doc.rect(MARGIN, cursorY - 2, CONTENT_WIDTH, rowHeight).fill('#f8fafc');
            doc.restore();
          }

          const rowY = cursorY + 4;
          doc
            .fillColor('#64748b')
            .font('NotoRegular')
            .fontSize(8.5)
            .text(String(idx + 1), MARGIN + 6, rowY, { width: 20 });

          doc
            .fillColor('#0f172a')
            .font('NotoSemiBold')
            .fontSize(9)
            .text(item.name || 'Item', MARGIN + 26, rowY, { width: 192 });
          if (descText) {
            doc
              .fillColor('#64748b')
              .font('NotoRegular')
              .fontSize(8)
              .text(descText, MARGIN + 26, doc.y + 2, { width: 192 });
          }

          doc.fillColor('#0f172a').font('NotoRegular').fontSize(8.5);
          const model = item.pricingModel || 'PER_UNIT';
          if (vis.showQuantityUnit) {
            let qtyLabel = `${Number(item.quantity || 0)}${item.unit ? ` ${item.unit}` : ''}`;
            if (model === 'FIXED') {
              qtyLabel = 'Fixed';
            } else if (model === 'PER_MILESTONE') {
              qtyLabel = 'Milestone';
            } else if (model === 'PERCENTAGE') {
              qtyLabel = `${Number(item.unitPrice || 0)}%`;
            } else if (model === 'PER_USER') {
              qtyLabel = `${Number(item.quantity || 0)} users`;
            } else if (model === 'PER_USER_PER_YEAR') {
              qtyLabel = `${Number(item.quantity || 0)}u × ${Number(item.durationValue || 1)}y`;
            } else if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
              const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
              const period = item.billingPeriod || pMap[model];
              qtyLabel = `${Number(item.durationValue || item.quantity || 0)} ${period}`;
            }
            doc.text(qtyLabel, MARGIN + 220, rowY, { width: 52, align: 'right' });
          }
          if (vis.showUnitPrice) {
            let rateLabel = formatCurrency(item.unitPrice, currency);
            if (model === 'PERCENTAGE') {
              rateLabel = `of ${formatCurrency(item.percentageBase || 0, currency)}`;
            } else if (model === 'PER_USER_PER_YEAR') {
              rateLabel = `${formatCurrency(item.unitPrice, currency)}/u/yr`;
            } else if (model === 'PER_USER') {
              rateLabel = `${formatCurrency(item.unitPrice, currency)}/user`;
            } else if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
              const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
              rateLabel = `${formatCurrency(item.unitPrice, currency)}/${item.billingPeriod || pMap[model]}`;
            }
            doc.text(rateLabel, MARGIN + 274, rowY, {
              width: 70,
              align: 'right',
            });
          }
          if (vis.showDiscount) {
            doc.text(formatItemDiscount(item, currency), MARGIN + 346, rowY, {
              width: 50,
              align: 'right',
            });
          }
          if (vis.showTax) {
            doc.text(`${Number(item.taxRate || 0)}%`, MARGIN + 398, rowY, {
              width: 42,
              align: 'right',
            });
          }
          doc.font('NotoSemiBold').text(formatCurrency(item.lineTotal, currency), MARGIN + 442, rowY, {
            width: 67,
            align: 'right',
          });

          cursorY += rowHeight;
          doc
            .moveTo(MARGIN, cursorY - 2)
            .lineTo(PAGE_WIDTH - MARGIN, cursorY - 2)
            .strokeColor(layoutCfg.tableStyle === 'grid' ? '#cbd5e1' : '#e2e8f0')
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

        const summaryRows = [];
        if (vis.showSubtotal) {
          summaryRows.push({ label: 'Subtotal', value: formatCurrency(subtotalNum, currency) });
        }
        if (vis.showDiscount && itemDiscountSum > 0) {
          summaryRows.push({
            label: 'Item Discounts',
            value: `-${formatCurrency(itemDiscountSum, currency)}`,
          });
        }
        if (vis.showDiscount && overallDiscountNum > 0) {
          summaryRows.push({
            label: 'Quotation Discount',
            value: `-${formatCurrency(overallDiscountNum, currency)}`,
          });
        }
        if (vis.showSubtotal) {
          summaryRows.push({ label: 'Taxable Amount', value: formatCurrency(taxableNum, currency) });
        }
        if (vis.showTax) {
          summaryRows.push({ label: 'Total Tax', value: formatCurrency(taxNum, currency) });
        }

        const summaryHeight = summaryRows.length * 18 + 52;
        if (cursorY + summaryHeight > SAFE_BOTTOM_Y) {
          doc.addPage();
          doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
          cursorY = 36;
        }

        const summaryStartY = cursorY;

        if (wordsText && vis.showGrandTotal) {
          doc.save();
          doc.roundedRect(MARGIN, summaryStartY, 250, 56, 4).fillAndStroke('#f8fafc', '#e2e8f0');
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

        if (vis.showGrandTotal) {
          sumY += 4;
          if (layoutCfg.totalsLayout === 'minimal') {
            doc
              .moveTo(boxX, sumY)
              .lineTo(boxX + boxW, sumY)
              .strokeColor(brandColor)
              .lineWidth(1.2)
              .stroke();
            doc
              .fillColor('#0f172a')
              .font('NotoBold')
              .fontSize(10.5)
              .text('Grand Total', boxX + 8, sumY + 7, { width: 95 });
            doc.text(formatCurrency(grandTotalNum, currency), boxX + 100, sumY + 7, {
              width: boxW - 108,
              align: 'right',
            });
          } else {
            doc.save();
            doc.roundedRect(boxX, sumY, boxW, 28, layoutCfg.totalsLayout === 'inline' ? 0 : 4).fill(brandColor);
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
          }
          sumY += 36;
        }

        cursorY = Math.max(sumY + 6, wordsText ? summaryStartY + 68 : summaryStartY + 38);

        // Configured Custom Quotation Fields (Commercial Details)
        const customFieldRows = (quotationFields || [])
          .filter((f) => f.isActive !== false && f.visibleInDetails !== false)
          .map((f) => {
            const raw = quotation.customFields?.[f.fieldKey];
            if (raw === undefined || raw === null || raw === '') return null;
            const formatted = Array.isArray(raw)
              ? raw.join(', ')
              : typeof raw === 'boolean'
                ? raw
                  ? 'Yes'
                  : 'No'
                : f.fieldType === 'CURRENCY'
                  ? formatCurrency(raw, currency)
                  : String(raw);
            return { label: f.label, value: formatted };
          })
          .filter(Boolean);

        if (customFieldRows.length > 0) {
          if (cursorY + 50 > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = 36;
          }
          doc
            .fillColor('#64748b')
            .font('NotoBold')
            .fontSize(8)
            .text('ADDITIONAL COMMERCIAL DETAILS', MARGIN, cursorY);
          cursorY = doc.y + 6;
          customFieldRows.forEach((cf) => {
            if (cursorY + 18 > SAFE_BOTTOM_Y) {
              doc.addPage();
              doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
              cursorY = 36;
            }
            doc
              .fillColor('#475569')
              .font('NotoMedium')
              .fontSize(8.5)
              .text(`${cf.label}:`, MARGIN, cursorY, { width: 170 });
            doc
              .fillColor('#0f172a')
              .font('NotoRegular')
              .fontSize(8.5)
              .text(cf.value, MARGIN + 175, cursorY, { width: CONTENT_WIDTH - 175 });
            cursorY = Math.max(doc.y + 4, cursorY + 15);
          });
          cursorY += 8;
        }

        // Customer-Facing Notes & Terms (never internalRemarks)
        const sections = [
          vis.showNotes ? { title: 'NOTES', body: quotation.notes } : null,
          vis.showTerms ? { title: 'TERMS & CONDITIONS', body: quotation.termsAndConditions } : null,
        ].filter((s) => s && s.body && String(s.body).trim());

        sections.forEach((sec) => {
          doc.font('NotoRegular').fontSize(8.5);
          const bodyStr = String(sec.body).trim();
          const estH = doc.heightOfString(bodyStr, { width: CONTENT_WIDTH }) + 24;
          if (cursorY + Math.min(estH, 70) > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = 36;
          }
          doc.fillColor('#64748b').font('NotoBold').fontSize(8).text(sec.title, MARGIN, cursorY);
          cursorY = doc.y + 4;
          doc
            .fillColor('#334155')
            .font('NotoRegular')
            .fontSize(8.5)
            .text(bodyStr, MARGIN, cursorY, { width: CONTENT_WIDTH });
          cursorY = doc.y + 14;
        });

        // Optional Authorized Signatory Block
        if (vis.showSignatureArea) {
          if (cursorY + 64 > SAFE_BOTTOM_Y) {
            doc.addPage();
            doc.rect(0, 0, PAGE_WIDTH, 4).fill(brandColor);
            cursorY = 36;
          }
          const sigX = PAGE_WIDTH - MARGIN - 180;
          doc
            .fillColor('#64748b')
            .font('NotoRegular')
            .fontSize(8)
            .text(`For ${companyName}`, sigX, cursorY, { width: 180, align: 'right' });
          doc
            .moveTo(sigX, cursorY + 34)
            .lineTo(PAGE_WIDTH - MARGIN, cursorY + 34)
            .strokeColor('#cbd5e1')
            .lineWidth(0.75)
            .stroke();
          doc
            .fillColor('#0f172a')
            .font('NotoSemiBold')
            .fontSize(8.5)
            .text(vis.signatoryName || vis.signatoryTitle || 'Authorized Signatory', sigX, cursorY + 38, {
              width: 180,
              align: 'right',
            });
        }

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
          doc.fillColor('#64748b').font('NotoRegular').fontSize(8).text(footerLeft, MARGIN, FOOTER_Y, {
            width: 380,
            lineBreak: false,
          });
          if (layoutCfg.showPageNumbers !== false) {
            doc.text(`Page ${i + 1} of ${range.count}`, MARGIN + 380, FOOTER_Y, {
              width: CONTENT_WIDTH - 380,
              align: 'right',
              lineBreak: false,
            });
          }
          doc.restore();
        }

        doc.end();
      } catch (err) {
        fail(err);
      }
    });
  },
};
