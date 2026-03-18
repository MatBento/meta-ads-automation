import fs from 'fs';
import path from 'path';
import { fetchDailyPerformance, classifyPerformance } from '../optimization/monitor';
import { META_CONFIG } from '../../config/meta-config';
import { aggregateMetrics, buildCampaignSummaries } from './metrics-utils';
import type { DailyReport } from './report-types';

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
