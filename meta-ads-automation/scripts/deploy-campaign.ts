/**
 * Deploy de Campanha: Importa criativos do time de marketing -> Upload Meta -> Cria campanha
 * Rode: npx tsx scripts/deploy-campaign.ts
 *
 * O time de marketing deve colocar os criativos na pasta creatives/
 * junto com o arquivo manifest.json descrevendo cada criativo.
 */

import dotenv from 'dotenv';
dotenv.config();

import { loadManifest } from '../src/campaign/creative-uploader';
import { uploadAllCreatives } from '../src/campaign/creative-uploader';
import { createMainCampaign } from '../src/campaign/campaign-builder';
import { createAdSetsForAllPersonas } from '../src/campaign/adset-builder';
import { createAllAds, generateDeployReport } from '../src/campaign/ad-builder';
import { PERSONAS } from '../config/icp-definition';
import { acquireLock } from '../src/core/process-lock';
import { metaApi } from '../src/core/meta-api';

const PAGE_ID = process.env.META_PAGE_ID || '';

async function deployCampaign() {
  const release = await acquireLock('deploy');
  console.log('='.repeat(60));
  console.log('  DEPLOY DE CAMPANHA - META ADS AUTOMATION');
  console.log('='.repeat(60));
  console.log();

  const startTime = Date.now();

  // ETAPA 1: Carregar criativos do time de marketing
  console.log('ETAPA 1/4: Carregando criativos do time de marketing...');
  const manifest = loadManifest();
  console.log(`   [OK] ${manifest.creatives.length} criativos encontrados`);
  console.log(`   Campanha: ${manifest.campaignName}`);
  console.log(`   Criado por: ${manifest.createdBy}`);
  console.log();

  // Verificar idempotencia: campanha com mesmo nome ja existe?
  console.log('   Verificando se campanha ja existe...');
  try {
    const existing = await metaApi.getCampaigns(['id', 'name', 'status']);
    const duplicate = (existing.data || []).find(
      (c) => (c as Record<string, unknown>).name === manifest.campaignName
    );
    if (duplicate) {
      const dupId = (duplicate as Record<string, unknown>).id;
      const dupStatus = (duplicate as Record<string, unknown>).status;
      console.log(`   [AVISO] Campanha "${manifest.campaignName}" ja existe (ID: ${dupId}, Status: ${dupStatus})`);
      console.log(`   Abortando deploy para evitar duplicata.`);
      console.log(`   Se deseja recriar, renomeie a campanha no manifest.json`);
      await release();
      return;
    }
  } catch {
    console.log('   [AVISO] Nao foi possivel verificar duplicatas, prosseguindo...');
  }
  console.log();

  // ETAPA 2: Criar Campanha no Meta
  console.log('ETAPA 2/4: Criando campanha no Meta Ads...');
  const campaign = await createMainCampaign({ name: manifest.campaignName });
  console.log(`   [OK] Campanha criada: ${campaign.id} (PAUSED)`);
  console.log();

  // ETAPA 3: Criar Ad Sets por Persona
  console.log('ETAPA 3/4: Criando ad sets por persona...');
  const adSets = await createAdSetsForAllPersonas(campaign.id, PERSONAS);
  console.log(`   [OK] ${adSets.length} ad sets criados`);
  console.log();

  // ETAPA 4: Upload Criativos + Criar Ads
  console.log('ETAPA 4/4: Fazendo upload e criando ads...');
  const uploadResults = await uploadAllCreatives(manifest.creatives, PAGE_ID);
  console.log(`   [OK] ${uploadResults.length} criativos enviados`);

  const ads = await createAllAds(manifest.creatives, adSets, uploadResults);
  console.log(`   [OK] ${ads.length} ads criados (todos PAUSED)`);
  console.log();

  // Relatorio final
  generateDeployReport(campaign.id, adSets, uploadResults, ads);

  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);

  console.log('='.repeat(60));
  console.log('  DEPLOY COMPLETO!');
  console.log(`  Tempo total: ${elapsed} minutos`);
  console.log(`  Campanha: ${campaign.id}`);
  console.log(`  Ad Sets: ${adSets.length}`);
  console.log(`  Ads: ${ads.length} (todos PAUSED para revisao)`);
  console.log();
  console.log('  Proximos passos:');
  console.log('  1. Revise os ads no Meta Ads Manager');
  console.log('  2. Ative a campanha quando estiver satisfeito');
  console.log('  3. Configure o cron diario: npm run daily');
  console.log('  4. Abra o dashboard: npm run dashboard');
  console.log('='.repeat(60));

  await release();
}

deployCampaign().catch(console.error);
