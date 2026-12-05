import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { MetaResponse, OverviewResponse, Range, SeriesResponse } from '@dash/shared';

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
    throw new Error(body?.message ?? body?.error ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export const useMeta = () =>
  useQuery({ queryKey: ['meta'], queryFn: () => getJson<MetaResponse>('/api/meta'), refetchInterval: 5 * 60_000 });

export const useOverview = () =>
  useQuery({ queryKey: ['overview'], queryFn: () => getJson<OverviewResponse>('/api/overview') });

export const useHistory = (sensor: string, range: Range) =>
  useQuery({
    queryKey: ['history', sensor, range],
    queryFn: () => getJson<SeriesResponse>(`/api/history?${new URLSearchParams({ sensor, range })}`),
    placeholderData: keepPreviousData,
  });

export const useCompare = (field: string, range: Range) =>
  useQuery({
    queryKey: ['compare', field, range],
    queryFn: () => getJson<SeriesResponse>(`/api/compare?${new URLSearchParams({ field, range })}`),
    placeholderData: keepPreviousData,
    enabled: field !== '',
  });
