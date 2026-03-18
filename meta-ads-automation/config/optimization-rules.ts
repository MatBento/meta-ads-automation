/**
 * Regras de otimizacao semi-autonoma.
 *
 * Acoes AUTOMATICAS: executadas sem aprovacao humana (baixo risco).
 * Acoes HUMANAS: geram uma recomendacao que precisa de aprovacao antes de executar.
 */

export type ApprovalType = 'automatic' | 'human';
export type ActionFrequency = 'daily' | 'weekly';
export type RuleAction =
  | 'pause_ad'
  | 'pause_campaign'
  | 'increase_budget'
  | 'decrease_budget'
  | 'flag_for_refresh'
  | 'prepare_new_creatives';

export interface OptimizationRule {
  id: string;
  name: string;
  description: string;
  condition: {
    metric: string;
    operator: 'lt' | 'gt' | 'lte' | 'gte' | 'falling_by';
    value: number;
    periodDays: number; // Dias de observacao
  };
  action: RuleAction;
  actionDetail: string;
  frequency: ActionFrequency;
  approval: ApprovalType;
  enabled: boolean;
}

export const OPTIMIZATION_RULES: OptimizationRule[] = [
  // ===== ACOES AUTOMATICAS (baixo risco) =====
  {
    id: 'low_ctr_pause',
    name: 'Pausar ad com CTR baixo',
    description: 'Pausa ads com CTR abaixo de 0.5% por 3 dias consecutivos',
    condition: {
      metric: 'ctr',
      operator: 'lt',
      value: 0.5,
      periodDays: 3,
    },
    action: 'pause_ad',
    actionDetail: 'Pausar o ad automaticamente',
    frequency: 'daily',
    approval: 'automatic',
    enabled: true,
  },
  {
    id: 'high_frequency_refresh',
    name: 'Marcar criativo com fadiga',
    description: 'Marca criativos com frequencia acima de 3.5 para refresh',
    condition: {
      metric: 'frequency',
      operator: 'gt',
      value: 3.5,
      periodDays: 7,
    },
    action: 'flag_for_refresh',
    actionDetail: 'Marcar criativo para substituicao',
    frequency: 'daily',
    approval: 'automatic',
    enabled: true,
  },
  {
    id: 'ctr_declining_new_creatives',
    name: 'CTR em queda - preparar novos criativos',
    description: 'Prepara novos criativos quando CTR cai mais de 15% em 3 dias',
    condition: {
      metric: 'ctr',
      operator: 'falling_by',
      value: 15, // percentual de queda
      periodDays: 3,
    },
    action: 'prepare_new_creatives',
    actionDetail: 'Iniciar geracao de novos criativos baseados nos melhores performers',
    frequency: 'daily',
    approval: 'automatic',
    enabled: true,
  },

  // ===== ACOES QUE REQUEREM APROVACAO HUMANA (alto risco) =====
  {
    id: 'high_roas_increase_budget',
    name: 'Aumentar budget de campanha com alto ROAS',
    description: 'Sugere aumento de 10% no budget quando ROAS > meta x 2.0',
    condition: {
      metric: 'roas',
      operator: 'gt',
      value: 2.0, // multiplicador da meta (ex: se meta = 3.0, dispara quando ROAS > 6.0)
      periodDays: 7,
    },
    action: 'increase_budget',
    actionDetail: 'Aumentar orcamento diario em 10%',
    frequency: 'weekly',
    approval: 'human',
    enabled: true,
  },
  {
    id: 'high_cpa_decrease_budget',
    name: 'Reduzir budget com CPA alto',
    description: 'Sugere reducao de 20% no budget quando CPA > meta x 1.5',
    condition: {
      metric: 'cpa',
      operator: 'gt',
      value: 1.5, // multiplicador da meta
      periodDays: 7,
    },
    action: 'decrease_budget',
    actionDetail: 'Reduzir orcamento diario em 20%',
    frequency: 'weekly',
    approval: 'human',
    enabled: true,
  },
  {
    id: 'low_roas_pause_campaign',
    name: 'Pausar campanha com ROAS critico',
    description: 'Sugere pausar campanha com ROAS < 1.0 por 7 dias',
    condition: {
      metric: 'roas',
      operator: 'lt',
      value: 1.0,
      periodDays: 7,
    },
    action: 'pause_campaign',
    actionDetail: 'Pausar campanha inteira e realocar verba',
    frequency: 'weekly',
    approval: 'human',
    enabled: true,
  },
];

// Percentuais de ajuste de budget
export const BUDGET_ADJUSTMENTS = {
  increasePercent: 10,
  decreasePercent: 20,
} as const;

// Limiares de fadiga criativa
export const FATIGUE_THRESHOLDS = {
  maxFrequency: 3.0,
  ctrDeclinePercent: 15,
  observationDays: 3,
} as const;
