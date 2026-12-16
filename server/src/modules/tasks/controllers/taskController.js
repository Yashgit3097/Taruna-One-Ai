import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { taskService } from '../services/taskService.js';

export const taskController = {
  create: asyncHandler(async (req, res) => {
    const task = await taskService.createTask({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      actorRole: req.membership.role,
      payload: req.body,
    });
    return sendCreated(res, { task }, 'Task created successfully');
  }),

  list: asyncHandler(async (req, res) => {
    const result = await taskService.listTasks({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      query: req.validatedQuery || req.query,
    });
    return sendSuccess(res, result);
  }),

  getOne: asyncHandler(async (req, res) => {
    const result = await taskService.getTask({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, result);
  }),

  update: asyncHandler(async (req, res) => {
    const task = await taskService.updateTask({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, { task }, 'Task updated successfully');
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const task = await taskService.updateStatus({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      status: req.body.status,
      completionNote: req.body.completionNote,
    });
    return sendSuccess(res, { task }, 'Task status updated');
  }),

  complete: asyncHandler(async (req, res) => {
    const task = await taskService.completeTask({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      completionNote: req.body.completionNote,
    });
    return sendSuccess(res, { task }, 'Task marked as completed');
  }),

  reschedule: asyncHandler(async (req, res) => {
    const task = await taskService.rescheduleTask({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      dueAt: req.body.dueAt,
      reminderAt: req.body.reminderAt,
    });
    return sendSuccess(res, { task }, 'Task rescheduled');
  }),

  addNote: asyncHandler(async (req, res) => {
    const activity = await taskService.addNote({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      note: req.body.note,
    });
    return sendCreated(res, { activity }, 'Note added');
  }),

  remove: asyncHandler(async (req, res) => {
    await taskService.deleteTask({
      taskId: req.params.taskId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, null, 'Task deleted');
  }),
};
