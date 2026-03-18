/**
 * Script de Setup - Valida credenciais e testa conexoes.
 * Rode: npx tsx scripts/setup.ts
 */

import dotenv from 'dotenv';
dotenv.config();

import { validateCredentials, META_CONFIG } from '../config/meta-config';
import { metaApi } from '../src/core/meta-api';
import { mcpClient } from '../src/core/mcp-client';
import * as fs from 'fs';
import * as path from 'path';

async function setup() {
  console.log('='.repeat(60));
  console.log('  META ADS AUTOMATION - SETUP');
  console.log('  Foco: Gestao e Otimizacao de Campanhas');
  console.log('='.repeat(60));
  console.log();

  let allGood = true;

  // 1. Validar .env
  console.log('1. Verificando credenciais no .env...');
  const creds = validateCredentials();
  if (creds.valid) {
    console.log('   [OK] Todas as credenciais Meta configuradas');
    console.log(`   Account ID: ${META_CONFIG.adAccountId}`);
    console.log(`   Business ID: ${META_CONFIG.businessId}`);
    console.log(`   Page ID: ${process.env.META_PAGE_ID}`);
    console.log(`   Token: ${META_CONFIG.accessToken.substring(0, 20)}...`);
  } else {
    console.log(`   [ERRO] Credenciais faltando: ${creds.missing.join(', ')}`);
    console.log('   Siga o guia: docs/GUIA-COMPLETO-CREDENCIAIS.md');
    allGood = false;
  }
  console.log();

  // 2. Testar Meta API
  console.log('2. Testando conexao com Meta Graph API...');
  if (creds.valid) {
    try {
      const result = await metaApi.testConnection();
      if (result.success) {
        console.log(`   [OK] Conectado! ${result.message}`);
      } else {
        console.log(`   [ERRO] ${result.message}`);
        allGood = false;
      }
    } catch (error) {
      console.log(`   [ERRO] ${error}`);
      allGood = false;
    }
  } else {
    console.log('   [SKIP] Sem credenciais');
  }
  console.log();

  // 3. Testar MCP (opcional)
  console.log('3. Verificando MCP (opcional)...');
  if (mcpClient.isEnabled()) {
    try {
      const result = await mcpClient.testConnection();
      console.log(result.success ? '   [OK] MCP conectado' : `   [AVISO] ${result.message}`);
    } catch (error) {
      console.log(`   [AVISO] MCP nao disponivel: ${error}`);
    }
  } else {
    console.log('   [INFO] MCP nao configurado (opcional - usando Graph API diretamente)');
  }
  console.log();

  // 4. Verificar configuracoes
  console.log('4. Configuracoes de campanha:');
  console.log(`   Budget diario: R$ ${(META_CONFIG.campaign.dailyBudget / 100).toFixed(2)}`);
  console.log(`   Moeda: ${META_CONFIG.campaign.currency}`);
  console.log(`   Objetivo: ${META_CONFIG.campaign.objective}`);
  console.log(`   Meta ROAS: ${META_CONFIG.performanceTargets.targetRoas}`);
  console.log(`   Meta CPA: R$ ${(META_CONFIG.performanceTargets.targetCpa / 100).toFixed(2)}`);
  console.log();

  // 5. Verificar pasta de criativos
  console.log('5. Verificando pasta de criativos...');
  const creativesDir = path.resolve('creatives');
  const manifestPath = path.join(creativesDir, 'manifest.json');

  if (fs.existsSync(creativesDir)) {
    console.log('   [OK] Pasta creatives/ existe');
    if (fs.existsSync(manifestPath)) {
      console.log('   [OK] manifest.json encontrado');
    } else {
      console.log('   [AVISO] manifest.json nao encontrado');
      console.log('   O time de marketing deve criar creatives/manifest.json antes do deploy');
    }
  } else {
    console.log('   [INFO] Pasta creatives/ sera criada automaticamente');
  }
  console.log();

  // Resultado
  console.log('='.repeat(60));
  if (allGood) {
    console.log('  SETUP COMPLETO! Conexao com Meta API funcionando.');
    console.log();
    console.log('  Proximos passos:');
    console.log('  1. Time de marketing coloca criativos em creatives/');
    console.log('  2. Rode: npm run deploy  (para criar campanha)');
    console.log('  3. Rode: npm run dashboard  (para monitorar)');
    console.log('  4. Rode: npm run daily  (para otimizacao diaria)');
  } else {
    console.log('  SETUP INCOMPLETO - corrija os erros acima antes de continuar.');
  }
  console.log('='.repeat(60));
}

setup().catch(console.error);
