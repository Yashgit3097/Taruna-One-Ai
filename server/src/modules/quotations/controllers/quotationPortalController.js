import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { quotationPortalService } from '../services/quotationPortalService.js';

export const quotationPortalController = {
  getPublic: asyncHandler(async (req, res) => {
    const data = await quotationPortalService.getPublicQuotation(req.params.token, {
      recordView: true,
    });
    res.setHeader('Cache-Control', 'private, no-store, no-cache');
    return sendSuccess(res, data);
  }),

  getPublicPdf: asyncHandler(async (req, res) => {
    const mode = req.query.mode === 'inline' ? 'inline' : 'attachment';
    const { buffer, fileName } = await quotationPortalService.renderPublicPdf(req.params.token);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${mode}; filename="${fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, no-store, no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(buffer);
  }),

  accept: asyncHandler(async (req, res) => {
    const result = await quotationPortalService.acceptPublicQuotation(req.params.token, {
      ...req.body,
      metadata: {
        ip: req.ip,
        userAgent: req.get('user-agent') || null,
      },
    });
    return sendSuccess(res, result, 'Quotation accepted successfully');
  }),

  reject: asyncHandler(async (req, res) => {
    const result = await quotationPortalService.rejectPublicQuotation(req.params.token, {
      ...req.body,
      metadata: {
        ip: req.ip,
        userAgent: req.get('user-agent') || null,
      },
    });
    return sendSuccess(res, result, 'Quotation declined');
  }),

  negotiate: asyncHandler(async (req, res) => {
    const result = await quotationPortalService.submitPublicNegotiation(req.params.token, req.body);
    return sendCreated(res, result, 'Change request submitted successfully');
  }),
};
