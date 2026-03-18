/**
 * Tipos centrais do sistema de gestao de campanhas.
 * Usados pelo upload de criativos, campaign builder e otimizacao.
 */

export interface Persona {
  id: string;
  name: string;
  description: string;
  painPoints: string[];
  desires: string[];
  preferredLanguage: string;
  ageRange: { min: number; max: number };
  gender: 'male' | 'female' | 'all';
  interests: Array<string | { id: string; name: string }>;
  locations: string[];
}

/**
 * Representa um criativo fornecido pelo time de marketing.
 * O time coloca os arquivos na pasta creatives/ com um JSON de metadata.
 */
export interface Creative {
  id: string;
  name: string;
  imagePath: string;
  headline: string;
  bodyText: string;
  callToAction: string;
  landingPage: string;
  personaId: string; // qual persona esse criativo atinge

  // Status de upload
  uploadedToMeta: boolean;
  metaCreativeId?: string;
  metaAdId?: string;
  imageHash?: string;
}

/**
 * Manifesto de criativos - arquivo JSON que o time de marketing preenche
 * e coloca na pasta creatives/manifest.json
 */
export interface CreativesManifest {
  createdAt: string;
  createdBy: string;
  campaignName: string;
  creatives: Creative[];
}

// Metricas de performance de um ad
export interface AdPerformance {
  adId: string;
  adName: string;
  campaignId: string;
  adSetId: string;
  creativeId: string;

  // Metricas
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  conversions: number;
  cpa: number;
  roas: number;
  frequency: number;

  // Periodo
  dateStart: string;
  dateStop: string;

  // Classificacao
  classification?: 'excellent' | 'good' | 'attention' | 'critical';
  fatigueDetected?: boolean;
}

// Acao de otimizacao pendente de aprovacao
export interface PendingAction {
  id: string;
  ruleId: string;
  ruleName: string;
  targetType: 'ad' | 'adset' | 'campaign';
  targetId: string;
  targetName: string;
  action: string;
  actionDetail: string;
  reason: string;
  currentValue: number;
  threshold: number;
  approval: 'automatic' | 'human';
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  createdAt: string;
  executedAt?: string;
}
