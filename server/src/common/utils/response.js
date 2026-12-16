export function sendSuccess(res, data = null, message = undefined, statusCode = 200) {
  const payload = { success: true };
  if (message) payload.message = message;
  if (data !== null && data !== undefined) payload.data = data;
  return res.status(statusCode).json(payload);
}

export function sendCreated(res, data = null, message = undefined) {
  return sendSuccess(res, data, message, 201);
}
