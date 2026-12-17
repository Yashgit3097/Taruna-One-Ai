import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { quotationController } from '../controllers/quotationController.js';
import { quotationDocumentController } from '../controllers/quotationDocumentController.js';
import {
  createQuotationSchema,
  listQuotationsQuerySchema,
  quotationIdParamSchema,
  updateQuotationSchema,
} from '../validators/quotationValidators.js';

const pdfQuerySchema = z.object({
  templateId: z.string().uuid('Invalid template ID').optional(),
  mode: z.enum(['inline', 'attachment']).optional(),
});

const sendQuotationSchema = z.object({
  recipientEmail: z.string().trim().email('Valid recipient email is required').optional(),
  subject: z.string().trim().min(2).max(200).optional(),
  message: z.string().trim().max(3000).optional(),
  templateId: z.string().uuid().optional().nullable(),
  attachPdf: z.boolean().optional(),
  expiresInDays: z.coerce.number().int().min(1).max(90).optional(),
  allowResend: z.boolean().optional(),
});

const reviseQuotationSchema = z.object({
  changeSummary: z.string().trim().max(500).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  issueDate: z.string().optional(),
  validUntil: z.string().optional(),
  currency: z.string().trim().length(3).optional(),
  discountType: z.enum(['NONE', 'PERCENTAGE', 'FIXED']).optional(),
  discountValue: z.coerce.number().min(0).optional(),
  notes: z.string().max(4000).optional().nullable(),
  termsAndConditions: z.string().max(6000).optional().nullable(),
  internalRemarks: z.string().max(4000).optional().nullable(),
  customFields: z.record(z.string(), z.any()).optional(),
  items: z.array(z.any()).min(1).optional(),
});

const cancelQuotationSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

const createPublicLinkSchema = z.object({
  expiresInDays: z.coerce.number().int().min(1).max(90).optional(),
  revokePrevious: z.boolean().optional(),
});

const linkParamsSchema = z.object({
  quotationId: z.string().uuid('Invalid quotation ID'),
  linkId: z.string().uuid('Invalid link ID'),
});

const negotiationParamsSchema = z.object({
  quotationId: z.string().uuid('Invalid quotation ID'),
  negotiationId: z.string().uuid('Invalid negotiation ID'),
});

const respondNegotiationSchema = z.object({
  status: z.enum(['IN_REVIEW', 'ACCEPTED', 'DECLINED', 'RESOLVED']),
  resolutionNote: z.string().trim().max(1000).optional().nullable(),
});

const changeTemplateSchema = z.object({
  templateId: z.string().uuid('Invalid template ID'),
});

const router = Router();
router.use(authenticate);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_CREATE),
  validate({ body: createQuotationSchema }),
  quotationController.create
);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_READ),
  validate({ query: listQuotationsQuerySchema }),
  quotationController.list
);

router.get(
  '/:quotationId',
  validate({ params: quotationIdParamSchema }),
  quotationController.getOne
);

router.patch(
  '/:quotationId',
  validate({ params: quotationIdParamSchema, body: updateQuotationSchema }),
  quotationController.update
);

router.delete(
  '/:quotationId',
  validate({ params: quotationIdParamSchema }),
  quotationController.remove
);

router.get(
  '/:quotationId/activities',
  validate({ params: quotationIdParamSchema }),
  quotationController.listActivities
);

router.get(
  '/:quotationId/versions',
  validate({ params: quotationIdParamSchema }),
  quotationController.listVersions
);

router.post(
  '/process-expired',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_UPDATE),
  quotationController.processExpired
);

router.post(
  '/:quotationId/send',
  validate({ params: quotationIdParamSchema, body: sendQuotationSchema }),
  quotationController.send
);

router.post(
  '/:quotationId/revise',
  validate({ params: quotationIdParamSchema, body: reviseQuotationSchema }),
  quotationController.revise
);

router.post(
  '/:quotationId/cancel',
  validate({ params: quotationIdParamSchema, body: cancelQuotationSchema }),
  quotationController.cancel
);

router.get(
  '/:quotationId/lifecycle',
  validate({ params: quotationIdParamSchema }),
  quotationController.getLifecycle
);

router.get(
  '/:quotationId/public-links',
  validate({ params: quotationIdParamSchema }),
  quotationController.listPublicLinks
);

router.post(
  '/:quotationId/public-links',
  validate({ params: quotationIdParamSchema, body: createPublicLinkSchema }),
  quotationController.createPublicLink
);

router.delete(
  '/:quotationId/public-links/:linkId',
  validate({ params: linkParamsSchema }),
  quotationController.revokePublicLink
);

router.patch(
  '/:quotationId/negotiations/:negotiationId',
  validate({ params: negotiationParamsSchema, body: respondNegotiationSchema }),
  quotationController.respondToNegotiation
);

router.patch(
  '/:quotationId/template',
  validate({ params: quotationIdParamSchema, body: changeTemplateSchema }),
  quotationController.changeTemplate
);

router.get(
  '/:quotationId/pdf',
  validate({ params: quotationIdParamSchema, query: pdfQuerySchema }),
  quotationDocumentController.renderPdf
);

router.get(
  '/:quotationId/documents',
  validate({ params: quotationIdParamSchema }),
  quotationDocumentController.listDocuments
);

export const quotationRoutes = router;
