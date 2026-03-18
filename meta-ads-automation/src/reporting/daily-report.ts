import fs from 'fs';
import path from 'path';
import { fetchDailyPerformance, classifyPerformance } from '../optimization/monitor';
import { META_CONFIG } from '../../config/meta-config';
import type { AdPerformance } from '../creative/types';
import type { DailyReport, MetricsSummary, CampaignSummary } from './report-types';

/**
 * Gera relatorio diario de performance.
 * Salva em output/reports/ como JSON e Markdown.
 */
export async function generateDailyReport(): Promise<DailyReport> {
  const today = new Date().toISOString().split('T')[0];
  console.log(`[Report] Gerando relatorio diario: ${today}`);

  // Puxar dados do dia
  const rawPerf = await fetchDailyPerformance({
    timeRange: { since: today, until: today },
    level: 'ad',
  });
  const performances = classifyPerformance(rawPerf);

  // Metricas gerais da conta
  const accountMetrics = aggregateMetrics(performances);

  // Breakdown por campanha
  const campaigns = buildCampaignSummaries(performances);

  // Top e piores performers
  const sorted = [...performances].sort((a, b) => b.roas - a.roas);
  const topPerformers = sorted.slice(0, 5).map((p) => ({
    adId: p.adId,
    adName: p.adName,
    roas: p.roas,
    spend: p.spend,
  }));
  const worstPerformers = sorted
    .reverse()
    .slice(0, 5)
    .map((p) => ({
      adId: p.adId,
      adName: p.adName,
      roas: p.roas,
      spend: p.spend,
    }));

  // Alertas
  const alerts: string[] = [];
  const critical = performances.filter((p) => p.classification === 'critical');
  if (critical.length > 0) {
    alerts.push(`${critical.length} ads com performance CRITICA (ROAS < ${META_CONFIG.performanceTargets.targetRoas * 0.5})`);
  }
  if (accountMetrics.roas < 1.0) {
    alerts.push(`ROAS geral abaixo de 1.0 (${accountMetrics.roas.toFixed(2)}) - investimento sem retorno!`);
  }
  if (accountMetrics.frequency > 3.0) {
    alerts.push(`Frequencia media alta (${accountMetrics.frequency.toFixed(1)}) - possivel fadiga criativa`);
  }

  const report: DailyReport = {
    date: today,
    generatedAt: new Date().toISOString(),
    period: 'daily',
    accountMetrics,
    campaigns,
    topPerformers,
    worstPerformers,
    alerts,
  };

  // Salvar
  const dir = path.resolve('output/reports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const jsonPath = path.join(dir, `daily-${today}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const mdPath = path.join(dir, `daily-${today}.md`);
  fs.writeFileSync(mdPath, formatDailyMarkdown(report));

  console.log(`[Report] Relatorio salvo: ${jsonPath}`);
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
    const classification = metrics.roas >= META_CONFIG.performanceTargets.targetRoas * 1.5
      ? 'excellent'
      : metrics.roas >= META_CONFIG.performanceTargets.targetRoas
      ? 'good'
      : metrics.roas >= META_CONFIG.performanceTargets.targetRoas * 0.5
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

function formatDailyMarkdown(report: DailyReport): string {
  const m = report.accountMetrics;
  let md = `# Relatorio Diario - ${report.date}\n\n`;

  md += `## Metricas Gerais\n`;
  md += `| Metrica | Valor |\n|---|---|\n`;
  md += `| Gasto | R$ ${(m.spend / 100).toFixed(2)} |\n`;
  md += `| Impressoes | ${m.impressions.toLocaleString()} |\n`;
  md += `| Alcance | ${m.reach.toLocaleString()} |\n`;
  md += `| Cliques | ${m.clicks.toLocaleString()} |\n`;
  md += `| CTR | ${m.ctr.toFixed(2)}% |\n`;
  md += `| CPC | R$ ${(m.cpc / 100).toFixed(2)} |\n`;
  md += `| Conversoes | ${m.conversions} |\n`;
  md += `| CPA | R$ ${(m.cpa / 100).toFixed(2)} |\n`;
  md += `| ROAS | ${m.roas.toFixed(2)} |\n`;
  md += `| Frequencia | ${m.frequency.toFixed(1)} |\n\n`;

  if (report.alerts.length > 0) {
    md += `## Alertas\n`;
    for (const alert of report.alerts) {
      md += `- ⚠ ${alert}\n`;
    }
    md += '\n';
  }

  if (report.topPerformers.length > 0) {
    md += `## Top 5 Performers\n`;
    md += `| Ad | ROAS | Gasto |\n|---|---|---|\n`;
    for (const t of report.topPerformers) {
      md += `| ${t.adName} | ${t.roas.toFixed(2)} | R$ ${(t.spend / 100).toFixed(2)} |\n`;
    }
    md += '\n';
  }

  md += `---\n*Gerado em: ${report.generatedAt}*\n`;
  return md;
}
