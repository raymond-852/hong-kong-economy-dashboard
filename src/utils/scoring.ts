import type { SeriesItem } from '../types';

export interface ScoredComponentItem {
  series: SeriesItem;
  latestDate: string;
  rawYoy: number;
  polaritySign: 1 | -1;
  signedValue: number;
  clampedValue: number;
  wasClamped: boolean;
  weight: number;
  weightedContribution: number;
  weightTier: string;
}

export interface SectorScoreBreakdown {
  scoredItems: ScoredComponentItem[];
  neutralItems: SeriesItem[];
  weightedSum: number;
  totalWeight: number;
  computedScore: number;
}

export const WEIGHT_TIERS = [
  {
    range: '1.4 – 1.5',
    label: 'Primary Headline Pillar',
    desc: 'Broadest, most direct measure of sector output, demand, or credit stress.',
  },
  {
    range: '1.1 – 1.3',
    label: 'Core Coincident Driver',
    desc: 'High-frequency monthly/quarterly revenue, volume, or liquidity indicator.',
  },
  {
    range: '0.9 – 1.0',
    label: 'Secondary / Market-Pricing',
    desc: 'HKEX equity bellwether baskets, secondary volumes, or macro benchmarks.',
  },
  {
    range: '0.6 – 0.8',
    label: 'Annual Structural Context',
    desc: 'Slow-moving annual releases weighted lower so a 1-year lag does not overpower fresh prints.',
  },
  {
    range: '0.0 (Neutral)',
    label: 'Informational Only',
    desc: 'Excluded from scoring because higher values are ambiguous across businesses (e.g., CPI, FX, commodities, industry wage costs).',
  },
] as const;

export function getWeightTierLabel(weight: number): string {
  if (weight >= 1.4) return 'Primary Pillar';
  if (weight >= 1.1) return 'Core Driver';
  if (weight >= 0.9) return 'Secondary / Market';
  if (weight > 0) return 'Annual Structural';
  return 'Neutral';
}

/**
 * Mirrors compute_industry_scorecard() in etl/run_etl.py using live dashboard.json data
 * so the Overview score formula & component weights are always 100% in sync.
 */
export function computeSectorScoreBreakdown(
  industryId: string,
  allSeries: SeriesItem[]
): SectorScoreBreakdown {
  const currentYear = new Date().getFullYear();
  const sectorSeries = allSeries.filter((s) => s.industry === industryId);

  const scoredItems: ScoredComponentItem[] = [];
  const neutralItems: SeriesItem[] = [];
  let weightedSum = 0;
  let totalWeight = 0;

  for (const s of sectorSeries) {
    const w = Number(s.weight ?? 0);
    if (w <= 0 || s.polarity === 'neutral') {
      neutralItems.push(s);
      continue;
    }

    const actualObs = (s.observations ?? []).filter((o) => {
      if (!o.date || o.yoy === null || o.yoy === undefined) return false;
      const yr = Number(o.date.slice(0, 4));
      return Number.isFinite(yr) && yr <= currentYear;
    });
    if (actualObs.length === 0) {
      neutralItems.push(s);
      continue;
    }

    const latest = actualObs[actualObs.length - 1];
    const rawYoy = Number(latest.yoy);
    const polaritySign: 1 | -1 = s.polarity === 'higher_better' ? 1 : -1;
    const signedValue = rawYoy * polaritySign;
    const clampedValue = Math.max(-25, Math.min(25, signedValue));
    const wasClamped = Math.abs(signedValue) > 25;
    const weightedContribution = clampedValue * w;

    weightedSum += weightedContribution;
    totalWeight += w;

    scoredItems.push({
      series: s,
      latestDate: latest.date,
      rawYoy,
      polaritySign,
      signedValue,
      clampedValue,
      wasClamped,
      weight: w,
      weightedContribution,
      weightTier: getWeightTierLabel(w),
    });
  }

  const computedScore =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;

  return {
    scoredItems,
    neutralItems,
    weightedSum,
    totalWeight,
    computedScore,
  };
}
