import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../../../common/middleware/validate.js';
import { quotationPortalController } from '../controllers/quotationPortalController.js';

const publicPortalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_req, res) {
    res.status(429).json({
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many requests. Please try again later.',
      },
    });
  },
});

const tokenParamSchema = z.object({
  token: z.string().trim().min(32, 'Invalid link token').max(128),
});

const acceptSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required').max(200),
  termsAcknowledged: z.literal(true, {
    errorMap: () => ({ message: 'Please acknowledge the quotation terms' }),
  }),
  remarks: z.string().trim().max(1000).optional().nullable(),
});

const rejectSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required').max(200),
  reason: z.string().trim().max(1000).optional().nullable(),
});

const negotiateSchema = z.object({
  customerName: z.string().trim().max(200).optional().nullable(),
  requestType: z.enum([
    'PRICE_REDUCTION',
    'QUANTITY_CHANGE',
    'DELIVERY_DATE',
    'PAYMENT_TERMS',
    'ITEM_CHANGE',
    'OTHER',
  ]),
  message: z.string().trim().min(5, 'Please describe the requested changes').max(2000),
});

const router = Router();
router.use(publicPortalLimiter);

router.get(
  '/:token',
  validate({ params: tokenParamSchema }),
  quotationPortalController.getPublic
);

router.get(
  '/:token/pdf',
  validate({ params: tokenParamSchema }),
  quotationPortalController.getPublicPdf
);

router.post(
  '/:token/accept',
  validate({ params: tokenParamSchema, body: acceptSchema }),
  quotationPortalController.accept
);

router.post(
  '/:token/reject',
  validate({ params: tokenParamSchema, body: rejectSchema }),
  quotationPortalController.reject
);

router.post(
  '/:token/negotiations',
  validate({ params: tokenParamSchema, body: negotiateSchema }),
  quotationPortalController.negotiate
);

export const publicQuotationRoutes = router;
