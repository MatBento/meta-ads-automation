import { metaApi } from '../core/meta-api';
import { META_CONFIG } from '../../config/meta-config';
import { getTargetingForPersona } from '../../config/icp-definition';
import type { Persona } from '../creative/types';

export interface AdSetResult {
  id: string;
  name: string;
  personaId: string;
}

/**
 * Cria ad sets agrupados por persona, cada um com targeting especifico.
 * Cada persona vira um ad set separado na campanha.
 */
export async function createAdSetForPersona(
  campaignId: string,
  persona: Persona,
  options: {
    dailyBudget?: number;
    optimizationGoal?: string;
    billingEvent?: string;
  } = {}
): Promise<AdSetResult> {
  const adSetName = `AdSet - ${persona.name} (${persona.id})`;
  const targeting = getTargetingForPersona(persona);

  // Alinhar billing_event e optimization_goal com o objetivo da campanha
  const objective = META_CONFIG.campaign.objective;
  const defaultBillingEvent = objective === 'OUTCOME_SALES' || objective === 'CONVERSIONS'
    ? 'IMPRESSIONS'
    : 'IMPRESSIONS';
  const defaultOptGoal = objective === 'OUTCOME_SALES' || objective === 'CONVERSIONS'
    ? 'OFFSITE_CONVERSIONS'
    : objective === 'OUTCOME_TRAFFIC' || objective === 'LINK_CLICKS'
    ? 'LINK_CLICKS'
    : 'OFFSITE_CONVERSIONS';

  const params = {
    name: adSetName,
    campaign_id: campaignId,
    targeting,
    billing_event: options.billingEvent || defaultBillingEvent,
    optimization_goal: options.optimizationGoal || defaultOptGoal,
    status: META_CONFIG.campaign.status, // PAUSED
    daily_budget: options.dailyBudget,
  };

  console.log(`[AdSet] Criando ad set para persona: ${persona.name}`);
  console.log(`[AdSet] Idade: ${persona.ageRange.min}-${persona.ageRange.max}`);
  console.log(`[AdSet] Interesses: ${persona.interests.slice(0, 3).join(', ')}`);

  const response = await metaApi.createAdSet(params);

  if (response.error) {
    throw new Error(`Erro ao criar ad set: ${response.error.message}`);
  }

  const adSetId = (response as Record<string, unknown>).id as string;

  console.log(`[AdSet] Ad set criado! ID: ${adSetId}`);

  return {
    id: adSetId,
    name: adSetName,
    personaId: persona.id,
  };
}

/**
 * Cria ad sets para todas as personas de uma vez
 */
export async function createAdSetsForAllPersonas(
  campaignId: string,
  personas: Persona[]
): Promise<AdSetResult[]> {
  const results: AdSetResult[] = [];

  for (const persona of personas) {
    const result = await createAdSetForPersona(campaignId, persona);
    results.push(result);
  }

  console.log(`[AdSet] ${results.length} ad sets criados com sucesso!`);
  return results;
}

/**
 * Atualiza o status de um ad set
 */
export async function updateAdSetStatus(
  adSetId: string,
  status: 'ACTIVE' | 'PAUSED'
): Promise<void> {
  await metaApi.updateAdSet(adSetId, { status });
  console.log(`[AdSet] ${adSetId} atualizado para ${status}`);
}
