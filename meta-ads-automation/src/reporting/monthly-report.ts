import fs from 'fs';
import path from 'path';
import { fetchDailyPerformance, classifyPerformance } from '../optimization/monitor';
import { META_CONFIG } from '../../config/meta-config';
import type { AdPerformance } from '../creative/types';
import type {
  MonthlyReport,
  MetricsSummary,
  CampaignSummary,
  CreativeRanking,
  DiagnosticHypothesis,
  NextStep,
} from './report-types';

/**
 * Gera relatorio mensal completo com diagnostico e proximos passos.
 */
export async function generateMonthlyReport(): Promise<MonthlyReport> {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

  const fmt = (d: Date) => d.toISOString().split('T')[0];
  const monthLabel = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  console.log(`[Report] Gerando relatorio mensal: ${monthLabel}`);

  // Dados do mes atual e anterior
  const [currentPerf, previousPerf] = await Promise.all([
    fetchDailyPerformance({
      timeRange: { since: fmt(monthStart), until: fmt(today) },
      level: 'ad',
    }),
    fetchDailyPerformance({
      timeRange: { since: fmt(prevMonthStart), until: fmt(prevMonthEnd) },
      level: 'ad',
    }),
  ]);

  const currentClassified = classifyPerformance(currentPerf);
  const previousClassified = classifyPerformance(previousPerf);

  const accountMetrics = aggregateMetrics(currentClassified);
  const previousMonthMetrics = aggregateMetrics(previousClassified);

  // Variacao mensal
  const variation: Partial<MetricsSummary> = {};
  for (const key of ['spend', 'impressions', 'reach', 'clicks', 'ctr', 'conversions', 'cpa', 'roas'] as const) {
    const prev = previousMonthMetrics[key];
    const curr = accountMetrics[key];
    variation[key] = prev !== 0 ? ((curr - prev) / prev) * 100 : 0;
  }

  // Indicadores primarios e secundarios
  const primaryIndicators = buildPrimaryIndicators(accountMetrics, variation);
  const secondaryIndicators = buildSecondaryIndicators(accountMetrics, variation);

  // Tendencia semanal
  const weeklyTrend = buildWeeklyTrend(currentClassified, monthStart, today);

  // Breakdown campanhas
  const campaignBreakdown = buildCampaignSummaries(currentClassified);

  // Ranking de criativos (completo)
  const bestCreatives = buildCreativeRanking(currentClassified, 'best', 10);
  const worstCreatives = buildCreativeRanking(currentClassified, 'worst', 5);

  // Diagnostico de hipoteses
  const diagnosticHypotheses = generateDiagnosticHypotheses(
    accountMetrics,
    previousMonthMetrics,
    variation,
    weeklyTrend,
    campaignBreakdown,
    currentClassified
  );

  // Proximos passos
  const nextSteps = generateNextSteps(
    diagnosticHypotheses,
    accountMetrics,
    campaignBreakdown,
    currentClassified
  );

  // Resumo executivo
  const executiveSummary = buildExecutiveSummary(
    accountMetrics,
    previousMonthMetrics,
    campaignBreakdown,
    diagnosticHypotheses
  );

  const report: MonthlyReport = {
    month: monthLabel,
    generatedAt: new Date().toISOString(),
    period: 'monthly',
    accountMetrics,
    previousMonthMetrics,
    variation,
    primaryIndicators,
    secondaryIndicators,
    weeklyTrend,
    campaignBreakdown,
    bestCreatives,
    worstCreatives,
    diagnosticHypotheses,
    nextSteps,
    executiveSummary,
  };

  // Salvar
  const dir = path.resolve('output/reports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const jsonPath = path.join(dir, `monthly-${monthLabel}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));

  const mdPath = path.join(dir, `monthly-${monthLabel}.md`);
  fs.writeFileSync(mdPath, formatMonthlyMarkdown(report));

  console.log(`[Report] Relatorio mensal salvo: ${jsonPath}`);
  return report;
}

// ====== Indicadores ======

function classifyIndicatorStatus(variation: number, invertedBetter: boolean = false): string {
  const threshold = invertedBetter ? -variation : variation;
  if (threshold > 10) return 'excellent';
  if (threshold > 0) return 'good';
  if (threshold > -10) return 'attention';
  return 'critical';
}

function buildPrimaryIndicators(metrics: MetricsSummary, variation: Partial<MetricsSummary>) {
  return {
    roas: {
      value: metrics.roas,
      variation: variation.roas || 0,
      status: classifyIndicatorStatus(variation.roas || 0),
    },
    cpa: {
      value: metrics.cpa,
      variation: variation.cpa || 0,
      status: classifyIndicatorStatus(variation.cpa || 0, true), // CPA menor = melhor
    },
    conversions: {
      value: metrics.conversions,
      variation: variation.conversions || 0,
      status: classifyIndicatorStatus(variation.conversions || 0),
    },
  };
}

function buildSecondaryIndicators(metrics: MetricsSummary, variation: Partial<MetricsSummary>) {
  return {
    ctr: {
      value: metrics.ctr,
      variation: variation.ctr || 0,
      status: classifyIndicatorStatus(variation.ctr || 0),
    },
    cpc: {
      value: metrics.cpc,
      variation: variation.cpc || 0,
      status: classifyIndicatorStatus(variation.cpc || 0, true),
    },
    cpm: {
      value: metrics.cpm,
      variation: variation.cpm || 0,
      status: classifyIndicatorStatus(variation.cpm || 0, true),
    },
    frequency: {
      value: metrics.frequency,
      variation: 0,
      status: metrics.frequency > 3.0 ? 'critical' : metrics.frequency > 2.5 ? 'attention' : 'good',
    },
    reach: {
      value: metrics.reach,
      variation: variation.reach || 0,
      status: classifyIndicatorStatus(variation.reach || 0),
    },
    impressions: {
      value: metrics.impressions,
      variation: variation.impressions || 0,
      status: classifyIndicatorStatus(variation.impressions || 0),
    },
  };
}

// ====== Ranking de Criativos ======

function buildCreativeRanking(
  performances: AdPerformance[],
  type: 'best' | 'worst',
  limit: number
): CreativeRanking[] {
  const sorted = [...performances].sort((a, b) =>
    type === 'best' ? b.roas - a.roas : a.roas - b.roas
  );

  return sorted.slice(0, limit).map((p) => ({
    id: p.adId,
    name: p.adName,
    roas: p.roas,
    ctr: p.ctr,
    cpa: p.cpa,
    impressions: p.impressions,
    conversions: p.conversions,
    spend: p.spend,
  }));
}

// ====== Diagnostico ======

function generateDiagnosticHypotheses(
  current: MetricsSummary,
  previous: MetricsSummary,
  variation: Partial<MetricsSummary>,
  weeklyTrend: { week: string; metrics: MetricsSummary }[],
  campaigns: CampaignSummary[],
  performances: AdPerformance[]
): DiagnosticHypothesis[] {
  const hypotheses: DiagnosticHypothesis[] = [];
  const targetRoas = META_CONFIG.performanceTargets.targetRoas;
  const targetCpa = META_CONFIG.performanceTargets.targetCpa;

  // 1. ROAS abaixo da meta
  if (current.roas < targetRoas) {
    hypotheses.push({
      severity: 'critical',
      area: 'ROAS',
      hypothesis: 'O retorno sobre investimento esta abaixo da meta definida',
      evidence: `ROAS atual: ${current.roas.toFixed(2)} | Meta: ${targetRoas.toFixed(2)} | Deficit: ${((1 - current.roas / targetRoas) * 100).toFixed(1)}%`,
      suggestedAction: 'Revisar segmentacao de publico e realocar budget para campanhas com melhor performance',
    });
  }

  // 2. CPA acima da meta
  if (current.cpa > targetCpa) {
    hypotheses.push({
      severity: 'critical',
      area: 'CPA',
      hypothesis: 'O custo por aquisicao esta acima do limite aceitavel',
      evidence: `CPA atual: R$ ${(current.cpa / 100).toFixed(2)} | Meta: R$ ${(targetCpa / 100).toFixed(2)} | Excesso: ${(((current.cpa - targetCpa) / targetCpa) * 100).toFixed(1)}%`,
      suggestedAction: 'Pausar campanhas com CPA muito alto e concentrar verba nas mais eficientes',
    });
  }

  // 3. CTR em queda
  if ((variation.ctr || 0) < -10) {
    hypotheses.push({
      severity: 'warning',
      area: 'CTR',
      hypothesis: 'Queda significativa no CTR pode indicar fadiga criativa ou saturacao de audiencia',
      evidence: `CTR caiu ${Math.abs(variation.ctr || 0).toFixed(1)}% em relacao ao mes anterior (${previous.ctr.toFixed(2)}% → ${current.ctr.toFixed(2)}%)`,
      suggestedAction: 'Renovar criativos com novas abordagens visuais e copys. Testar novos angulos de comunicacao',
    });
  }

  // 4. Frequencia alta
  if (current.frequency > 3.0) {
    hypotheses.push({
      severity: 'warning',
      area: 'Frequencia',
      hypothesis: 'Frequencia elevada sugere que o publico esta vendo os mesmos anuncios repetidamente',
      evidence: `Frequencia media: ${current.frequency.toFixed(1)} (limite recomendado: 3.0)`,
      suggestedAction: 'Expandir o publico-alvo ou criar novos conjuntos de anuncios para rotacionar criativos',
    });
  }

  // 5. Tendencia semanal de queda
  if (weeklyTrend.length >= 3) {
    const lastWeeks = weeklyTrend.slice(-3);
    const roasDecline = lastWeeks.every((w, i) =>
      i === 0 || w.metrics.roas < lastWeeks[i - 1].metrics.roas
    );
    if (roasDecline && lastWeeks.length >= 2) {
      hypotheses.push({
        severity: 'warning',
        area: 'Tendencia',
        hypothesis: 'ROAS em queda consistente nas ultimas semanas — possivel saturacao ou aumento de concorrencia',
        evidence: `ROAS semanal: ${lastWeeks.map((w) => w.metrics.roas.toFixed(2)).join(' → ')}`,
        suggestedAction: 'Analisar se concorrentes aumentaram investimento no mesmo publico. Considerar testar novos segmentos',
      });
    }
  }

  // 6. Campanhas criticas
  const criticalCampaigns = campaigns.filter((c) => c.classification === 'critical');
  if (criticalCampaigns.length > 0) {
    const totalWasted = criticalCampaigns.reduce((sum, c) => sum + c.metrics.spend, 0);
    hypotheses.push({
      severity: 'critical',
      area: 'Campanhas',
      hypothesis: `${criticalCampaigns.length} campanha(s) com performance critica estao consumindo verba sem retorno adequado`,
      evidence: `Campanhas criticas: ${criticalCampaigns.map((c) => c.campaignName).join(', ')} | Gasto combinado: R$ ${(totalWasted / 100).toFixed(2)}`,
      suggestedAction: 'Pausar campanhas criticas imediatamente e redistribuir verba para campanhas com melhor ROAS',
    });
  }

  // 7. Muitos ads com ROAS zero
  const zeroRoasAds = performances.filter((p) => p.roas === 0 && p.spend > 0);
  if (zeroRoasAds.length > performances.length * 0.3 && zeroRoasAds.length > 0) {
    const wastedSpend = zeroRoasAds.reduce((sum, p) => sum + p.spend, 0);
    hypotheses.push({
      severity: 'warning',
      area: 'Criativos',
      hypothesis: 'Grande percentual de criativos com gasto mas sem conversao',
      evidence: `${zeroRoasAds.length} de ${performances.length} ads (${((zeroRoasAds.length / performances.length) * 100).toFixed(0)}%) tem ROAS zero | Gasto desperdicado: R$ ${(wastedSpend / 100).toFixed(2)}`,
      suggestedAction: 'Revisar a qualidade dos criativos e a relevancia do publico-alvo para cada ad',
    });
  }

  // 8. CPM alto (custo de impressao)
  if (current.cpm > previous.cpm * 1.2 && previous.cpm > 0) {
    hypotheses.push({
      severity: 'info',
      area: 'CPM',
      hypothesis: 'Custo por mil impressoes subiu — possivel aumento de concorrencia no leilao',
      evidence: `CPM subiu de R$ ${(previous.cpm / 100).toFixed(2)} para R$ ${(current.cpm / 100).toFixed(2)} (+${(((current.cpm - previous.cpm) / previous.cpm) * 100).toFixed(1)}%)`,
      suggestedAction: 'Avaliar se novos concorrentes entraram no leilao. Considerar horarios alternativos de veiculacao',
    });
  }

  // Se tudo estiver bem
  if (hypotheses.length === 0) {
    hypotheses.push({
      severity: 'info',
      area: 'Geral',
      hypothesis: 'Nenhum problema significativo identificado neste periodo',
      evidence: 'Todos os indicadores dentro das metas ou sem dados suficientes para analise',
      suggestedAction: 'Manter a estrategia atual e continuar monitorando',
    });
  }

  return hypotheses;
}

// ====== Proximos Passos ======

function generateNextSteps(
  hypotheses: DiagnosticHypothesis[],
  metrics: MetricsSummary,
  campaigns: CampaignSummary[],
  performances: AdPerformance[]
): NextStep[] {
  const steps: NextStep[] = [];
  const targetRoas = META_CONFIG.performanceTargets.targetRoas;

  // Baseado nas hipoteses criticas
  const criticalHypotheses = hypotheses.filter((h) => h.severity === 'critical');
  const warningHypotheses = hypotheses.filter((h) => h.severity === 'warning');

  if (criticalHypotheses.some((h) => h.area === 'Campanhas')) {
    const criticalCampaigns = campaigns.filter((c) => c.classification === 'critical');
    steps.push({
      priority: 'alta',
      action: `Pausar ${criticalCampaigns.length} campanha(s) critica(s) e redistribuir verba`,
      reason: 'Campanhas com ROAS critico estao desperdicando budget sem retorno',
      deadline: 'Imediato',
    });
  }

  if (criticalHypotheses.some((h) => h.area === 'CPA')) {
    steps.push({
      priority: 'alta',
      action: 'Revisar segmentacao e otimizar publicos das campanhas ativas',
      reason: 'CPA acima da meta indica que estamos pagando caro demais por conversao',
      deadline: 'Proximos 3 dias',
    });
  }

  if (warningHypotheses.some((h) => h.area === 'CTR' || h.area === 'Frequencia')) {
    steps.push({
      priority: 'alta',
      action: 'Solicitar novos criativos ao time de marketing para rotacao',
      reason: 'Sinais de fadiga criativa detectados (CTR em queda e/ou frequencia alta)',
      deadline: 'Proxima semana',
    });
  }

  // Criativos com ROAS zero
  const zeroRoasCount = performances.filter((p) => p.roas === 0 && p.spend > 0).length;
  if (zeroRoasCount > 2) {
    steps.push({
      priority: 'media',
      action: `Pausar ${zeroRoasCount} criativos sem conversao e testar variantes dos melhores performers`,
      reason: 'Criativos sem retorno consomem budget que poderia estar nos melhores ads',
      deadline: 'Proximos 5 dias',
    });
  }

  // Campanhas boas para escalar
  const excellentCampaigns = campaigns.filter((c) => c.classification === 'excellent');
  if (excellentCampaigns.length > 0) {
    steps.push({
      priority: 'media',
      action: `Aumentar budget em 10-15% nas ${excellentCampaigns.length} campanha(s) com performance excelente`,
      reason: 'Campanhas com ROAS acima da meta tem espaco para escalar',
      deadline: 'Proxima semana',
    });
  }

  // Teste A/B
  if (metrics.roas < targetRoas || warningHypotheses.length > 0) {
    steps.push({
      priority: 'media',
      action: 'Criar testes A/B com novos angulos de copy e formatos visuais',
      reason: 'Testar novas abordagens para encontrar combinacoes mais eficientes',
      deadline: 'Proximo mes',
    });
  }

  // Revisao de publico
  steps.push({
    priority: 'baixa',
    action: 'Analisar dados demograficos e ajustar segmentacao com base nos resultados deste mes',
    reason: 'Refinamento continuo do ICP com base em dados reais de performance',
    deadline: 'Proximo mes',
  });

  return steps;
}

// ====== Helpers ======

function buildWeeklyTrend(
  performances: AdPerformance[],
  start: Date,
  end: Date
): { week: string; metrics: MetricsSummary }[] {
  const weeks: { week: string; metrics: MetricsSummary }[] = [];
  const current = new Date(start);
  let weekNum = 1;

  while (current < end) {
    const weekEnd = new Date(current);
    weekEnd.setDate(weekEnd.getDate() + 7);
    if (weekEnd > end) weekEnd.setTime(end.getTime());

    const fmtDate = (d: Date) => d.toISOString().split('T')[0];
    const weekPerf = performances.filter(
      (p) => p.dateStart >= fmtDate(current) && p.dateStart <= fmtDate(weekEnd)
    );

    weeks.push({
      week: `Semana ${weekNum}`,
      metrics: aggregateMetrics(weekPerf),
    });

    current.setDate(current.getDate() + 7);
    weekNum++;
  }

  return weeks;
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

function buildExecutiveSummary(
  current: MetricsSummary,
  previous: MetricsSummary,
  campaigns: CampaignSummary[],
  hypotheses: DiagnosticHypothesis[]
): string {
  const roasDirection = current.roas > previous.roas ? 'subiu' : 'caiu';
  const criticalCount = hypotheses.filter((h) => h.severity === 'critical').length;

  const parts = [
    `Gasto total: R$ ${(current.spend / 100).toFixed(2)}.`,
    `ROAS ${roasDirection} de ${previous.roas.toFixed(2)} para ${current.roas.toFixed(2)}.`,
    `${current.conversions} conversoes no mes.`,
  ];

  const excellent = campaigns.filter((c) => c.classification === 'excellent').length;
  if (excellent > 0) parts.push(`${excellent} campanha(s) com performance excelente.`);

  const critical = campaigns.filter((c) => c.classification === 'critical').length;
  if (critical > 0) parts.push(`${critical} campanha(s) critica(s) precisam atencao.`);

  if (criticalCount > 0) {
    parts.push(`Diagnostico identificou ${criticalCount} problema(s) critico(s).`);
  }

  return parts.filter(Boolean).join(' ');
}

function formatMonthlyMarkdown(report: MonthlyReport): string {
  const m = report.accountMetrics;
  const v = report.variation;
  const arrow = (val: number | undefined) => !val ? '' : val > 0 ? `↑ ${val.toFixed(1)}%` : `↓ ${Math.abs(val).toFixed(1)}%`;

  let md = `# Relatorio Mensal FED Market - ${report.month}\n\n`;
  md += `> ${report.executiveSummary}\n\n`;

  // Indicadores Primarios
  md += `## Indicadores Primarios\n`;
  md += `| Indicador | Valor | Variacao | Status |\n|---|---|---|---|\n`;
  md += `| ROAS | ${report.primaryIndicators.roas.value.toFixed(2)} | ${arrow(report.primaryIndicators.roas.variation)} | ${report.primaryIndicators.roas.status} |\n`;
  md += `| CPA | R$ ${(report.primaryIndicators.cpa.value / 100).toFixed(2)} | ${arrow(report.primaryIndicators.cpa.variation)} | ${report.primaryIndicators.cpa.status} |\n`;
  md += `| Conversoes | ${report.primaryIndicators.conversions.value} | ${arrow(report.primaryIndicators.conversions.variation)} | ${report.primaryIndicators.conversions.status} |\n\n`;

  // Indicadores Secundarios
  md += `## Indicadores Secundarios\n`;
  md += `| Indicador | Valor | Variacao | Status |\n|---|---|---|---|\n`;
  md += `| CTR | ${report.secondaryIndicators.ctr.value.toFixed(2)}% | ${arrow(report.secondaryIndicators.ctr.variation)} | ${report.secondaryIndicators.ctr.status} |\n`;
  md += `| CPC | R$ ${(report.secondaryIndicators.cpc.value / 100).toFixed(2)} | ${arrow(report.secondaryIndicators.cpc.variation)} | ${report.secondaryIndicators.cpc.status} |\n`;
  md += `| CPM | R$ ${(report.secondaryIndicators.cpm.value / 100).toFixed(2)} | ${arrow(report.secondaryIndicators.cpm.variation)} | ${report.secondaryIndicators.cpm.status} |\n`;
  md += `| Frequencia | ${report.secondaryIndicators.frequency.value.toFixed(1)} | - | ${report.secondaryIndicators.frequency.status} |\n`;
  md += `| Alcance | ${report.secondaryIndicators.reach.value.toLocaleString()} | ${arrow(report.secondaryIndicators.reach.variation)} | ${report.secondaryIndicators.reach.status} |\n`;
  md += `| Impressoes | ${report.secondaryIndicators.impressions.value.toLocaleString()} | ${arrow(report.secondaryIndicators.impressions.variation)} | ${report.secondaryIndicators.impressions.status} |\n\n`;

  // Metricas gerais
  md += `## Metricas Gerais (vs mes anterior)\n`;
  md += `| Metrica | Valor | Variacao |\n|---|---|---|\n`;
  md += `| Gasto | R$ ${(m.spend / 100).toFixed(2)} | ${arrow(v.spend)} |\n`;
  md += `| Impressoes | ${m.impressions.toLocaleString()} | ${arrow(v.impressions)} |\n`;
  md += `| Alcance | ${m.reach.toLocaleString()} | ${arrow(v.reach)} |\n`;
  md += `| CTR | ${m.ctr.toFixed(2)}% | ${arrow(v.ctr)} |\n`;
  md += `| Conversoes | ${m.conversions} | ${arrow(v.conversions)} |\n`;
  md += `| CPA | R$ ${(m.cpa / 100).toFixed(2)} | ${arrow(v.cpa)} |\n`;
  md += `| ROAS | ${m.roas.toFixed(2)} | ${arrow(v.roas)} |\n\n`;

  // Tendencia semanal
  md += `## Tendencia Semanal\n`;
  md += `| Semana | Gasto | ROAS | Conversoes |\n|---|---|---|---|\n`;
  for (const w of report.weeklyTrend) {
    md += `| ${w.week} | R$ ${(w.metrics.spend / 100).toFixed(2)} | ${w.metrics.roas.toFixed(2)} | ${w.metrics.conversions} |\n`;
  }
  md += '\n';

  // Top criativos
  if (report.bestCreatives.length > 0) {
    md += `## Top Criativos (Melhores)\n`;
    md += `| Nome | ROAS | CTR | Conversoes | Impressoes |\n|---|---|---|---|---|\n`;
    for (const c of report.bestCreatives) {
      md += `| ${c.name} | ${c.roas.toFixed(2)} | ${c.ctr.toFixed(2)}% | ${c.conversions} | ${c.impressions.toLocaleString()} |\n`;
    }
    md += '\n';
  }

  if (report.worstCreatives.length > 0) {
    md += `## Criativos com Baixa Performance\n`;
    md += `| Nome | ROAS | CTR | Gasto | Conversoes |\n|---|---|---|---|---|\n`;
    for (const c of report.worstCreatives) {
      md += `| ${c.name} | ${c.roas.toFixed(2)} | ${c.ctr.toFixed(2)}% | R$ ${(c.spend / 100).toFixed(2)} | ${c.conversions} |\n`;
    }
    md += '\n';
  }

  // Diagnostico
  md += `## Diagnostico - Hipoteses de Problemas\n\n`;
  for (const h of report.diagnosticHypotheses) {
    const icon = h.severity === 'critical' ? '🔴' : h.severity === 'warning' ? '🟡' : '🔵';
    md += `### ${icon} [${h.area}] ${h.hypothesis}\n`;
    md += `- **Evidencia:** ${h.evidence}\n`;
    md += `- **Acao sugerida:** ${h.suggestedAction}\n\n`;
  }

  // Proximos passos
  md += `## Proximos Passos\n\n`;
  for (const step of report.nextSteps) {
    const icon = step.priority === 'alta' ? '🔴' : step.priority === 'media' ? '🟡' : '🟢';
    md += `${icon} **[${step.priority.toUpperCase()}]** ${step.action}\n`;
    md += `   - Motivo: ${step.reason}\n`;
    md += `   - Prazo: ${step.deadline}\n\n`;
  }

  md += `---\n*Relatorio gerado automaticamente em: ${report.generatedAt}*\n`;
  return md;
}
