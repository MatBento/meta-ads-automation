import { metaApi } from '../core/meta-api';
import { META_CONFIG } from '../../config/meta-config';
import { BRAND_IDENTITY } from '../../config/brand-constants';

export interface CampaignResult {
  id: string;
  name: string;
  status: string;
}

/**
 * Cria uma campanha principal no Meta Ads com Campaign Budget Optimization (CBO).
 * A campanha e criada como PAUSED para revisao antes de ativar.
 */
export async function createMainCampaign(
  options: {
    name?: string;
    objective?: string;
    dailyBudget?: number;
    specialAdCategories?: string[];
  } = {}
): Promise<CampaignResult> {
  const campaignName =
    options.name ||
    `${BRAND_IDENTITY.companyName} - Auto Campaign - ${new Date().toISOString().split('T')[0]}`;

  const dailyBudget = options.dailyBudget || META_CONFIG.campaign.dailyBudget;

  if (dailyBudget <= 0) {
    throw new Error('Budget diario deve ser positivo (em centavos)');
  }

  const params = {
    name: campaignName,
    objective: options.objective || META_CONFIG.campaign.objective,
    status: META_CONFIG.campaign.status, // Sempre PAUSED
    special_ad_categories: options.specialAdCategories || [],
    daily_budget: dailyBudget,
    bid_strategy: META_CONFIG.campaign.bidStrategy,
    currency: META_CONFIG.campaign.currency,
  };

  console.log(`[Campaign] Criando campanha: ${campaignName}`);
  console.log(`[Campaign] Objetivo: ${params.objective}`);
  console.log(`[Campaign] Budget diario: R$${(params.daily_budget / 100).toFixed(2)}`);
  console.log(`[Campaign] Status: ${params.status} (para revisao)`);

  const response = await metaApi.createCampaign(params);

  if (response.error) {
    throw new Error(`Erro ao criar campanha: ${response.error.message}`);
  }

  const campaignId = (response as Record<string, unknown>).id as string;

  console.log(`[Campaign] Campanha criada com sucesso! ID: ${campaignId}`);

  return {
    id: campaignId,
    name: campaignName,
    status: params.status,
  };
}

/**
 * Atualiza o status de uma campanha (ex: PAUSED -> ACTIVE)
 */
export async function updateCampaignStatus(
  campaignId: string,
  status: 'ACTIVE' | 'PAUSED'
): Promise<void> {
  console.log(`[Campaign] Atualizando campanha ${campaignId} para ${status}`);

  await metaApi.updateCampaign(campaignId, { status });

  console.log(`[Campaign] Status atualizado com sucesso!`);
}

/**
 * Atualiza o budget diario de uma campanha
 */
export async function updateCampaignBudget(
  campaignId: string,
  newBudgetCents: number
): Promise<void> {
  console.log(
    `[Campaign] Atualizando budget da campanha ${campaignId} para R$${(newBudgetCents / 100).toFixed(2)}`
  );

  await metaApi.updateCampaign(campaignId, { daily_budget: newBudgetCents });

  console.log(`[Campaign] Budget atualizado com sucesso!`);
}
