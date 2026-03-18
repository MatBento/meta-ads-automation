import dotenv from 'dotenv';
dotenv.config();

export const META_CONFIG = {
  // Versao da Graph API
  apiVersion: 'v21.0',
  baseUrl: 'https://graph.facebook.com',

  // Credenciais (carregadas do .env)
  adAccountId: process.env.META_AD_ACCOUNT_ID || '',
  businessId: process.env.META_BUSINESS_ID || '',
  accessToken: process.env.META_ACCESS_TOKEN || '',

  // Rate limiting
  rateLimiting: {
    maxRequestsPerMinute: 200,
    delayBetweenRequests: 500, // ms
    retryAttempts: 3,
    retryDelay: 5000, // ms
  },

  // Configuracoes de campanha
  campaign: {
    dailyBudget: parseInt(process.env.DAILY_BUDGET || '5000', 10), // centavos
    currency: process.env.CURRENCY || 'BRL',
    objective: process.env.CAMPAIGN_OBJECTIVE || 'OUTCOME_SALES',
    bidStrategy: 'LOWEST_COST_WITHOUT_CAP',
    status: 'PAUSED' as const, // Sempre cria como PAUSED para revisao
  },

  // Metas de performance (para regras de otimizacao)
  performanceTargets: {
    targetRoas: parseFloat(process.env.TARGET_ROAS || '3.0'),
    targetCpa: parseInt(process.env.TARGET_CPA || '2000', 10), // centavos
  },

  // Endpoints da API
  endpoints: {
    campaigns: (accountId: string) => `/${accountId}/campaigns`,
    adSets: (accountId: string) => `/${accountId}/adsets`,
    ads: (accountId: string) => `/${accountId}/ads`,
    adCreatives: (accountId: string) => `/${accountId}/adcreatives`,
    adImages: (accountId: string) => `/${accountId}/adimages`,
    insights: (objectId: string) => `/${objectId}/insights`,
  },

  // Campos de insights para relatorios
  insightFields: [
    'spend',
    'impressions',
    'reach',
    'clicks',
    'ctr',
    'cpc',
    'cpm',
    'conversions',
    'cost_per_action_type',
    'actions',
    'frequency',
    'purchase_roas',
  ],
} as const;

// Validacao de credenciais
export function validateCredentials(): { valid: boolean; missing: string[] } {
  const missing: string[] = [];

  if (!META_CONFIG.adAccountId) missing.push('META_AD_ACCOUNT_ID');
  if (!META_CONFIG.businessId) missing.push('META_BUSINESS_ID');
  if (!META_CONFIG.accessToken) missing.push('META_ACCESS_TOKEN');

  return {
    valid: missing.length === 0,
    missing,
  };
}
