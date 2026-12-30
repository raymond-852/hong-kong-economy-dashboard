export type Frequency = 'monthly' | 'quarterly' | 'annual';
export type Polarity = 'higher_better' | 'lower_better' | 'neutral';
export type Freshness = 'fresh' | 'aging' | 'stale' | 'missing' | 'structural';
export type ChartType = 'line' | 'area' | 'bar' | 'step';
export type Timeframe = '1Y' | '3Y' | '5Y' | 'ALL';
export type ViewMode = 'value' | 'yoy' | 'pop';

export type DataOrigin = string;

export interface Observation {
  /** Period key: 'YYYY-MM' (monthly), 'YYYY-Q1'..'YYYY-Q4' (quarterly), or 'YYYY' (annual) */
  date: string;
  /** Scaled actual value; never use 0 to represent missing data */
  value: number;
  /** YoY % change (or percentage-point diff when isRate=true), null if unavailable */
  yoy: number | null;
  /** Period-over-period % change (or pp diff when isRate=true), null if unavailable */
  pop: number | null;
}

export interface ExtraSeriesPoint {
  date: string;
  value: number | null;
}

export interface ExtraSeries {
  name: string;
  color: string;
  chartType: 'line' | 'bar' | 'area';
  dashed?: boolean;
  observations: ExtraSeriesPoint[];
}

export interface Constituent {
  ticker: string;
  symbol: string;
  latestPrice: number;
  latestDate: string;
  yoyPct: number | null;
}

export interface SeriesItem {
  id: string;
  industry: string;
  title: string;
  subtitle: string;
  unit: string;
  frequency: Frequency;
  chartType: ChartType;
  isRate: boolean;
  polarity: Polarity;
  weight: number;
  sourceName: string;
  sourceCode: string;
  origin: DataOrigin;
  freshness: Freshness;
  latestDate: string | null;
  latestValue: number | null;
  latestYoy: number | null;
  latestPop: number | null;
  observations: Observation[];
  constituents?: Constituent[];
  extraSeries?: ExtraSeries[];
}

export interface IndustryMeta {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  accent: string;
  description: string;
}

export interface Scorecard {
  industryId: string;
  name: string;
  shortName: string;
  icon: string;
  accent: string;
  description: string;
  status: 'Expanding' | 'Stable' | 'Contracting';
  prospectScore: number;
  seriesCount: number;
  primaryKpi: {
    seriesId: string;
    label: string;
    value: number;
    unit: string;
    date: string;
    yoy: number | null;
    pop: number | null;
    isRate: boolean;
  } | null;
  sparkline: { date: string; value: number }[];
  takeaway: string;
}

export interface LocalConnector {
  id: string;
  industry: string;
  title: string;
  filename: string;
  sourceName: string;
  portalUrl: string;
  active: boolean;
  latestDate: string | null;
}

export interface PyramidBracket {
  ageGroup: string;
  maleM: number;
  femaleM: number;
  malePct: number;
  femalePct: number;
}

export interface PyramidYearSnapshot {
  totalM: number;
  maleTotalM: number;
  femaleTotalM: number;
  maleSharePct: number;
  femaleSharePct: number;
  youthPct: number;
  workingAgePct: number;
  seniorPct: number;
  brackets: PyramidBracket[];
}

export interface PopulationPyramidData {
  sourceName: string;
  exclFdhSourceName?: string;
  origin: DataOrigin;
  years: string[];
  latestYear: string;
  byYear: Record<string, PyramidYearSnapshot>;
  byYearExclFdh?: Record<string, PyramidYearSnapshot>;
}

export interface VitalBirthDeathRow {
  year: string;
  birthsMale: number;
  birthsFemale: number;
  birthsTotal: number;
  deathsMale: number;
  deathsFemale: number;
  deathsTotal: number;
  naturalBalance: number;
  birthSexRatio: number;
  deathMaleSharePct: number;
}

export interface VitalMarriageDivorceRow {
  year: string;
  marriages: number;
  divorces: number;
  divorceToMarriagePct: number;
}

export interface VitalStatsData {
  sourceName: string;
  origin: DataOrigin;
  birthsDeaths: VitalBirthDeathRow[];
  marriagesDivorces: VitalMarriageDivorceRow[];
}

export interface DashboardMeta {
  countryName: string;
  currencyCode: string;
  generatedAt: string;
  etlMode: 'cloud' | 'local';
  overallStatus: 'Expanding' | 'Stable' | 'Contracting';
  overallScore: number;
  statusCounts: {
    expanding: number;
    stable: number;
    contracting: number;
  };
  totalIndustries: number;
  totalSeries: number;
  newDataUpdates: {
    id: string;
    title: string;
    previousDate: string | null;
    latestDate: string;
  }[];
  needsLocalAttention: boolean;
  localAttentionReasons: string[];
}

export interface PopulationTrendRow {
  year: string;
  projected: boolean;
  totalM: number;
  maleM: number;
  femaleM: number;
  femaleSharePct: number;
}

export interface PopulationProjectionData {
  sourceName: string;
  origin: DataOrigin;
  lastActualYear: string;
  lastProjectedYear: string;
  rows: PopulationTrendRow[];
}

export interface TourismPortRow {
  date: string;
  airport: number;
  loWu: number;
  lokMaChauSpur: number;
  westKowloonHsr: number;
  shenzhenBayHzmb: number;
  seaportsCruise: number;
  otherLand: number;
  airMode: number;
  landMode: number;
  seaMode: number;
  total: number;
}

export interface TourismPortsData {
  sourceName: string;
  origin: DataOrigin;
  rows: TourismPortRow[];
}

export interface FnbSubClassItem {
  code: string;
  name: string;
  shortName: string;
  latest: number;
  yoyPct: number | null;
  vs2019Pct: number | null;
  byYear: Record<string, number>;
}

export interface FnbEstablishmentsData {
  sourceName: string;
  origin: DataOrigin;
  years: string[];
  latestYear: string;
  totalLatest: number;
  totalByYear: Record<string, number>;
  subClasses: FnbSubClassItem[];
}

export interface PopulationFdhRow {
  year: string;
  totalM: number;
  localMaleM: number;
  localFemaleM: number;
  fdhFemaleK: number;
  fdhMaleK: number;
  fdhTotalK: number;
  fdhSharePct: number;
}

export interface PopulationFdhData {
  sourceName: string;
  origin: DataOrigin;
  rows: PopulationFdhRow[];
}

export interface WorkforceExclFdhRow {
  year: string;
  totalPopExclFdhM: number;
  workingAgeExclFdhM: number;
  labourForceExclFdhM: number;
  workforceShareOfPopPct: number;
  lfprExclFdhPct: number | null;
}

export interface WorkforceExclFdhData {
  sourceName: string;
  origin: DataOrigin;
  rows: WorkforceExclFdhRow[];
}

export interface UpdateLogItem {
  id: string;
  title: string;
  industry: string;
  previousDate: string | null;
  latestDate: string;
  latestValue: number | null;
  unit: string;
  latestYoy: number | null;
  isRate: boolean;
  origin: DataOrigin;
}

export interface UpdateLogEntry {
  generatedAt: string;
  etlMode: 'cloud' | 'local';
  overallStatus: 'Expanding' | 'Stable' | 'Contracting';
  overallScore: number;
  updatesCount: number;
  updates: UpdateLogItem[];
}

export type FdhFilterMode = 'excl' | 'incl';

export interface WageFdhSplit<T> {
  exclFdh: T;
  inclFdh: T;
}

export interface HouseholdIncomeRow {
  date: string;
  all: number;
  size1: number | null;
  size2: number | null;
  size3: number | null;
  size4: number | null;
  size5Plus: number | null;
}

export interface GenderEarningsRow {
  date: string;
  total: number;
  male: number;
  female: number;
  gapPct: number;
}

export interface AgeEarningsGroup {
  ageGroup: string;
  total: number;
  male: number;
  female: number;
}

export interface AgeEarningsSnapshot {
  latestPeriod: string;
  groups: AgeEarningsGroup[];
  trendYears: string[];
  byAgeYear: Record<string, Record<string, number>>;
}

export interface OccupationEarningsItem {
  code: string;
  name: string;
  total: number;
  male: number | null;
  female: number | null;
  yoyPct: number | null;
}

export interface OccupationEarningsData {
  latestPeriod: string;
  occupations: OccupationEarningsItem[];
  trendYears: string[];
  byOccYear: Record<string, Record<string, number>>;
}

export interface IndustryWageSpreadItem {
  code: string;
  name: string;
  latestYear: string;
  p25: number;
  median: number;
  p75: number;
  yoyPct: number | null;
}

export interface IndustryMmeeItem {
  code: string;
  name: string;
  total: number;
  male: number | null;
  female: number | null;
  yoyPct: number | null;
}

export interface WageAnalyticsData {
  householdIncome: WageFdhSplit<HouseholdIncomeRow[]>;
  genderTrend: WageFdhSplit<GenderEarningsRow[]>;
  ageEarnings: WageFdhSplit<AgeEarningsSnapshot>;
  occupationEarnings: WageFdhSplit<OccupationEarningsData>;
  industryMmee: WageFdhSplit<{ latestPeriod: string; items: IndustryMmeeItem[] }>;
  industrySpread: {
    latestYear: string;
    items: IndustryWageSpreadItem[];
  };
}

export interface UnemploymentAgeBracket {
  ageGroup: string;
  rateTotal: number | null;
  rateMale: number | null;
  rateFemale: number | null;
  personsTotalK: number | null;
  personsMaleK: number | null;
  personsFemaleK: number | null;
}

export interface UnemploymentSexTrendRow {
  date: string;
  rateTotal: number;
  rateMale: number | null;
  rateFemale: number | null;
  personsTotalK: number | null;
  personsMaleK: number | null;
  personsFemaleK: number | null;
}

export interface UnemploymentAgeTrendRow {
  date: string;
  age15_24: number | null;
  age25_29: number | null;
  age30_39: number | null;
  age40_49: number | null;
  age50_59: number | null;
  age60Plus: number | null;
}

export interface UnemploymentAgeSexData {
  sourceName: string;
  origin: DataOrigin;
  latestPeriod: string;
  youthSummary: {
    rateTotal: number | null;
    rateMale: number | null;
    rateFemale: number | null;
    personsTotalK: number | null;
  };
  snapshot: UnemploymentAgeBracket[];
  sexTrend: UnemploymentSexTrendRow[];
  ageTrend: UnemploymentAgeTrendRow[];
  ageTrendMale?: UnemploymentAgeTrendRow[];
  ageTrendFemale?: UnemploymentAgeTrendRow[];
}

export interface DashboardPayload {
  meta: DashboardMeta;
  industries: IndustryMeta[];
  scorecards: Scorecard[];
  series: SeriesItem[];
  localConnectors: LocalConnector[];
  updateLog?: UpdateLogEntry[];
  wageAnalytics?: WageAnalyticsData;
  populationPyramid?: PopulationPyramidData;
  populationProjection?: PopulationProjectionData;
  populationFdh?: PopulationFdhData;
  workforceExclFdh?: WorkforceExclFdhData;
  unemploymentAgeSex?: UnemploymentAgeSexData;
  tourismPorts?: TourismPortsData;
  fnbEstablishments?: FnbEstablishmentsData;
  vitalStats?: VitalStatsData;
}

export type PolicyEventKind = 'period' | 'point';

export interface PolicyEvent {
  id: string;
  kind: PolicyEventKind;
  title: string;
  shortLabel: string;
  category: string;
  color: string;
  date?: string;
  startDate?: string;
  endDate?: string;
  industries: string[];
  summary: string;
  businessImpact: string;
}

export interface NumberedPolicyEvent extends PolicyEvent {
  badgeIndex: number;
}

export interface PolicyEventsPayload {
  updatedAt: string;
  events: PolicyEvent[];
}

export interface SourceLink {
  label: string;
  url: string;
  format: 'excel' | 'csv' | 'page';
}

export interface IndicatorDetail {
  id: string;
  title: string;
  subtitle?: string;
  whatItMeasures: string;
  calculationMethod: string;
  formula?: string;
  businessImplication: string;
  keyThreshold?: string;
  specialNote?: string;
  sourceName: string;
  seriesCode: string;
  frequency: string;
  origin: string;
  scoringRole: string;
  sourceLinks?: SourceLink[];
}
