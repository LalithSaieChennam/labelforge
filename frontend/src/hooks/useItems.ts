import { useQuery } from '@tanstack/react-query'
import api from '../api/client'
import type { Item } from '../types'

export function useItems(projectId: string, params?: { status?: string; skip?: number; limit?: number }) {
  return useQuery<Item[]>({
    queryKey: ['items', projectId, params],
    queryFn: async () => {
      const { data } = await api.get(`/projects/${projectId}/items`, { params })
      return data
    },
    enabled: !!projectId,
  })
}
