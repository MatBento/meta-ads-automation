import type { AdPerformance } from '../creative/types';
import type { MetricsSummary, CampaignSummary } from './report-types';
import { META_CONFIG } from '../../config/meta-config';

/**
 * Agrega metricas de um conjunto de performances.
 *
 * ROAS: Usa media ponderada pelo spend (valor vindo da Meta API via purchase_roas).
 * Se nenhum ad tem ROAS da API, retorna 0.
 *
 * Essa funcao e a unica fonte de verdade para calculo de metricas agregadas.
 */
export function aggregateMetrics(performances: AdPerformance[]): MetricsSummary {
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

  // ROAS: media ponderada pelo spend (ads com mais gasto pesam mais)
  // O ROAS ja vem calculado da Meta API (campo purchase_roas)
  let weightedRoas = 0;
  if (totals.spend > 0) {
    const totalWeightedRoas = performances.reduce((sum, p) => sum + (p.roas * p.spend), 0);
    weightedRoas = totalWeightedRoas / totals.spend;
  }

  // Frequencia: media simples (nao faz sentido ponderar por spend)
  const avgFrequency = performances.reduce((sum, p) => sum + p.frequency, 0) / performances.length;

  return {
    ...totals,
    ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
    cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
    cpm: totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : 0,
    cpa: totals.conversions > 0 ? totals.spend / totals.conversions : 0,
    roas: weightedRoas,
    frequency: avgFrequency,
  };
}

/**
 * Agrupa performances por campanha e calcula metricas + classificacao.
 */
export function buildCampaignSummaries(performances: AdPerformance[]): CampaignSummary[] {
  const campaignMap = new Map<string, AdPerformance[]>();
  for (const p of performances) {
    const existing = campaignMap.get(p.campaignId) || [];
    existing.push(p);
    campaignMap.set(p.campaignId, existing);
  }

  const target = META_CONFIG.performanceTargets.targetRoas;

  return Array.from(campaignMap.entries()).map(([campaignId, ads]) => {
    const metrics = aggregateMetrics(ads);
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
