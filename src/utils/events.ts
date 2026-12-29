import type { Frequency, NumberedPolicyEvent, PolicyEvent } from '../types';

export function mapEventDateToFrequency(ym: string, freq: Frequency): string {
  const [yrStr, moStr = '01'] = ym.split('-');
  if (freq === 'annual') return yrStr;
  if (freq === 'quarterly') {
    const q = Math.ceil(Math.max(1, Math.min(12, Number(moStr))) / 3);
    return `${yrStr}-Q${q}`;
  }
  return `${yrStr}-${moStr.padStart(2, '0')}`;
}

export function resolvePeriodRange(
  ev: Pick<PolicyEvent, 'startDate' | 'endDate'>,
  dates: string[],
  freq: Frequency
): [string, string] | null {
  if (!ev.startDate || !ev.endDate || dates.length === 0) return null;
  const startKey = mapEventDateToFrequency(ev.startDate, freq);
  const endKey = mapEventDateToFrequency(ev.endDate, freq);
  const firstVisible = dates[0];
  const lastVisible = dates[dates.length - 1];
  if (endKey < firstVisible || startKey > lastVisible) return null;

  const startIdx = dates.findIndex((d) => d >= startKey);
  const clampedStart = startIdx >= 0 ? dates[startIdx] : firstVisible;
  let clampedEnd = lastVisible;
  for (let i = dates.length - 1; i >= 0; i -= 1) {
    if (dates[i] <= endKey) {
      clampedEnd = dates[i];
      break;
    }
  }
  if (clampedStart > clampedEnd) return null;
  return [clampedStart, clampedEnd];
}

export function getEventsForIndustry(
  events: PolicyEvent[],
  industryId: string
): NumberedPolicyEvent[] {
  return events
    .filter((ev) => ev.industries.includes('all') || ev.industries.includes(industryId))
    .map((ev, idx) => ({ ...ev, badgeIndex: idx + 1 }));
}

export function formatEventDateLabel(ev: PolicyEvent, lang: 'en' | 'zh-HK' = 'en'): string {
  if (ev.kind === 'period' && ev.startDate && ev.endDate) {
    return lang === 'zh-HK' ? `${ev.startDate} 至 ${ev.endDate}` : `${ev.startDate} to ${ev.endDate}`;
  }
  return ev.date ?? '';
}
