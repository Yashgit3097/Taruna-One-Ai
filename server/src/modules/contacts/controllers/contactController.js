import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { contactService } from '../services/contactService.js';

export const contactController = {
  create: asyncHandler(async (req, res) => {
    const contact = await contactService.createContact({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendCreated(res, { contact }, 'Contact created successfully');
  }),

  list: asyncHandler(async (req, res) => {
    const result = await contactService.listContacts({
      workspaceId: req.workspace.id,
      query: req.validatedQuery || req.query,
    });
    return sendSuccess(res, result);
  }),

  getOne: asyncHandler(async (req, res) => {
    const result = await contactService.getContact({
      contactId: req.params.contactId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, result);
  }),

  update: asyncHandler(async (req, res) => {
    const contact = await contactService.updateContact({
      contactId: req.params.contactId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, { contact }, 'Contact updated successfully');
  }),

  addNote: asyncHandler(async (req, res) => {
    const activity = await contactService.addNote({
      contactId: req.params.contactId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      note: req.body.note,
    });
    return sendCreated(res, { activity }, 'Note added');
  }),

  remove: asyncHandler(async (req, res) => {
    await contactService.deleteContact({
      contactId: req.params.contactId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, null, 'Contact deleted');
  }),
};
