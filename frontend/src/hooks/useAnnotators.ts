import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../api/client'
import type { Annotator } from '../types'

export function useAnnotators() {
  return useQuery<Annotator[]>({
    queryKey: ['annotators'],
    queryFn: async () => {
      const { data } = await api.get('/annotators')
      return data
    },
  })
}

export function useCreateAnnotator() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (displayName: string) => {
      const { data } = await api.post('/annotators', { display_name: displayName })
      return data as Annotator
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotators'] })
    },
  })
}
