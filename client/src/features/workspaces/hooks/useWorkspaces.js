import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { workspaceService } from '../services/workspaceService.js';

export const workspaceKeys = {
  all: ['workspaces'],
  detail: (id) => ['workspaces', id],
  members: (id) => ['workspaces', id, 'members'],
  invitations: (id) => ['workspaces', id, 'invitations'],
  invitationPreview: (token) => ['invitations', 'preview', token],
};

export function useMyWorkspaces(enabled = true) {
  return useQuery({
    queryKey: workspaceKeys.all,
    queryFn: workspaceService.listMine,
    enabled,
  });
}

export function useWorkspace(workspaceId) {
  return useQuery({
    queryKey: workspaceKeys.detail(workspaceId),
    queryFn: () => workspaceService.getOne(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: workspaceService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}

export function useUpdateWorkspaceMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => workspaceService.update(workspaceId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(workspaceKeys.detail(workspaceId), updated);
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}

export function useWorkspaceMembers(workspaceId) {
  return useQuery({
    queryKey: workspaceKeys.members(workspaceId),
    queryFn: () => workspaceService.listMembers(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useUpdateMemberRoleMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }) => workspaceService.updateMemberRole(workspaceId, memberId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
    },
  });
}

export function useRemoveMemberMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId) => workspaceService.removeMember(workspaceId, memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
    },
  });
}

export function useWorkspaceInvitations(workspaceId, enabled = true) {
  return useQuery({
    queryKey: workspaceKeys.invitations(workspaceId),
    queryFn: () => workspaceService.listInvitations(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useCreateInvitationMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => workspaceService.createInvitation(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useResendInvitationMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId) => workspaceService.resendInvitation(workspaceId, invitationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useRevokeInvitationMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId) => workspaceService.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.invitations(workspaceId) });
    },
  });
}

export function useInvitationPreview(token) {
  return useQuery({
    queryKey: workspaceKeys.invitationPreview(token),
    queryFn: () => workspaceService.previewInvitation(token),
    enabled: Boolean(token),
    retry: false,
  });
}

export function useAcceptInvitationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token) => workspaceService.acceptInvitation(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    },
  });
}
