import { metaApi } from '../core/meta-api';
import { classifyPerformance, fetchDailyPerformance } from './monitor';
import { loadPendingActions } from './optimizer';
import type { AdPerformance, PendingAction } from '../creative/types';

export interface ReallocationPlan {
  fromCampaignId: string;
  fromCampaignName: string;
  fromCurrentBudget: number;
  toCampaignId: string;
  toCampaignName: string;
  toCurrentBudget: number;
  amount: number;
  reason: string;
}

/**
 * Analisa todas as campanhas e sugere realocacao de verba.
 *
 * Logica:
 * - Campanhas "critical" ou pausadas → liberam verba
 * - Campanhas "excellent" ou "good" → recebem verba proporcional ao ROAS
 *
 * NUNCA executa automaticamente — sempre gera PendingAction com approval: 'human'.
 */
export async function suggestReallocation(): Promise<{
  plans: ReallocationPlan[];
  pendingActions: PendingAction[];
}> {
  console.log('[Budget] Analisando realocacao de verba...');

  // Puxar performance por campanha
  const rawPerf = await fetchDailyPerformance({
    datePreset: 'last_7d',
    level: 'campaign',
  });
  const performances = classifyPerformance(rawPerf);

  // Buscar budgets atuais
  const campaignsResp = await metaApi.getCampaigns(['id', 'name', 'daily_budget', 'status']);
  const campaigns = (campaignsResp.data || []) as Array<Record<string, unknown>>;

  const budgetMap = new Map<string, { name: string; budget: number; status: string }>();
  for (const c of campaigns) {
    budgetMap.set(String(c.id), {
      name: String(c.name),
      budget: parseInt(String(c.daily_budget || '0'), 10),
      status: String(c.status),
    });
  }

  // Separar campanhas por classificacao
  const critical = performances.filter((p) => p.classification === 'critical');
  const excellent = performances.filter(
    (p) => p.classification === 'excellent' || p.classification === 'good'
  );

  if (critical.length === 0 || excellent.length === 0) {
    console.log('[Budget] Nenhuma realocacao necessaria');
    return { plans: [], pendingActions: [] };
  }

  // Calcular verba a realocar
  const plans: ReallocationPlan[] = [];
  let totalToReallocate = 0;

  for (const crit of critical) {
    const info = budgetMap.get(crit.campaignId);
    if (!info) continue;
    totalToReallocate += Math.round(info.budget * 0.5); // Realoca 50% do budget
  }

  // Distribuir proporcionalmente pelo ROAS dos bons performers
  const totalRoas = excellent.reduce((sum, e) => sum + e.roas, 0);

  for (const exc of excellent) {
    const proportion = totalRoas > 0 ? exc.roas / totalRoas : 1 / excellent.length;
    const amount = Math.round(totalToReallocate * proportion);

    const excInfo = budgetMap.get(exc.campaignId);
    if (!excInfo) continue;

    for (const crit of critical) {
      const critInfo = budgetMap.get(crit.campaignId);
      if (!critInfo) continue;

      plans.push({
        fromCampaignId: crit.campaignId,
        fromCampaignName: critInfo.name,
        fromCurrentBudget: critInfo.budget,
        toCampaignId: exc.campaignId,
        toCampaignName: excInfo.name,
        toCurrentBudget: excInfo.budget,
        amount,
        reason: `ROAS critico (${crit.roas.toFixed(2)}) → realocar para campanha com ROAS ${exc.roas.toFixed(2)}`,
      });
    }
  }

  // Gerar PendingActions (sempre requer aprovacao humana)
  const pendingActions: PendingAction[] = plans.map((plan, i) => ({
    id: `realloc_${Date.now()}_${i}`,
    ruleId: 'budget_reallocation',
    ruleName: 'Realocacao de verba entre campanhas',
    targetType: 'campaign' as const,
    targetId: plan.toCampaignId,
    targetName: `${plan.fromCampaignName} → ${plan.toCampaignName}`,
    action: 'increase_budget',
    actionDetail: `Mover R$${(plan.amount / 100).toFixed(2)} de "${plan.fromCampaignName}" para "${plan.toCampaignName}"`,
    reason: plan.reason,
    currentValue: plan.fromCurrentBudget,
    threshold: 0,
    approval: 'human',
    status: 'pending',
    createdAt: new Date().toISOString(),
  }));

  console.log(`[Budget] ${plans.length} realocacoes sugeridas (aguardando aprovacao)`);

  return { plans, pendingActions };
}
