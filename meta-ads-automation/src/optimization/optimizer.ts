import { metaApi } from '../core/meta-api';
import { OPTIMIZATION_RULES, BUDGET_ADJUSTMENTS } from '../../config/optimization-rules';
import type { OptimizationRule } from '../../config/optimization-rules';
import { fetchDailyPerformance, classifyPerformance } from './monitor';
import { markFatiguedAds } from './fatigue-detector';
import type { AdPerformance, PendingAction } from '../creative/types';
import fs from 'fs';
import path from 'path';

const PENDING_ACTIONS_FILE = path.resolve('data/pending-actions.json');

/**
 * Avalia uma regra contra um conjunto de performances.
 */
function evaluateRule(
  rule: OptimizationRule,
  performances: AdPerformance[]
): PendingAction[] {
  if (!rule.enabled) return [];

  const actions: PendingAction[] = [];

  for (const perf of performances) {
    const metricValue = perf[rule.condition.metric as keyof AdPerformance] as number;
    if (metricValue === undefined) continue;

    let triggered = false;

    switch (rule.condition.operator) {
      case 'lt':
        triggered = metricValue < rule.condition.value;
        break;
      case 'gt':
        triggered = metricValue > rule.condition.value;
        break;
      case 'lte':
        triggered = metricValue <= rule.condition.value;
        break;
      case 'gte':
        triggered = metricValue >= rule.condition.value;
        break;
      case 'falling_by':
        // Para falling_by, usamos o campo fatigueDetected
        triggered = perf.fatigueDetected === true;
        break;
    }

    if (triggered) {
      const targetType = rule.action.includes('campaign')
        ? 'campaign'
        : rule.action.includes('budget')
        ? 'campaign'
        : 'ad';

      actions.push({
        id: `${rule.id}_${perf.adId}_${Date.now()}`,
        ruleId: rule.id,
        ruleName: rule.name,
        targetType: targetType as 'ad' | 'adset' | 'campaign',
        targetId: targetType === 'campaign' ? perf.campaignId : perf.adId,
        targetName: perf.adName,
        action: rule.action,
        actionDetail: rule.actionDetail,
        reason: `${rule.condition.metric} = ${metricValue.toFixed(2)} (limiar: ${rule.condition.operator} ${rule.condition.value})`,
        currentValue: metricValue,
        threshold: rule.condition.value,
        approval: rule.approval,
        status: rule.approval === 'automatic' ? 'approved' : 'pending',
        createdAt: new Date().toISOString(),
      });
    }
  }

  return actions;
}

/**
 * Executa uma acao aprovada no Meta Ads.
 */
async function executeAction(action: PendingAction): Promise<boolean> {
  console.log(`[Optimizer] Executando: ${action.action} em ${action.targetId}`);

  try {
    switch (action.action) {
      case 'pause_ad':
        await metaApi.updateAd(action.targetId, { status: 'PAUSED' });
        break;
      case 'pause_campaign':
        await metaApi.updateCampaign(action.targetId, { status: 'PAUSED' });
        break;
      case 'increase_budget': {
        const factor = 1 + BUDGET_ADJUSTMENTS.increasePercent / 100;
        const campaigns = await metaApi.getCampaigns(['id', 'daily_budget']);
        const campaign = campaigns.data?.find((c) => (c as Record<string, unknown>).id === action.targetId);
        if (campaign) {
          const newBudget = Math.round(parseFloat(String((campaign as Record<string, unknown>).daily_budget)) * factor);
          await metaApi.updateCampaign(action.targetId, { daily_budget: newBudget });
        }
        break;
      }
      case 'decrease_budget': {
        const factor = 1 - BUDGET_ADJUSTMENTS.decreasePercent / 100;
        const campaigns = await metaApi.getCampaigns(['id', 'daily_budget']);
        const campaign = campaigns.data?.find((c) => (c as Record<string, unknown>).id === action.targetId);
        if (campaign) {
          const newBudget = Math.round(parseFloat(String((campaign as Record<string, unknown>).daily_budget)) * factor);
          await metaApi.updateCampaign(action.targetId, { daily_budget: newBudget });
        }
        break;
      }
      case 'flag_for_refresh':
      case 'prepare_new_creatives':
        // Estas acoes sao apenas flags, nao mudam nada no Meta
        console.log(`[Optimizer] Flag registrada: ${action.action} para ${action.targetName}`);
        break;
    }

    action.status = 'executed';
    action.executedAt = new Date().toISOString();
    return true;
  } catch (error) {
    console.error(`[Optimizer] Erro ao executar acao: ${error}`);
    return false;
  }
}

/**
 * Pipeline principal de otimizacao.
 * 1. Puxa performance
 * 2. Avalia todas as regras
 * 3. Executa acoes automaticas
 * 4. Salva acoes humanas como pendentes
 */
export async function runOptimization(options: { dryRun?: boolean } = {}): Promise<{
  executed: PendingAction[];
  pending: PendingAction[];
}> {
  const { dryRun = false } = options;
  console.log(`[Optimizer] Iniciando ciclo de otimizacao...${dryRun ? ' (DRY RUN - nenhuma acao sera executada)' : ''}`);

  // 1. Puxar performance e marcar fadiga
  const rawPerformances = await fetchDailyPerformance({
    datePreset: 'last_3d',
    level: 'ad',
  });
  const classified = classifyPerformance(rawPerformances);
  const performances = await markFatiguedAds(classified);

  // 2. Avaliar regras
  const allActions: PendingAction[] = [];
  for (const rule of OPTIMIZATION_RULES) {
    const ruleActions = evaluateRule(rule, performances);
    allActions.push(...ruleActions);
  }

  console.log(`[Optimizer] ${allActions.length} acoes identificadas`);

  // 3. Separar automaticas e humanas
  const automaticActions = allActions.filter((a) => a.approval === 'automatic');
  const humanActions = allActions.filter((a) => a.approval === 'human');

  if (dryRun) {
    console.log('[Optimizer] DRY RUN - Acoes que SERIAM executadas:');
    for (const a of automaticActions) {
      console.log(`  [AUTO] ${a.action}: ${a.targetName} (${a.reason})`);
    }
    for (const a of humanActions) {
      console.log(`  [HUMANO] ${a.ruleName}: ${a.actionDetail}`);
    }
    console.log(`[Optimizer] DRY RUN concluido: ${automaticActions.length} auto + ${humanActions.length} humanas`);
    return { executed: [], pending: humanActions };
  }

  // 4. Executar acoes automaticas
  const executed: PendingAction[] = [];
  for (const action of automaticActions) {
    const success = await executeAction(action);
    if (success) executed.push(action);
  }

  // 5. Salvar acoes pendentes
  const existingPending = loadPendingActions();
  const allPending = [...existingPending, ...humanActions];
  savePendingActions(allPending);

  console.log(`[Optimizer] ${executed.length} acoes executadas, ${humanActions.length} aguardando aprovacao`);

  return { executed, pending: humanActions };
}

/**
 * Aprova e executa uma acao pendente por ID.
 */
export async function approveAction(actionId: string): Promise<boolean> {
  const pending = loadPendingActions();
  const action = pending.find((a) => a.id === actionId);

  if (!action) {
    console.error(`[Optimizer] Acao ${actionId} nao encontrada`);
    return false;
  }

  action.status = 'approved';
  const success = await executeAction(action);

  if (success) {
    savePendingActions(pending.filter((a) => a.id !== actionId));
  }

  return success;
}

/**
 * Rejeita uma acao pendente.
 */
export function rejectAction(actionId: string): boolean {
  const pending = loadPendingActions();
  const action = pending.find((a) => a.id === actionId);

  if (!action) return false;

  action.status = 'rejected';
  savePendingActions(pending.filter((a) => a.id !== actionId));
  return true;
}

export function loadPendingActions(): PendingAction[] {
  try {
    if (fs.existsSync(PENDING_ACTIONS_FILE)) {
      return JSON.parse(fs.readFileSync(PENDING_ACTIONS_FILE, 'utf-8'));
    }
  } catch { /* empty */ }
  return [];
}

function savePendingActions(actions: PendingAction[]): void {
  const dir = path.dirname(PENDING_ACTIONS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(PENDING_ACTIONS_FILE, JSON.stringify(actions, null, 2));
}
