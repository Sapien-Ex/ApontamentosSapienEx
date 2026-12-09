import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Apontamento, ApontamentoCreate, ApontamentoUpdate, FiltroApontamentos } from '../types/api'

export const chaveApontamentos = ['apontamentos'] as const

export function useApontamentos(filtro: FiltroApontamentos, habilitado = true) {
  // Filtro vazio não vai na URL (o backend trata ausente como "sem filtro").
  const params = {
    funcionario_id: filtro.funcionario_id || undefined,
    inicio: filtro.inicio || undefined,
    fim: filtro.fim || undefined,
  }
  return useQuery({
    queryKey: [...chaveApontamentos, params],
    queryFn: async () => (await api.get<Apontamento[]>('/apontamentos/', { params })).data,
    enabled: habilitado,
    // Ao trocar o filtro, mantém a tabela anterior na tela até a nova resposta chegar.
    placeholderData: keepPreviousData,
  })
}

// Invalidar pelo prefixo ['apontamentos'] recarrega a lista em qualquer filtro.

export function useCriarApontamento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (dados: ApontamentoCreate) =>
      (await api.post<Apontamento>('/apontamentos/', dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveApontamentos }),
  })
}

export function useAtualizarApontamento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, dados }: { id: string; dados: ApontamentoUpdate }) =>
      (await api.patch<Apontamento>(`/apontamentos/${id}`, dados)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveApontamentos }),
  })
}

export function useExcluirApontamento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/apontamentos/${id}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveApontamentos }),
  })
}
