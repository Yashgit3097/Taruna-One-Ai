import { clearSessionCookie, setSessionCookie } from '../../../common/auth/cookies.js';
import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { toPublicUser } from '../../users/mappers/userMapper.js';
import { authService } from '../services/authService.js';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || null,
    });
    setSessionCookie(res, result.sessionToken);
    return sendCreated(res, { user: result.user }, 'Account created successfully');
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || null,
    });
    setSessionCookie(res, result.sessionToken);
    return sendSuccess(res, { user: result.user }, 'Logged in successfully');
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.auth?.sessionId);
    clearSessionCookie(res);
    return sendSuccess(res, null, 'Logged out successfully');
  }),

  me: asyncHandler(async (req, res) => {
    return sendSuccess(res, { user: toPublicUser(req.auth.user) });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body);
    return sendSuccess(res, null, result.message);
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body);
    clearSessionCookie(res);
    return sendSuccess(res, null, result.message);
  }),
};
