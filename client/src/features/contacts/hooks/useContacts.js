import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contactService } from '../services/contactService.js';

export const contactKeys = {
  all: (workspaceId) => ['contacts', workspaceId],
  list: (workspaceId, params) => ['contacts', workspaceId, 'list', params],
  detail: (workspaceId, contactId) => ['contacts', workspaceId, 'detail', contactId],
};

export function useContacts(workspaceId, params = {}) {
  return useQuery({
    queryKey: contactKeys.list(workspaceId, params),
    queryFn: () => contactService.list(workspaceId, params),
    enabled: Boolean(workspaceId),
    placeholderData: (prev) => prev,
  });
}

export function useContactDetail(workspaceId, contactId) {
  return useQuery({
    queryKey: contactKeys.detail(workspaceId, contactId),
    queryFn: () => contactService.getOne(workspaceId, contactId),
    enabled: Boolean(workspaceId) && Boolean(contactId),
  });
}

export function useCreateContactMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => contactService.create(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.all(workspaceId) });
    },
  });
}

export function useUpdateContactMutation(workspaceId, contactId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => contactService.update(workspaceId, contactId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.all(workspaceId) });
      if (contactId) {
        queryClient.invalidateQueries({ queryKey: contactKeys.detail(workspaceId, contactId) });
      }
    },
  });
}

export function useAddContactNoteMutation(workspaceId, contactId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note) => contactService.addNote(workspaceId, contactId, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(workspaceId, contactId) });
    },
  });
}

export function useDeleteContactMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contactId) => contactService.remove(workspaceId, contactId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.all(workspaceId) });
    },
  });
}
