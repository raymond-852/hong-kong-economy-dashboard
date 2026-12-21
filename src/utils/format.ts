import type { Frequency, Freshness, Observation, Polarity, Timeframe } from '../types';

export function filterByTimeframe(
  observations: Observation[],
  timeframe: Timeframe,
  frequency: Frequency
): Observation[] {
  if (timeframe === 'ALL' || observations.length === 0) return observations;
  const yearsMap: Record<Exclude<Timeframe, 'ALL'>, number> = {
    '1Y': 1,
    '3Y': 3,
    '5Y': 5,
  };
  const yrs = yearsMap[timeframe];
  const perYear = frequency === 'monthly' ? 12 : frequency === 'quarterly' ? 4 : 1;
  const count = Math.max(frequency === 'annual' ? Math.max(yrs + 1, 5) : yrs * perYear + 1, 4);
  return observations.slice(-count);
}

export function formatValue(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (unit === '%') return `${value.toFixed(2)}%`;
  if (unit.startsWith('HKD/USD')) return value.toFixed(4);
  if (unit.startsWith('Births/Woman')) return value.toFixed(2);
  if (Math.abs(value) >= 10000) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (Math.abs(value) >= 100) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function formatDelta(delta: number | null | undefined, isRate: boolean): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) return 'N/A';
  const sign = delta > 0 ? '+' : '';
  return isRate ? `${sign}${delta.toFixed(1)} pp` : `${sign}${delta.toFixed(1)}%`;
}

export function getDeltaColorClass(delta: number | null | undefined, polarity: Polarity): string {
  if (delta === null || delta === undefined || Number.isNaN(delta) || polarity === 'neutral') {
    return 'text-slate-600';
  }
  if (Math.abs(delta) < 0.05) return 'text-slate-500';
  const positiveGood = polarity === 'higher_better';
  const isGood = positiveGood ? delta > 0 : delta < 0;
  return isGood ? 'text-emerald-600' : 'text-rose-600';
}

export function getStatusStyles(status: 'Expanding' | 'Stable' | 'Contracting') {
  if (status === 'Expanding') {
    return {
      pill: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
      dot: 'bg-emerald-500',
      bar: '#10b981',
    };
  }
  if (status === 'Contracting') {
    return {
      pill: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
      dot: 'bg-rose-500',
      bar: '#f43f5e',
    };
  }
  return {
    pill: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    dot: 'bg-amber-500',
    bar: '#f59e0b',
  };
}

export function getFreshnessMeta(freshness: Freshness) {
  switch (freshness) {
    case 'fresh':
      return { label: 'Fresh', text: 'text-emerald-700', dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700' };
    case 'structural':
      return { label: 'Annual Structural', text: 'text-indigo-700', dot: 'bg-indigo-500', pill: 'bg-indigo-50 text-indigo-700' };
    case 'aging':
      return { label: 'Lagging', text: 'text-amber-700', dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-700' };
    case 'stale':
      return { label: 'Needs Refresh', text: 'text-rose-700', dot: 'bg-rose-500', pill: 'bg-rose-50 text-rose-700' };
    default:
      return { label: 'Pending', text: 'text-slate-500', dot: 'bg-slate-400', pill: 'bg-slate-100 text-slate-600' };
  }
}

export function formatUtcTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      hour12: false,
    }) + ' UTC';
  } catch {
    return iso;
  }
}
