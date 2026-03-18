/**
 * Meta Ads Automation - Entry Point
 *
 * Sistema de gestao e otimizacao de campanhas Meta Ads.
 * Criativos sao fornecidos pelo time de marketing.
 * Este sistema cuida de: deploy, monitoramento, otimizacao e relatorios.
 */

import dotenv from 'dotenv';
dotenv.config();

import { validateCredentials } from '../config/meta-config';
import { isAutomationActive } from './core/automation-state';

async function main() {
  console.log('='.repeat(60));
  console.log('  META ADS AUTOMATION');
  console.log('  Gestao e Otimizacao de Campanhas');
  console.log('='.repeat(60));
  console.log();

  // Verificar credenciais
  const creds = validateCredentials();
  if (!creds.valid) {
    console.log('[AVISO] Credenciais faltando:', creds.missing.join(', '));
    console.log('         Preencha o arquivo .env (veja .env.example)');
    console.log();
  } else {
    console.log('[OK] Credenciais Meta configuradas');
  }

  // Status da automacao
  console.log();
  if (isAutomationActive()) {
    console.log('[AUTOMACAO] ATIVA - crons estao operando normalmente');
  } else {
    console.log('[AUTOMACAO] DESATIVADA - crons NAO serao executados');
    console.log('            Para ativar: npx tsx scripts/automation-control.ts start');
  }

  console.log();
  console.log('Comandos disponiveis:');
  console.log();
  console.log('  SETUP E DEPLOY:');
  console.log('  npm run setup                            - Validar credenciais e testar conexoes');
  console.log('  npm run deploy                           - Importar criativos + criar campanha no Meta');
  console.log();
  console.log('  MONITORAMENTO:');
  console.log('  npm run dashboard                        - Dashboard web (localhost:3001)');
  console.log('  npm run daily                            - Monitoramento + otimizacao diaria');
  console.log('  npm run weekly                           - Relatorio semanal + realocacao de verba');
  console.log();
  console.log('  CONTROLE:');
  console.log('  npx tsx scripts/automation-control.ts [start|stop|status]');
  console.log();
  console.log('  FLUXO DE TRABALHO:');
  console.log('  1. Time de marketing coloca criativos em creatives/');
  console.log('  2. npm run deploy   → cria campanha no Meta (PAUSED)');
  console.log('  3. Revise no Ads Manager e ative');
  console.log('  4. npm run daily    → monitora e otimiza automaticamente');
  console.log('  5. npm run dashboard → acompanhe em tempo real');
  console.log();
}

main().catch(console.error);
