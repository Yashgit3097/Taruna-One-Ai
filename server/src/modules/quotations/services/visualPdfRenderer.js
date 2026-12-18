import { amountInWords, formatCurrency } from '../../../common/utils/currency.js';
import { DEFAULT_TABLE_COLUMNS } from '../constants/visualTemplateSchema.js';

function decodeSafeDataImage(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
}

function formatDateByPattern(val, pattern = 'DD MMM YYYY') {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  if (pattern === 'YYYY-MM-DD') {
    return d.toISOString().slice(0, 10);
  }
  if (pattern === 'DD/MM/YYYY') {
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${dd}/${mm}/${d.getUTCFullYear()}`;
  }
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function applyTextTransform(str, transform) {
  const s = String(str ?? '');
  if (transform === 'uppercase') return s.toUpperCase();
  if (transform === 'capitalize') {
    return s.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return s;
}

function resolveFontName(fontFamily = 'NotoRegular', fontWeight = 'normal') {
  if (fontFamily === 'Helvetica') return fontWeight === 'bold' ? 'Helvetica-Bold' : 'Helvetica';
  if (fontFamily === 'Times-Roman') return fontWeight === 'bold' ? 'Times-Bold' : 'Times-Roman';
  if (fontFamily === 'Courier') return fontWeight === 'bold' ? 'Courier-Bold' : 'Courier';
  return fontWeight === 'bold' ? 'NotoBold' : 'NotoRegular';
}

function formatPricingBasisPdf(item) {
  const model = item.pricingModel || 'PER_UNIT';
  if (model === 'FIXED') return 'Fixed';
  if (model === 'PER_MILESTONE') return 'Milestone';
  if (model === 'PERCENTAGE') return `${Number(item.unitPrice || 0)}%`;
  if (model === 'PER_USER') return `${Number(item.quantity || 0)} users`;
  if (model === 'PER_USER_PER_YEAR') {
    return `${Number(item.quantity || 0)}u × ${Number(item.durationValue || 1)}y`;
  }
  if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
    const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
    return `${Number(item.durationValue || item.quantity || 0)} ${item.billingPeriod || pMap[model]}`;
  }
  return `${Number(item.quantity || 0)}${item.unit ? ` ${item.unit}` : ''}`;
}

function formatPricingRatePdf(item, currency) {
  const model = item.pricingModel || 'PER_UNIT';
  if (model === 'PERCENTAGE') return `of ${formatCurrency(item.percentageBase || 0, currency)}`;
  if (model === 'PER_USER_PER_YEAR') return `${formatCurrency(item.unitPrice, currency)}/u/yr`;
  if (model === 'PER_USER') return `${formatCurrency(item.unitPrice, currency)}/user`;
  if (['PER_HOUR', 'PER_DAY', 'PER_MONTH', 'PER_YEAR'].includes(model)) {
    const pMap = { PER_HOUR: 'hr', PER_DAY: 'day', PER_MONTH: 'mo', PER_YEAR: 'yr' };
    return `${formatCurrency(item.unitPrice, currency)}/${item.billingPeriod || pMap[model]}`;
  }
  return formatCurrency(item.unitPrice, currency);
}

function resolveElementText(el, { quotation, items, workspace, template, quotationFields }) {
  const currency = (quotation.currency || workspace?.currency || 'INR').toUpperCase();
  const companyName = template?.companyName || workspace?.name || 'TARUNA ONE AI';
  const b = el.binding || {};
  const source = b.source;

  let val = el.content || '';
  if (source === 'workspace.companyName') val = companyName;
  else if (source === 'workspace.address') val = template?.companyAddress || '';
  else if (source === 'workspace.phone') val = template?.companyPhone || '';
  else if (source === 'workspace.email') val = template?.companyEmail || '';
  else if (source === 'workspace.website') val = template?.companyWebsite || '';
  else if (source === 'workspace.gstin') val = template?.gstin || '';
  else if (source === 'workspace.contactSummary') {
    val = [
      template?.companyAddress,
      [template?.companyEmail, template?.companyPhone].filter(Boolean).join(' • '),
      template?.gstin ? `GSTIN: ${template.gstin}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  } else if (source === 'quotation.title') val = quotation.title || '';
  else if (source === 'quotation.quotationNumber') val = quotation.quotationNumber || '';
  else if (source === 'quotation.issueDate') val = formatDateByPattern(quotation.issueDate, b.dateFormat);
  else if (source === 'quotation.validUntil') val = formatDateByPattern(quotation.validUntil, b.dateFormat);
  else if (source === 'quotation.currency') val = currency;
  else if (source === 'quotation.referenceNumber') {
    val = quotation.lead?.title ? `Ref: ${quotation.lead.title}` : quotation.quotationNumber || '';
  } else if (source === 'quotation.subtotal') val = formatCurrency(quotation.subtotal || 0, currency);
  else if (source === 'quotation.itemDiscount') {
    const itemDisc = (items || []).reduce((acc, it) => acc + Number(it.discountAmount || 0), 0);
    val = formatCurrency(itemDisc, currency);
  } else if (source === 'quotation.overallDiscount') {
    val = formatCurrency(quotation.discountAmount || 0, currency);
  } else if (source === 'quotation.taxAmount') val = formatCurrency(quotation.taxAmount || 0, currency);
  else if (source === 'quotation.grandTotal') val = formatCurrency(quotation.grandTotal || 0, currency);
  else if (source === 'quotation.amountInWords') {
    val = amountInWords(Number(quotation.grandTotal || 0), currency);
  } else if (source === 'quotation.notes') val = quotation.notes || '';
  else if (source === 'quotation.termsAndConditions') val = quotation.termsAndConditions || '';
  else if (source === 'customer.name') val = quotation.customerNameSnapshot || '';
  else if (source === 'customer.email') val = quotation.customerEmailSnapshot || '';
  else if (source === 'customer.phone') val = quotation.customerPhoneSnapshot || '';
  else if (source === 'customer.address') val = quotation.customerAddressSnapshot || '';
  else if (source === 'customer.fullBlock') {
    val = [
      quotation.customerNameSnapshot,
      quotation.customerEmailSnapshot,
      quotation.customerPhoneSnapshot,
      quotation.customerAddressSnapshot,
    ]
      .filter(Boolean)
      .join('\n');
  } else if (source === 'quotation.customField' && b.customFieldKey) {
    const fieldDef = (quotationFields || []).find((f) => f.fieldKey === b.customFieldKey);
    const raw = quotation.customFields?.[b.customFieldKey];
    if (raw === undefined || raw === null || raw === '') {
      val = '—';
    } else if (Array.isArray(raw)) {
      val = raw.join(', ');
    } else if (typeof raw === 'boolean') {
      val = raw ? 'Yes' : 'No';
    } else if (fieldDef?.fieldType === 'CURRENCY') {
      val = formatCurrency(raw, currency);
    } else {
      val = String(raw);
    }
  }

  const transformed = applyTextTransform(val, b.textTransform);
  const labelPrefix = el.label ? `${el.label} ` : '';
  return `${labelPrefix}${b.prefix || ''}${transformed}${b.suffix || ''}`.trim();
}

function drawBoxStyle(doc, x, y, w, h, style = {}) {
  const bg = style.backgroundColor && style.backgroundColor !== 'transparent' ? style.backgroundColor : null;
  const bw = Number(style.borderWidth || 0);
  const bc = style.borderColor && style.borderColor !== 'transparent' ? style.borderColor : null;
  const radius = Number(style.borderRadius || 0);

  if (!bg && !(bw > 0 && bc)) return;
  doc.save();
  if (style.opacity && style.opacity < 1) {
    doc.opacity(style.opacity);
  }
  if (bg && bw > 0 && bc) {
    doc.roundedRect(x, y, w, h, radius).fillAndStroke(bg, bc);
  } else if (bg) {
    doc.roundedRect(x, y, w, h, radius).fill(bg);
  } else if (bw > 0 && bc) {
    doc.roundedRect(x, y, w, h, radius).lineWidth(bw).strokeColor(bc).stroke();
  }
  doc.restore();
}

function drawSingleElement(doc, el, ctx, overrideY = null) {
  if (el.visible === false) return overrideY ?? el.position.y;
  const x = el.position.x;
  const y = overrideY ?? el.position.y;
  const w = el.size.width;
  const h = el.size.height;
  const style = el.style || {};
  const pad = Number(style.padding || 0);
  const brandColor = ctx.template?.primaryColor || '#0f172a';

  if (el.type === 'spacer') {
    return y + h;
  }

  if (el.type === 'divider') {
    doc.save();
    doc
      .moveTo(x, y + h / 2)
      .lineTo(x + w, y + h / 2)
      .strokeColor(style.color || brandColor)
      .lineWidth(Number(style.borderWidth || 1))
      .stroke();
    doc.restore();
    return y + h;
  }

  if (el.type === 'shape-rect') {
    drawBoxStyle(doc, x, y, w, h, {
      backgroundColor: style.backgroundColor || '#f8fafc',
      borderColor: style.borderColor || '#cbd5e1',
      borderWidth: style.borderWidth ?? 1,
      borderRadius: style.borderRadius ?? 4,
      opacity: style.opacity,
    });
    return y + h;
  }

  if (el.type === 'company-logo' || el.type === 'image') {
    const imgUrl = el.imageUrl || (el.type === 'company-logo' ? ctx.template?.logoUrl : null);
    const buf = (imgUrl && ctx.imageBuffers?.get(imgUrl)) || decodeSafeDataImage(imgUrl);
    drawBoxStyle(doc, x, y, w, h, style);
    if (buf) {
      try {
        doc.image(buf, x + pad, y + pad, {
          fit: [Math.max(8, w - pad * 2), Math.max(8, h - pad * 2)],
          align: style.align || 'left',
          valign: 'center',
        });
      } catch {
        // Ignore invalid image buffer
      }
    }
    return y + h;
  }

  if (el.type === 'signature-area') {
    drawBoxStyle(doc, x, y, w, h, style);
    const fontName = resolveFontName(style.fontFamily, style.fontWeight);
    doc.save();
    doc
      .moveTo(x + pad, y + Math.max(24, h - 18))
      .lineTo(x + w - pad, y + Math.max(24, h - 18))
      .strokeColor(style.borderColor || '#cbd5e1')
      .lineWidth(0.75)
      .stroke();
    doc
      .font(fontName)
      .fontSize(Number(style.fontSize || 8.5))
      .fillColor(style.color || '#0f172a')
      .text(el.content || el.label || 'Authorized Signatory', x + pad, y + Math.max(28, h - 14), {
        width: Math.max(10, w - pad * 2),
        align: style.align || 'right',
      });
    doc.restore();
    return y + h;
  }

  const text = resolveElementText(el, ctx);
  if (!text && el.flowMode === 'flow') {
    return y;
  }

  const fontName = resolveFontName(style.fontFamily, style.fontWeight);
  const fontSize = Number(style.fontSize || 9.5);
  const innerW = Math.max(10, w - pad * 2);

  doc.font(fontName).fontSize(fontSize);
  const textHeight = text ? doc.heightOfString(text, { width: innerW }) : 0;
  const boxHeight = el.flowMode === 'flow' ? Math.max(h, textHeight + pad * 2) : h;

  drawBoxStyle(doc, x, y, w, boxHeight, style);

  if (text) {
    doc.save();
    doc
      .font(fontName)
      .fontSize(fontSize)
      .fillColor(style.color || '#0f172a')
      .text(text, x + pad, y + pad, {
        width: innerW,
        align: style.align || 'left',
      });
    doc.restore();
  }

  return y + boxHeight;
}

function renderVisualItemsTable(doc, el, ctx, startY, pageDims) {
  const { items = [], quotation, template } = ctx;
  const currency = (quotation.currency || 'INR').toUpperCase();
  const brandColor = template?.primaryColor || '#0f172a';
  const cfg = el.tableConfig || {};
  const cols = (cfg.columns && cfg.columns.length > 0 ? cfg.columns : DEFAULT_TABLE_COLUMNS).filter(
    (c) => c.visible !== false
  );
  if (cols.length === 0) return startY;

  const tableX = el.position.x;
  const tableW = el.size.width;
  const marginBottom = pageDims.marginBottom;
  const safeBottom = pageDims.height - marginBottom - 20;

  const weightMap = {
    index: 0.45,
    name: 3.1,
    pricingBasis: 1.15,
    rate: 1.3,
    discount: 0.95,
    tax: 0.85,
    total: 1.4,
  };
  const totalWeight = cols.reduce((acc, c) => acc + (weightMap[c.key] || 1), 0);
  const colWidths = cols.map((c) => ((weightMap[c.key] || 1) / totalWeight) * tableW);

  const drawHeader = (yPos) => {
    const hStyle = cfg.headerStyle || 'solid';
    doc.save();
    if (hStyle === 'solid') {
      doc.rect(tableX, yPos, tableW, 22).fill(brandColor);
      doc.fillColor('#ffffff');
    } else if (hStyle === 'outline') {
      doc.rect(tableX, yPos, tableW, 22).lineWidth(1).strokeColor(brandColor).stroke();
      doc.fillColor(brandColor);
    } else {
      doc
        .moveTo(tableX, yPos + 21)
        .lineTo(tableX + tableW, yPos + 21)
        .lineWidth(1)
        .strokeColor(brandColor)
        .stroke();
      doc.fillColor('#0f172a');
    }

    doc.font('NotoBold').fontSize(7.5);
    let cx = tableX;
    cols.forEach((col, i) => {
      const align = col.key === 'index' || col.key === 'name' ? 'left' : 'right';
      doc.text(col.label, cx + 4, yPos + 7, { width: Math.max(8, colWidths[i] - 8), align });
      cx += colWidths[i];
    });
    doc.restore();
    return yPos + 24;
  };

  let curY = drawHeader(startY);

  items.forEach((item, idx) => {
    const showDesc = cfg.showDescriptions !== false && item.description;
    const nameIdx = cols.findIndex((c) => c.key === 'name');
    const nameW = nameIdx >= 0 ? Math.max(40, colWidths[nameIdx] - 8) : 160;
    doc.font('NotoBold').fontSize(8.5);
    const nameH = doc.heightOfString(item.name || 'Item', { width: nameW });
    doc.font('NotoRegular').fontSize(7.5);
    const descH = showDesc ? doc.heightOfString(String(item.description), { width: nameW }) + 2 : 0;
    const rowH = Math.max(22, nameH + descH + 10);

    if (curY + rowH > safeBottom) {
      doc.addPage();
      ctx.renderContinuationFixedElements();
      curY = pageDims.marginTop;
      if (cfg.repeatHeader !== false) {
        curY = drawHeader(curY);
      }
    }

    if (cfg.stripedRows !== false && idx % 2 === 1) {
      doc.save();
      doc.rect(tableX, curY, tableW, rowH).fill('#f8fafc');
      doc.restore();
    }

    let cx = tableX;
    cols.forEach((col, i) => {
      const cw = Math.max(8, colWidths[i] - 8);
      if (col.key === 'index') {
        doc.font('NotoRegular').fontSize(8).fillColor('#64748b').text(String(idx + 1), cx + 4, curY + 6, { width: cw });
      } else if (col.key === 'name') {
        doc.font('NotoBold').fontSize(8.5).fillColor('#0f172a').text(item.name || 'Item', cx + 4, curY + 6, { width: cw });
        if (showDesc) {
          doc.font('NotoRegular').fontSize(7.5).fillColor('#64748b').text(String(item.description), cx + 4, doc.y + 1, { width: cw });
        }
      } else if (col.key === 'pricingBasis') {
        doc.font('NotoRegular').fontSize(8).fillColor('#0f172a').text(formatPricingBasisPdf(item), cx + 4, curY + 6, { width: cw, align: 'right' });
      } else if (col.key === 'rate') {
        doc.font('NotoRegular').fontSize(8).fillColor('#0f172a').text(formatPricingRatePdf(item, currency), cx + 4, curY + 6, { width: cw, align: 'right' });
      } else if (col.key === 'discount') {
        const discStr = Number(item.discountAmount) > 0 ? `-${formatCurrency(item.discountAmount, currency)}` : '—';
        doc.font('NotoRegular').fontSize(8).fillColor('#475569').text(discStr, cx + 4, curY + 6, { width: cw, align: 'right' });
      } else if (col.key === 'tax') {
        doc.font('NotoRegular').fontSize(8).fillColor('#475569').text(`${Number(item.taxRate || 0)}%`, cx + 4, curY + 6, { width: cw, align: 'right' });
      } else if (col.key === 'total') {
        doc.font('NotoBold').fontSize(8.5).fillColor('#0f172a').text(formatCurrency(item.lineTotal, currency), cx + 4, curY + 6, { width: cw, align: 'right' });
      }
      cx += colWidths[i];
    });

    curY += rowH;
    doc
      .moveTo(tableX, curY)
      .lineTo(tableX + tableW, curY)
      .strokeColor('#e2e8f0')
      .lineWidth(0.5)
      .stroke();
  });

  return curY + 10;
}

export function renderVisualDesignPdf(
  doc,
  { designDocument, quotation, items, workspace, template, quotationFields, imageBuffers = null }
) {
  const pageCfg = designDocument.page || {};
  const isLandscape = pageCfg.orientation === 'landscape';
  const pageDims = {
    width: isLandscape ? 841.89 : 595.28,
    height: isLandscape ? 595.28 : 841.89,
    marginTop: Number(pageCfg.margin?.top ?? 36),
    marginBottom: Number(pageCfg.margin?.bottom ?? 40),
  };

  if (pageCfg.backgroundColor && pageCfg.backgroundColor !== '#ffffff') {
    doc.rect(0, 0, pageDims.width, pageDims.height).fill(pageCfg.backgroundColor);
  }

  const elements = (designDocument.elements || []).filter((el) => el.visible !== false);
  const fixedElements = elements
    .filter((el) => el.flowMode !== 'flow' && el.type !== 'page-number')
    .sort((a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1) || a.position.y - b.position.y);

  const flowElements = elements
    .filter((el) => el.flowMode === 'flow')
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);

  const pageNumberElements = elements.filter((el) => el.type === 'page-number');

  const ctx = {
    quotation,
    items,
    workspace,
    template,
    quotationFields,
    imageBuffers,
    renderContinuationFixedElements: () => {
      if (pageCfg.backgroundColor && pageCfg.backgroundColor !== '#ffffff') {
        doc.rect(0, 0, pageDims.width, pageDims.height).fill(pageCfg.backgroundColor);
      }
      fixedElements
        .filter((el) => el.repeatOnEveryPage)
        .forEach((el) => drawSingleElement(doc, el, ctx));
    },
  };

  // Render page 1 fixed elements
  fixedElements.forEach((el) => drawSingleElement(doc, el, ctx));

  // Render flow elements with automatic vertical flow & pagination
  let flowCursorY = 0;
  flowElements.forEach((el) => {
    let targetY = Math.max(el.position.y, flowCursorY);
    const safeBottom = pageDims.height - pageDims.marginBottom;

    if (el.type === 'line-items-table') {
      if (targetY + 60 > safeBottom) {
        doc.addPage();
        ctx.renderContinuationFixedElements();
        targetY = pageDims.marginTop;
      }
      flowCursorY = renderVisualItemsTable(doc, el, ctx, targetY, pageDims);
      return;
    }

    if (targetY + Math.min(el.size.height, 48) > safeBottom) {
      doc.addPage();
      ctx.renderContinuationFixedElements();
      targetY = pageDims.marginTop;
    }
    const bottomY = drawSingleElement(doc, el, ctx, targetY);
    flowCursorY = Math.max(flowCursorY, bottomY + 8);
  });

  // Stamp Page X of Y on all pages
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    if (pageNumberElements.length > 0) {
      pageNumberElements.forEach((el) => {
        const style = el.style || {};
        const fontName = resolveFontName(style.fontFamily, style.fontWeight);
        doc.save();
        doc
          .font(fontName)
          .fontSize(Number(style.fontSize || 8))
          .fillColor(style.color || '#64748b')
          .text(
            `${el.label ? `${el.label} ` : ''}Page ${i + 1} of ${range.count}`,
            el.position.x,
            el.position.y,
            { width: el.size.width, align: style.align || 'right' }
          );
        doc.restore();
      });
    } else if (pageCfg.showContinuationFooter !== false) {
      doc.save();
      doc
        .font('NotoRegular')
        .fontSize(8)
        .fillColor('#64748b')
        .text(`Page ${i + 1} of ${range.count}`, pageDims.width - 140, pageDims.height - 26, {
          width: 104,
          align: 'right',
        });
      doc.restore();
    }
  }
}
