import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { aiController } from '../controllers/aiController.js';
import {
  actionIdParamSchema,
  conversationIdParamSchema,
  createConversationSchema,
  renameConversationSchema,
  sendMessageSchema,
} from '../validators/aiValidators.js';

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler(_req, res) {
    res.status(429).json({
      success: false,
      error: {
        code: 'AI_RATE_LIMIT',
        message: 'Too many AI requests. Please wait a moment before sending another message.',
      },
    });
  },
});

const router = Router();
router.use(authenticate);

router.post(
  '/conversations',
  requireWorkspaceContext(PERMISSIONS.AI_CONVERSATIONS_CREATE),
  validate({ body: createConversationSchema }),
  aiController.createConversation
);

router.get(
  '/conversations',
  requireWorkspaceContext(PERMISSIONS.AI_CONVERSATIONS_READ),
  aiController.listConversations
);

router.get(
  '/conversations/:conversationId',
  requireWorkspaceContext(PERMISSIONS.AI_CONVERSATIONS_READ),
  validate({ params: conversationIdParamSchema }),
  aiController.getConversation
);

router.patch(
  '/conversations/:conversationId',
  requireWorkspaceContext(PERMISSIONS.AI_CONVERSATIONS_UPDATE),
  validate({ params: conversationIdParamSchema, body: renameConversationSchema }),
  aiController.renameConversation
);

router.delete(
  '/conversations/:conversationId',
  requireWorkspaceContext(PERMISSIONS.AI_CONVERSATIONS_DELETE),
  validate({ params: conversationIdParamSchema }),
  aiController.deleteConversation
);

router.post(
  '/conversations/:conversationId/messages',
  aiRateLimiter,
  requireWorkspaceContext(PERMISSIONS.AI_USE),
  validate({ params: conversationIdParamSchema, body: sendMessageSchema }),
  aiController.sendMessage
);

router.post(
  '/actions/:actionId/confirm',
  requireWorkspaceContext(PERMISSIONS.AI_ACTIONS_EXECUTE),
  validate({ params: actionIdParamSchema }),
  aiController.confirmAction
);

router.post(
  '/actions/:actionId/cancel',
  requireWorkspaceContext(PERMISSIONS.AI_ACTIONS_EXECUTE),
  validate({ params: actionIdParamSchema }),
  aiController.cancelAction
);

router.get(
  '/usage',
  requireWorkspaceContext(PERMISSIONS.AI_USAGE_READ),
  aiController.getUsage
);

export const aiRoutes = router;
