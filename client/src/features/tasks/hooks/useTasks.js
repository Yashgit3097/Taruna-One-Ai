import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contactKeys } from '../../contacts/hooks/useContacts.js';
import { leadKeys } from '../../leads/hooks/useLeads.js';
import { notificationKeys } from '../../notifications/hooks/useNotifications.js';
import { taskService } from '../services/taskService.js';

export const taskKeys = {
  all: (workspaceId) => ['tasks', workspaceId],
  list: (workspaceId, params) => ['tasks', workspaceId, 'list', params],
  detail: (workspaceId, taskId) => ['tasks', workspaceId, 'detail', taskId],
};

function invalidateTaskAndCrm(queryClient, workspaceId, taskId) {
  queryClient.invalidateQueries({ queryKey: taskKeys.all(workspaceId) });
  queryClient.invalidateQueries({ queryKey: contactKeys.all(workspaceId) });
  queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
  queryClient.invalidateQueries({ queryKey: notificationKeys.all(workspaceId) });
  if (taskId) {
    queryClient.invalidateQueries({ queryKey: taskKeys.detail(workspaceId, taskId) });
  }
}

export function useTasks(workspaceId, params = {}) {
  return useQuery({
    queryKey: taskKeys.list(workspaceId, params),
    queryFn: () => taskService.list(workspaceId, params),
    enabled: Boolean(workspaceId),
    placeholderData: (prev) => prev,
  });
}

export function useTaskDetail(workspaceId, taskId) {
  return useQuery({
    queryKey: taskKeys.detail(workspaceId, taskId),
    queryFn: () => taskService.getOne(workspaceId, taskId),
    enabled: Boolean(workspaceId) && Boolean(taskId),
  });
}

export function useCreateTaskMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => taskService.create(workspaceId, payload),
    onSuccess: () => invalidateTaskAndCrm(queryClient, workspaceId),
  });
}

export function useUpdateTaskMutation(workspaceId, taskId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => taskService.update(workspaceId, taskId, payload),
    onSuccess: () => invalidateTaskAndCrm(queryClient, workspaceId, taskId),
  });
}

export function useUpdateTaskStatusMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, status, completionNote }) =>
      taskService.updateStatus(workspaceId, taskId, status, completionNote),
    onSuccess: (_task, vars) => invalidateTaskAndCrm(queryClient, workspaceId, vars.taskId),
  });
}

export function useCompleteTaskMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, completionNote }) =>
      taskService.complete(workspaceId, taskId, completionNote),
    onSuccess: (_task, vars) => invalidateTaskAndCrm(queryClient, workspaceId, vars.taskId),
  });
}

export function useRescheduleTaskMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, dueAt, reminderAt }) =>
      taskService.reschedule(workspaceId, taskId, { dueAt, reminderAt }),
    onSuccess: (_task, vars) => invalidateTaskAndCrm(queryClient, workspaceId, vars.taskId),
  });
}

export function useAddTaskNoteMutation(workspaceId, taskId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note) => taskService.addNote(workspaceId, taskId, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(workspaceId, taskId) });
    },
  });
}

export function useDeleteTaskMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId) => taskService.remove(workspaceId, taskId),
    onSuccess: () => invalidateTaskAndCrm(queryClient, workspaceId),
  });
}
