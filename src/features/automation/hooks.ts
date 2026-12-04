import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  applyAnnualAdjustment,
  fetchAutomationRuns,
  fetchAutomationSettings,
  runMonthlyPeriods,
  saveAutomationSettings,
} from './api'
import { queryKeys } from '@/lib/queryKeys'
import { DEFAULT_AUTOMATION } from '@/types/domain'
import type { AutomationResult, AutomationRun, AutomationSettings } from '@/types/domain'

export function useAutomationSettings(userId: string) {
  const query = useQuery<AutomationSettings>({
    queryKey: queryKeys.automation(userId),
    queryFn: () => fetchAutomationSettings(userId),
    enabled: Boolean(userId),
  })
  return { ...query, settings: query.data ?? DEFAULT_AUTOMATION }
}

export function useSaveAutomationSettings(userId: string) {
  const queryClient = useQueryClient()

  const mutation = useMutation<AutomationSettings, Error, AutomationSettings>({
    mutationFn: (settings) => saveAutomationSettings(userId, settings),

    onMutate: async (settings) => {
      const key = queryKeys.automation(userId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<AutomationSettings>(key)
      queryClient.setQueryData<AutomationSettings>(key, settings)
      return { previous }
    },

    onError: (_error, _settings, context) => {
      const previous = (context as { previous?: AutomationSettings } | undefined)?.previous
      if (previous) queryClient.setQueryData(queryKeys.automation(userId), previous)
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.automation(userId) })
    },
  })

  return {
    ...mutation,
    saveSettings: (settings: AutomationSettings) => mutation.mutateAsync(settings),
  }
}

export function useAutomationRuns(userId: string) {
  return useQuery<AutomationRun[]>({
    queryKey: queryKeys.automationRuns(userId),
    queryFn: () => fetchAutomationRuns(userId),
    enabled: Boolean(userId),
  })
}

function refreshAfterServerChange(
  queryClient: ReturnType<typeof useQueryClient>,
  userId: string,
) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.periods(userId) })
  void queryClient.invalidateQueries({ queryKey: queryKeys.people(userId) })
  void queryClient.invalidateQueries({ queryKey: queryKeys.payments(userId) })
  void queryClient.invalidateQueries({ queryKey: queryKeys.automation(userId) })
  void queryClient.invalidateQueries({ queryKey: queryKeys.automationRuns(userId) })
}

/**
 * Crea ahora los periodos que falten. Necesita red: `networkMode: 'always'` hace
 * que falle con un mensaje claro en lugar de quedarse colgada esperando.
 */
export function useRunAutomation(userId: string) {
  const queryClient = useQueryClient()

  const mutation = useMutation<AutomationResult, Error, 'manual' | 'app'>({
    networkMode: 'always',
    mutationFn: (source) => runMonthlyPeriods(source),
    onSuccess: (result) => {
      if (result.created > 0) refreshAfterServerChange(queryClient, userId)
      else void queryClient.invalidateQueries({ queryKey: queryKeys.automationRuns(userId) })
    },
  })

  return {
    ...mutation,
    runNow: () => mutation.mutateAsync('manual'),
    repair: () => mutation.mutateAsync('app'),
  }
}

export function useAnnualAdjustment(userId: string) {
  const queryClient = useQueryClient()

  const mutation = useMutation<
    { people: number; futurePeriods: number },
    Error,
    { percent: number; includeFuture: boolean }
  >({
    networkMode: 'always',
    mutationFn: ({ percent, includeFuture }) => applyAnnualAdjustment(percent, includeFuture),
    onSuccess: () => refreshAfterServerChange(queryClient, userId),
  })

  return {
    ...mutation,
    adjust: (percent: number, includeFuture: boolean) =>
      mutation.mutateAsync({ percent, includeFuture }),
  }
}
