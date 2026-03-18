/**
 * Cron Diario: Monitoramento + Otimizacao + Relatorio
 * Rode: npx tsx scripts/daily-cron.ts
 *
 * Agende no Windows Task Scheduler ou crontab:
 *   0 9 * * * cd /path/to/meta-ads-automation && npx tsx scripts/daily-cron.ts
 */

import dotenv from 'dotenv';
dotenv.config();

import { generateDailyReport } from '../src/reporting/daily-report';
import { runOptimization } from '../src/optimization/optimizer';
import { detectFatigue } from '../src/optimization/fatigue-detector';
import { isAutomationActive } from '../src/core/automation-state';
import { autoRefreshToken } from '../src/core/token-manager';
import { acquireLock } from '../src/core/process-lock';
import fs from 'fs';
import path from 'path';

async function dailyCron() {
  const release = await acquireLock('daily-cron');
  const startTime = Date.now();
  const today = new Date().toISOString().split('T')[0];

  console.log('='.repeat(60));
  console.log(`  CRON DIARIO - ${today}`);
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

  // 0. Verificar e renovar token se necessário
  console.log('0. Verificando token Meta...');
  try {
    const tokenResult = await autoRefreshToken();
    const icon = tokenResult.action === 'renewed' ? '[RENOVADO]' : tokenResult.action === 'ok' ? '[OK]' : '[ATENCAO]';
    console.log(`   ${icon} ${tokenResult.message}`);
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // 1. Gerar relatorio diario
  console.log('1. Gerando relatorio diario...');
  try {
    const report = await generateDailyReport();
    console.log(`   [OK] ROAS: ${report.accountMetrics.roas.toFixed(2)} | Gasto: R$ ${(report.accountMetrics.spend / 100).toFixed(2)} | Conversoes: ${report.accountMetrics.conversions}`);
    if (report.alerts.length > 0) {
      console.log(`   [ALERTA] ${report.alerts.length} alertas:`);
      for (const alert of report.alerts) {
        console.log(`     - ${alert}`);
      }
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // 2. Detectar fadiga criativa
  console.log('2. Analisando fadiga criativa...');
  try {
    const fatigued = await detectFatigue();
    if (fatigued.length > 0) {
      console.log(`   [ALERTA] ${fatigued.length} ads com fadiga:`);
      for (const f of fatigued) {
        console.log(`     - ${f.adName}: freq ${f.currentFrequency.toFixed(1)}, CTR caiu ${f.ctrDeclinePercent.toFixed(1)}% (${f.severity})`);
      }
    } else {
      console.log('   [OK] Nenhuma fadiga detectada');
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // 3. Rodar otimizacao
  console.log('3. Executando otimizacao semi-autonoma...');
  try {
    const { executed, pending } = await runOptimization();
    if (executed.length > 0) {
      console.log(`   [OK] ${executed.length} acoes automaticas executadas:`);
      for (const a of executed) {
        console.log(`     - ${a.action}: ${a.targetName} (${a.reason})`);
      }
    }
    if (pending.length > 0) {
      console.log(`   [PENDENTE] ${pending.length} acoes aguardando aprovacao humana:`);
      for (const a of pending) {
        console.log(`     - ${a.ruleName}: ${a.actionDetail}`);
      }
      console.log('   Acesse o dashboard para aprovar/rejeitar: http://localhost:3001');
    }
    if (executed.length === 0 && pending.length === 0) {
      console.log('   [OK] Nenhuma acao necessaria');
    }
  } catch (error) {
    console.log(`   [ERRO] ${error}`);
  }
  console.log();

  // Log
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const logLine = `${new Date().toISOString()} | daily-cron | ${elapsed}s\n`;
  const logDir = path.resolve('output/logs');
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
  fs.appendFileSync(path.join(logDir, 'cron.log'), logLine);

  console.log('='.repeat(60));
  console.log(`  Cron diario concluido em ${elapsed}s`);
  console.log('='.repeat(60));

  await release();
}

dailyCron().catch(console.error);
