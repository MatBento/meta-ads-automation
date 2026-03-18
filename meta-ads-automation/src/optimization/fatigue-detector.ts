import { fetchDailyPerformance } from './monitor';
import { FATIGUE_THRESHOLDS } from '../../config/optimization-rules';
import type { AdPerformance } from '../creative/types';

export interface FatigueResult {
  adId: string;
  adName: string;
  currentFrequency: number;
  currentCtr: number;
  previousCtr: number;
  ctrDeclinePercent: number;
  fatigueType: 'high_frequency' | 'ctr_decline' | 'both';
  severity: 'warning' | 'critical';
}

/**
 * Detecta fadiga criativa analisando frequencia e queda de CTR.
 *
 * Criterios:
 * - Frequencia > 3.0 → audiencia ja viu o ad muitas vezes
 * - CTR caindo > 15% em 3 dias → engajamento despencando
 * - Ambos juntos → fadiga critica
 */
export async function detectFatigue(): Promise<FatigueResult[]> {
  console.log('[Fatigue] Analisando fadiga criativa...');

  // Puxar performance dos ultimos 7 dias e dos 7 dias anteriores
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const fourteenDaysAgo = new Date(today);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

  const fmt = (d: Date) => d.toISOString().split('T')[0];

  const [currentPerf, previousPerf] = await Promise.all([
    fetchDailyPerformance({
      timeRange: { since: fmt(sevenDaysAgo), until: fmt(today) },
      level: 'ad',
    }),
    fetchDailyPerformance({
      timeRange: { since: fmt(fourteenDaysAgo), until: fmt(sevenDaysAgo) },
      level: 'ad',
    }),
  ]);

  // Agregar por adId (media dos dias)
  const currentAgg = aggregateByAd(currentPerf);
  const previousAgg = aggregateByAd(previousPerf);

  const results: FatigueResult[] = [];

  for (const [adId, curr] of currentAgg.entries()) {
    const prev = previousAgg.get(adId);
    const highFrequency = curr.frequency > FATIGUE_THRESHOLDS.maxFrequency;

    let ctrDecline = 0;
    if (prev && prev.ctr > 0) {
      ctrDecline = ((prev.ctr - curr.ctr) / prev.ctr) * 100;
    }
    const ctrFalling = ctrDecline > FATIGUE_THRESHOLDS.ctrDeclinePercent;

    if (highFrequency || ctrFalling) {
      const fatigueType = highFrequency && ctrFalling
        ? 'both'
        : highFrequency
        ? 'high_frequency'
        : 'ctr_decline';

      results.push({
        adId,
        adName: curr.adName,
        currentFrequency: curr.frequency,
        currentCtr: curr.ctr,
        previousCtr: prev?.ctr || 0,
        ctrDeclinePercent: Math.round(ctrDecline * 100) / 100,
        fatigueType,
        severity: fatigueType === 'both' ? 'critical' : 'warning',
      });
    }
  }

  console.log(`[Fatigue] ${results.length} ads com fadiga detectada`);
  return results;
}

/**
 * Agrega metricas por adId calculando medias.
 */
function aggregateByAd(
  performances: AdPerformance[]
): Map<string, AdPerformance & { count: number }> {
  const map = new Map<string, AdPerformance & { count: number }>();

  for (const p of performances) {
    const existing = map.get(p.adId);
    if (existing) {
      existing.spend += p.spend;
      existing.impressions += p.impressions;
      existing.reach += p.reach;
      existing.clicks += p.clicks;
      existing.conversions += p.conversions;
      // Media ponderada da frequencia pelo numero de entradas
      existing.frequency = ((existing.frequency * existing.count) + p.frequency) / (existing.count + 1);
      existing.ctr = existing.impressions > 0 ? (existing.clicks / existing.impressions) * 100 : 0;
      existing.count++;
    } else {
      map.set(p.adId, { ...p, count: 1 });
    }
  }

  return map;
}

/**
 * Marca ads com fadiga no array de performance (usado pelo optimizer).
 */
export async function markFatiguedAds(
  performances: AdPerformance[]
): Promise<AdPerformance[]> {
  const fatigued = await detectFatigue();
  const fatiguedIds = new Set(fatigued.map((f) => f.adId));

  return performances.map((p) => ({
    ...p,
    fatigueDetected: fatiguedIds.has(p.adId),
  }));
}
