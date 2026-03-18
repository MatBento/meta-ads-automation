export interface MetricsSummary {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  conversions: number;
  cpa: number;
  roas: number;
  frequency: number;
}

export interface CampaignSummary {
  campaignId: string;
  campaignName: string;
  metrics: MetricsSummary;
  classification: 'excellent' | 'good' | 'attention' | 'critical';
  adsCount: number;
  activeAdsCount: number;
}

export interface DailyReport {
  date: string;
  generatedAt: string;
  period: 'daily';
  accountMetrics: MetricsSummary;
  campaigns: CampaignSummary[];
  topPerformers: { adId: string; adName: string; roas: number; spend: number }[];
  worstPerformers: { adId: string; adName: string; roas: number; spend: number }[];
  alerts: string[];
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  period: 'weekly';
  accountMetrics: MetricsSummary;
  previousWeekMetrics: MetricsSummary;
  variation: Partial<MetricsSummary>;
  campaignBreakdown: CampaignSummary[];
  fatigueAlerts: { adId: string; adName: string; frequency: number; ctrDecline: number }[];
  recommendations: string[];
}

export interface CreativeRanking {
  id: string;
  name: string;
  roas: number;
  ctr: number;
  cpa: number;
  impressions: number;
  conversions: number;
  spend: number;
}

export interface DiagnosticHypothesis {
  severity: 'critical' | 'warning' | 'info';
  area: string;
  hypothesis: string;
  evidence: string;
  suggestedAction: string;
}

export interface NextStep {
  priority: 'alta' | 'media' | 'baixa';
  action: string;
  reason: string;
  deadline: string;
}

export interface MonthlyReport {
  month: string;
  generatedAt: string;
  period: 'monthly';
  accountMetrics: MetricsSummary;
  previousMonthMetrics: MetricsSummary;
  variation: Partial<MetricsSummary>;
  primaryIndicators: {
    roas: { value: number; variation: number; status: string };
    cpa: { value: number; variation: number; status: string };
    conversions: { value: number; variation: number; status: string };
  };
  secondaryIndicators: {
    ctr: { value: number; variation: number; status: string };
    cpc: { value: number; variation: number; status: string };
    cpm: { value: number; variation: number; status: string };
    frequency: { value: number; variation: number; status: string };
    reach: { value: number; variation: number; status: string };
    impressions: { value: number; variation: number; status: string };
  };
  weeklyTrend: { week: string; metrics: MetricsSummary }[];
  campaignBreakdown: CampaignSummary[];
  bestCreatives: CreativeRanking[];
  worstCreatives: CreativeRanking[];
  diagnosticHypotheses: DiagnosticHypothesis[];
  nextSteps: NextStep[];
  executiveSummary: string;
}
