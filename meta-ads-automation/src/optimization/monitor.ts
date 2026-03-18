import { metaApi } from '../core/meta-api';
import { META_CONFIG } from '../../config/meta-config';
import type { AdPerformance } from '../creative/types';

/**
 * Puxa metricas de performance de todas as campanhas/ads ativas.
 */
export async function fetchDailyPerformance(
  options: {
    datePreset?: string;
    timeRange?: { since: string; until: string };
    level?: 'ad' | 'adset' | 'campaign';
  } = {}
): Promise<AdPerformance[]> {
  const level = options.level || 'ad';

  console.log(`[Monitor] Puxando metricas (nivel: ${level})...`);

  const response = await metaApi.getAccountInsights({
    fields: [...META_CONFIG.insightFields],
    date_preset: options.datePreset || 'last_7d',
    time_range: options.timeRange,
    level,
    time_increment: 1, // Dados por dia
  });

  if (response.error) {
    throw new Error(`Erro ao puxar insights: ${response.error.message}`);
  }

  const rawData = response.data || [];

  const performances: AdPerformance[] = rawData.map((item: Record<string, unknown>) => {
    const actions = (item.actions as Array<{ action_type: string; value: string }>) || [];
    const costPerAction =
      (item.cost_per_action_type as Array<{ action_type: string; value: string }>) || [];
    const purchaseRoas =
      (item.purchase_roas as Array<{ action_type: string; value: string }>) || [];

    const conversions = actions.find((a) => a.action_type === 'offsite_conversion.fb_pixel_purchase');
    const cpa = costPerAction.find(
      (a) => a.action_type === 'offsite_conversion.fb_pixel_purchase'
    );
    const roas = purchaseRoas.find((a) => a.action_type === 'omni_purchase');

    return {
      adId: (item.ad_id as string) || (item.adset_id as string) || (item.campaign_id as string) || '',
      adName: (item.ad_name as string) || (item.adset_name as string) || (item.campaign_name as string) || '',
      campaignId: (item.campaign_id as string) || '',
      adSetId: (item.adset_id as string) || '',
      creativeId: '',
      spend: parseFloat((item.spend as string) || '0'),
      impressions: parseInt((item.impressions as string) || '0', 10),
      reach: parseInt((item.reach as string) || '0', 10),
      clicks: parseInt((item.clicks as string) || '0', 10),
      ctr: parseFloat((item.ctr as string) || '0'),
      cpc: parseFloat((item.cpc as string) || '0'),
      cpm: parseFloat((item.cpm as string) || '0'),
      conversions: conversions ? parseInt(conversions.value, 10) : 0,
      cpa: cpa ? parseFloat(cpa.value) : 0,
      roas: roas ? parseFloat(roas.value) : 0,
      frequency: parseFloat((item.frequency as string) || '0'),
      dateStart: (item.date_start as string) || '',
      dateStop: (item.date_stop as string) || '',
    };
  });

  console.log(`[Monitor] ${performances.length} registros de performance obtidos`);

  return performances;
}

/**
 * Classifica cada ad com base na performance
 */
export function classifyPerformance(
  performances: AdPerformance[],
  targetRoas: number = META_CONFIG.performanceTargets.targetRoas
): AdPerformance[] {
  return performances.map((perf) => {
    let classification: AdPerformance['classification'];

    if (perf.roas >= targetRoas * 1.5) {
      classification = 'excellent';
    } else if (perf.roas >= targetRoas) {
      classification = 'good';
    } else if (perf.roas >= targetRoas * 0.5) {
      classification = 'attention';
    } else {
      classification = 'critical';
    }

    return { ...perf, classification };
  });
}

/**
 * Calcula variacao percentual em relacao a um periodo anterior
 */
export function calculateVariation(
  current: AdPerformance[],
  previous: AdPerformance[]
): Map<string, Record<string, number>> {
  const variations = new Map<string, Record<string, number>>();

  const prevMap = new Map<string, AdPerformance>();
  for (const p of previous) {
    prevMap.set(p.adId, p);
  }

  for (const curr of current) {
    const prev = prevMap.get(curr.adId);
    if (!prev) continue;

    const calcVar = (c: number, p: number) => (p === 0 ? 0 : ((c - p) / p) * 100);

    variations.set(curr.adId, {
      spend: calcVar(curr.spend, prev.spend),
      impressions: calcVar(curr.impressions, prev.impressions),
      clicks: calcVar(curr.clicks, prev.clicks),
      ctr: calcVar(curr.ctr, prev.ctr),
      conversions: calcVar(curr.conversions, prev.conversions),
      cpa: calcVar(curr.cpa, prev.cpa),
      roas: calcVar(curr.roas, prev.roas),
    });
  }

  return variations;
}
