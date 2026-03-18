/**
 * Cron Semanal: Relatorio consolidado + Sugestao de realocacao + Alerta de fadiga
 * Rode: npx tsx scripts/weekly-cron.ts
 *
 * Agende: 0 9 * * 1  (toda segunda as 9h)
 */

import dotenv from 'dotenv';
dotenv.config();

import { generateWeeklyReport } from '../src/reporting/weekly-report';
import { suggestReallocation } from '../src/optimization/budget-reallocator';
import { detectFatigue } from '../src/optimization/fatigue-detector';
import { isAutomationActive } from '../src/core/automation-state';
import { acquireLock } from '../src/core/process-lock';
import fs from 'fs';
import path from 'path';

async function weeklyCron() {
  const release = await acquireLock('weekly-cron');
  const startTime = Date.now();
  const today = new Date().toISOString().split('T')[0];

  console.log('='.repeat(60));
  console.log(`  CRON SEMANAL - ${today}`);
  console.log('='.repeat(60));
  console.log();

  // Verificar se a automacao esta ativa
  if (!isAutomationActive()) {
    console.log('[BLOQUEADO] Automacao esta DESATIVADA.');
    console.log('            Ative pelo dashboard ou rode: npx tsx scripts/automation-control.ts start');
    console.log('            Nenhuma acao sera executada.');
    console.log('='.repeat(60));
    return;
  }

  console.log('[OK] Automacao esta ATIVA - prosseguindo...');
  console.log();

  // 1. Relatorio semanal
  console.log('1. Gerando relatorio semanal...');
  try {
    const report = await generateWeeklyReport();
    const m = report.accountMetrics;
    console.log(`   [OK] Semana ${report.weekStart} a ${report.weekEnd}`);
    console.log(`   Gasto: R$ ${(m.spend / 100).toFixed(2)} | ROAS: ${m.roas.toFixed(2)} | Conversoes: ${m.conversions}`);

    if (report.recommendations.length > 0) {
      console.log(`   Recomendacoes:`);
      for (const r of report.recommendations) {
        console.log(`     - ${r}`);
      }
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // 2. Sugestao de realocacao de verba
  console.log('2. Analisando realocacao de verba...');
  try {
    const { plans, pendingActions } = await suggestReallocation();
    if (plans.length > 0) {
      console.log(`   [SUGESTAO] ${plans.length} realocacoes sugeridas:`);
      for (const p of plans) {
        console.log(`     - R$ ${(p.amount / 100).toFixed(2)}: "${p.fromCampaignName}" → "${p.toCampaignName}"`);
        console.log(`       Motivo: ${p.reason}`);
      }
      console.log('   Acesse o dashboard para aprovar: http://localhost:3001');
    } else {
      console.log('   [OK] Nenhuma realocacao necessaria');
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // 3. Verificar fadiga criativa (alerta para o time de marketing)
  console.log('3. Verificando fadiga criativa...');
  try {
    const fatigued = await detectFatigue();
    const critical = fatigued.filter((f) => f.severity === 'critical');

    if (critical.length > 0) {
      console.log(`   [ACAO] ${critical.length} ads com fadiga CRITICA`);
      console.log('   >> Avise o time de marketing para preparar novos criativos!');
      console.log('   >> Coloque os novos arquivos em creatives/ e rode: npm run deploy');
    } else if (fatigued.length > 0) {
      console.log(`   [AVISO] ${fatigued.length} ads com fadiga moderada - monitore na proxima semana`);
    } else {
      console.log('   [OK] Criativos em bom estado');
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // Log
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const logLine = `${new Date().toISOString()} | weekly-cron | ${elapsed}s\n`;
  const logDir = path.resolve('output/logs');
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
  fs.appendFileSync(path.join(logDir, 'cron.log'), logLine);

  console.log('='.repeat(60));
  console.log(`  Cron semanal concluido em ${elapsed}s`);
  console.log('='.repeat(60));

  await release();
}

weeklyCron().catch(console.error);
