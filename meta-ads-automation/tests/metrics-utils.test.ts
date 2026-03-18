import { describe, it, expect } from 'vitest';
import { aggregateMetrics } from '../src/reporting/metrics-utils';
import type { AdPerformance } from '../src/creative/types';

function makePerf(overrides: Partial<AdPerformance> = {}): AdPerformance {
  return {
    adId: 'ad_1',
    adName: 'Test Ad',
    campaignId: 'camp_1',
    adSetId: 'adset_1',
    creativeId: '',
    spend: 100,
    impressions: 1000,
    reach: 800,
    clicks: 50,
    ctr: 5.0,
    cpc: 2.0,
    cpm: 100,
    conversions: 5,
    cpa: 20,
    roas: 3.0,
    frequency: 1.5,
    dateStart: '2026-03-01',
    dateStop: '2026-03-01',
    ...overrides,
  };
}

describe('aggregateMetrics', () => {
  it('retorna zeros para array vazio', () => {
    const result = aggregateMetrics([]);
    expect(result.spend).toBe(0);
    expect(result.roas).toBe(0);
    expect(result.ctr).toBe(0);
    expect(result.frequency).toBe(0);
  });

  it('retorna metricas corretas para um unico ad', () => {
    const result = aggregateMetrics([makePerf({ spend: 200, clicks: 100, impressions: 2000, conversions: 10, roas: 4.0 })]);
    expect(result.spend).toBe(200);
    expect(result.clicks).toBe(100);
    expect(result.ctr).toBe(5.0); // (100/2000)*100
    expect(result.cpc).toBe(2.0); // 200/100
    expect(result.roas).toBe(4.0);
  });

  it('calcula ROAS como media ponderada pelo spend', () => {
    const ads = [
      makePerf({ adId: 'a1', spend: 100, roas: 2.0 }),
      makePerf({ adId: 'a2', spend: 300, roas: 6.0 }),
    ];
    const result = aggregateMetrics(ads);
    // ROAS ponderado: (100*2 + 300*6) / 400 = 2000/400 = 5.0
    expect(result.roas).toBe(5.0);
  });

  it('nao produz NaN com zero impressions', () => {
    const result = aggregateMetrics([makePerf({ impressions: 0, clicks: 0 })]);
    expect(result.ctr).toBe(0);
    expect(result.cpm).toBe(0);
    expect(Number.isNaN(result.ctr)).toBe(false);
    expect(Number.isNaN(result.cpm)).toBe(false);
  });

  it('nao produz NaN com zero clicks', () => {
    const result = aggregateMetrics([makePerf({ clicks: 0 })]);
    expect(result.cpc).toBe(0);
    expect(Number.isNaN(result.cpc)).toBe(false);
  });

  it('nao produz NaN com zero conversions', () => {
    const result = aggregateMetrics([makePerf({ conversions: 0 })]);
    expect(result.cpa).toBe(0);
    expect(Number.isNaN(result.cpa)).toBe(false);
  });

  it('nao produz NaN com zero spend', () => {
    const result = aggregateMetrics([makePerf({ spend: 0 })]);
    expect(result.roas).toBe(0);
    expect(Number.isNaN(result.roas)).toBe(false);
  });

  it('soma corretamente multiplos ads', () => {
    const ads = [
      makePerf({ adId: 'a1', spend: 100, impressions: 1000, clicks: 50, conversions: 5 }),
      makePerf({ adId: 'a2', spend: 200, impressions: 3000, clicks: 150, conversions: 10 }),
    ];
    const result = aggregateMetrics(ads);
    expect(result.spend).toBe(300);
    expect(result.impressions).toBe(4000);
    expect(result.clicks).toBe(200);
    expect(result.conversions).toBe(15);
    expect(result.ctr).toBeCloseTo(5.0, 1); // (200/4000)*100
    expect(result.cpc).toBeCloseTo(1.5, 1); // 300/200
    expect(result.cpa).toBe(20); // 300/15
  });

  it('calcula frequencia como media simples', () => {
    const ads = [
      makePerf({ adId: 'a1', frequency: 2.0 }),
      makePerf({ adId: 'a2', frequency: 4.0 }),
    ];
    const result = aggregateMetrics(ads);
    expect(result.frequency).toBe(3.0);
  });
});
