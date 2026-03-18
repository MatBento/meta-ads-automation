import fs from 'fs';
import path from 'path';
import { fetchDailyPerformance, classifyPerformance } from '../optimization/monitor';
import { detectFatigue } from '../optimization/fatigue-detector';
import { META_CONFIG } from '../../config/meta-config';
import type { AdPerformance } from '../creative/types';
import type { WeeklyReport, MetricsSummary, CampaignSummary } from './report-types';

/**
 * Gera relatorio semanal consolidado.
 * Compara semana atual com semana anterior.
 */
export async function generateWeeklyReport(): Promise<WeeklyReport> {
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - 7);
  const prevWeekStart = new Date(today);
  prevWeekStart.setDate(today.getDate() - 14);

  const fmt = (d: Date) => d.toISOString().split('T')[0];

  console.log(`[Report] Gerando relatorio semanal: ${fmt(weekStart)} a ${fmt(today)}`);

  // Puxar dados das duas semanas
  const [currentPerf, previousPerf] = await Promise.all([
    fetchDailyPerformance({
      timeRange: { since: fmt(weekStart), until: fmt(today) },
      level: 'ad',
    }),
    fetchDailyPerformance({
      timeRange: { since: fmt(prevWeekStart), until: fmt(weekStart) },
      level: 'ad',
    }),
  ]);

  const currentClassified = classifyPerformance(currentPerf);
  const previousClassified = classifyPerformance(previousPerf);

  const accountMetrics = aggregateMetrics(currentClassified);
  const previousWeekMetrics = aggregateMetrics(previousClassified);

  // Calcular variacao
  const variation: Partial<MetricsSummary> = {};
  for (const key of ['spend', 'impressions', 'reach', 'clicks', 'ctr', 'conversions', 'cpa', 'roas'] as const) {
    const prev = previousWeekMetrics[key];
    const curr = accountMetrics[key];
    variation[key] = prev !== 0 ? ((curr - prev) / prev) * 100 : 0;
  }

  // Breakdown por campanha
  const campaignBreakdown = buildCampaignSummaries(currentClassified);

  // Fadiga criativa
  const fatigueResults = await detectFatigue();
  const fatigueAlerts = fatigueResults.map((f) => ({
    adId: f.adId,
    adName: f.adName,
    frequency: f.currentFrequency,
    ctrDecline: f.ctrDeclinePercent,
  }));

  // Recomendacoes
  const recommendations: string[] = [];
  if (accountMetrics.roas > META_CONFIG.performanceTargets.targetRoas * 1.5) {
    recommendations.push('ROAS excelente - considere aumentar o budget das campanhas top');
  }
  if (accountMetrics.roas < META_CONFIG.performanceTargets.targetRoas * 0.5) {
    recommendations.push('ROAS critico - revise o ICP e os criativos urgentemente');
  }
  if (fatigueAlerts.length > 0) {
    recommendations.push(`${fatigueAlerts.length} ads com fadiga criativa - gere novos criativos`);
  }
  const criticalCampaigns = campaignBreakdown.filter((c) => c.classification === 'critical');
  if (criticalCampaigns.length > 0) {
    recommendations.push(`${criticalCampaigns.length} campanhas criticas - considere pausar e realocar verba`);
  }

  const report: WeeklyReport = {
    weekStart: fmt(weekStart),
    weekEnd: fmt(today),
    generatedAt: new Date().toISOString(),
    period: 'weekly',
    accountMetrics,
    previousWeekMetrics,
    variation,
    campaignBreakdown,
    fatigueAlerts,
    recommendations,
  };

  // Salvar
  const dir = path.resolve('output/reports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const jsonPath = path.join(dir, `weekly-${fmt(weekStart)}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const mdPath = path.join(dir, `weekly-${fmt(weekStart)}.md`);
  fs.writeFileSync(mdPath, formatWeeklyMarkdown(report));

  console.log(`[Report] Relatorio semanal salvo: ${jsonPath}`);
  return report;
}

function aggregateMetrics(performances: AdPerformance[]): MetricsSummary {
  if (performances.length === 0) {
    return { spend: 0, impressions: 0, reach: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, conversions: 0, cpa: 0, roas: 0, frequency: 0 };
  }

  const totals = performances.reduce(
    (acc, p) => ({
      spend: acc.spend + p.spend,
      impressions: acc.impressions + p.impressions,
      reach: acc.reach + p.reach,
      clicks: acc.clicks + p.clicks,
      conversions: acc.conversions + p.conversions,
    }),
    { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0 }
  );

  return {
    ...totals,
    ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
    cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
    cpm: totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : 0,
    cpa: totals.conversions > 0 ? totals.spend / totals.conversions : 0,
    roas: totals.spend > 0 ? (totals.conversions * META_CONFIG.performanceTargets.targetCpa) / totals.spend : 0,
    frequency: performances.reduce((sum, p) => sum + p.frequency, 0) / performances.length,
  };
}

function buildCampaignSummaries(performances: AdPerformance[]): CampaignSummary[] {
  const campaignMap = new Map<string, AdPerformance[]>();
  for (const p of performances) {
    const existing = campaignMap.get(p.campaignId) || [];
    existing.push(p);
    campaignMap.set(p.campaignId, existing);
  }

  return Array.from(campaignMap.entries()).map(([campaignId, ads]) => {
    const metrics = aggregateMetrics(ads);
    const target = META_CONFIG.performanceTargets.targetRoas;
    const classification = metrics.roas >= target * 1.5
      ? 'excellent'
      : metrics.roas >= target
      ? 'good'
      : metrics.roas >= target * 0.5
      ? 'attention'
      : 'critical';

    return {
      campaignId,
      campaignName: ads[0]?.adName?.split(' - ')[0] || campaignId,
      metrics,
      classification,
      adsCount: ads.length,
      activeAdsCount: ads.filter((a) => a.impressions > 0).length,
    };
  });
}

function formatWeeklyMarkdown(report: WeeklyReport): string {
  const m = report.accountMetrics;
  const v = report.variation;
  const arrow = (val: number | undefined) => !val ? '' : val > 0 ? `↑ ${val.toFixed(1)}%` : `↓ ${Math.abs(val).toFixed(1)}%`;

  let md = `# Relatorio Semanal - ${report.weekStart} a ${report.weekEnd}\n\n`;

  md += `## Metricas Gerais (vs semana anterior)\n`;
  md += `| Metrica | Valor | Variacao |\n|---|---|---|\n`;
  md += `| Gasto | R$ ${(m.spend / 100).toFixed(2)} | ${arrow(v.spend)} |\n`;
  md += `| Impressoes | ${m.impressions.toLocaleString()} | ${arrow(v.impressions)} |\n`;
  md += `| Alcance | ${m.reach.toLocaleString()} | ${arrow(v.reach)} |\n`;
  md += `| CTR | ${m.ctr.toFixed(2)}% | ${arrow(v.ctr)} |\n`;
  md += `| Conversoes | ${m.conversions} | ${arrow(v.conversions)} |\n`;
  md += `| CPA | R$ ${(m.cpa / 100).toFixed(2)} | ${arrow(v.cpa)} |\n`;
  md += `| ROAS | ${m.roas.toFixed(2)} | ${arrow(v.roas)} |\n\n`;

  if (report.fatigueAlerts.length > 0) {
    md += `## Fadiga Criativa\n`;
    for (const f of report.fatigueAlerts) {
      md += `- **${f.adName}**: freq ${f.frequency.toFixed(1)}, CTR caiu ${f.ctrDecline.toFixed(1)}%\n`;
    }
    md += '\n';
  }

  if (report.recommendations.length > 0) {
    md += `## Recomendacoes\n`;
    for (const r of report.recommendations) {
      md += `- ${r}\n`;
    }
    md += '\n';
  }

  md += `---\n*Gerado em: ${report.generatedAt}*\n`;
  return md;
}
