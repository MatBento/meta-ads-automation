import * as path from 'path';
import * as fs from 'fs';
import { metaApi } from '../core/meta-api';
import { META_CONFIG } from '../../config/meta-config';
import type { Creative } from '../creative/types';
import type { AdSetResult } from './adset-builder';
import type { CreativeResult } from './creative-uploader';

export interface AdResult {
  id: string;
  name: string;
  creativeName: string;
  adSetId: string;
  creativeId: string;
}

export interface DeployReport {
  generatedAt: string;
  campaignId: string;
  adSets: AdSetResult[];
  creatives: CreativeResult[];
  ads: AdResult[];
  summary: {
    totalAds: number;
    totalAdSets: number;
    totalCreatives: number;
  };
}

/**
 * Cria um ad vinculando creative ao ad set correto.
 * Todos os ads sao criados como PAUSED para revisao.
 */
export async function createAd(
  adSetId: string,
  creativeId: string,
  creative: Creative
): Promise<AdResult> {
  const adName = `Ad - ${creative.name}`;

  const params = {
    name: adName,
    adset_id: adSetId,
    creative: { creative_id: creativeId },
    status: META_CONFIG.campaign.status, // PAUSED
  };

  console.log(`[Ad] Criando ad: ${adName}`);

  const response = await metaApi.createAd(params);

  if (response.error) {
    throw new Error(`Erro ao criar ad: ${response.error.message}`);
  }

  const adId = (response as Record<string, unknown>).id as string;

  console.log(`[Ad] Ad criado! ID: ${adId}`);

  return {
    id: adId,
    name: adName,
    creativeName: creative.name,
    adSetId,
    creativeId,
  };
}

/**
 * Cria todos os ads, vinculando cada creative ao ad set da persona correspondente.
 */
export async function createAllAds(
  creatives: Creative[],
  adSets: AdSetResult[],
  uploadResults: CreativeResult[]
): Promise<AdResult[]> {
  const results: AdResult[] = [];

  // Mapear ad sets por persona ID
  const adSetByPersona = new Map<string, string>();
  for (const adSet of adSets) {
    adSetByPersona.set(adSet.personaId, adSet.id);
  }

  // Mapear upload results por nome do criativo
  const uploadByName = new Map<string, CreativeResult>();
  for (const upload of uploadResults) {
    uploadByName.set(upload.name, upload);
  }

  const uploadedCreatives = creatives.filter(
    (c) => c.uploadedToMeta && c.metaCreativeId
  );

  if (uploadedCreatives.length === 0) {
    console.warn('[Ad] Nenhum criativo com upload concluido. Verifique se o upload foi feito.');
    return results;
  }

  console.log(`[Ad] Criando ads para ${uploadedCreatives.length} criativos...`);

  let adCount = 0;
  for (const creative of uploadedCreatives) {
    const adSetId = adSetByPersona.get(creative.personaId);
    const creativeId = creative.metaCreativeId;

    if (!adSetId) {
      console.warn(`[Ad] Pulando "${creative.name}": nenhum ad set para persona ${creative.personaId}`);
      continue;
    }
    if (!creativeId) {
      console.warn(`[Ad] Pulando "${creative.name}": sem metaCreativeId`);
      continue;
    }

    adCount++;
    console.log(`[Ad] [${adCount}/${uploadedCreatives.length}] ${creative.name} -> persona ${creative.personaId}`);

    try {
      const result = await createAd(adSetId, creativeId, creative);
      results.push(result);
      creative.metaAdId = result.id;
    } catch (error) {
      console.error(`[Ad] FALHA: ${creative.name} - ${(error as Error).message}`);
    }
  }

  console.log(`[Ad] ${results.length} ads criados com sucesso! (todos como PAUSED)`);

  return results;
}

/**
 * Gera o relatorio final com todos os IDs criados e salva em JSON.
 */
export function generateDeployReport(
  campaignId: string,
  adSets: AdSetResult[],
  creatives: CreativeResult[],
  ads: AdResult[]
): DeployReport {
  const report: DeployReport = {
    generatedAt: new Date().toISOString(),
    campaignId,
    adSets,
    creatives,
    ads,
    summary: {
      totalAds: ads.length,
      totalAdSets: adSets.length,
      totalCreatives: creatives.length,
    },
  };

  const reportPath = path.join(process.cwd(), 'data', 'campaign-ids.json');
  const dir = path.dirname(reportPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`\n[Report] Relatorio salvo em ${reportPath}`);
  console.log(`[Report] Campanha: ${campaignId}`);
  console.log(`[Report] Ad Sets: ${adSets.length}`);
  console.log(`[Report] Criativos: ${creatives.length}`);
  console.log(`[Report] Ads: ${ads.length}`);
  console.log(`[Report] TODOS os ads estao PAUSED. Revise no Ads Manager antes de ativar!`);

  return report;
}
