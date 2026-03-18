/**
 * Controle Manual da Automacao via CLI
 *
 * Uso:
 *   npx tsx scripts/automation-control.ts start   - Ativa a automacao
 *   npx tsx scripts/automation-control.ts stop    - Desativa a automacao
 *   npx tsx scripts/automation-control.ts status  - Mostra o estado atual
 */

import { activateAutomation, deactivateAutomation, loadState } from '../src/core/automation-state';

const command = process.argv[2];

function showStatus() {
  const state = loadState();
  console.log('='.repeat(50));
  console.log('  ESTADO DA AUTOMACAO');
  console.log('='.repeat(50));

  if (state.active) {
    console.log('  Status: ATIVA');
    console.log(`  Ativada em: ${state.activatedAt ? new Date(state.activatedAt).toLocaleString('pt-BR') : 'N/A'}`);
    console.log(`  Via: ${state.activatedBy}`);
  } else {
    console.log('  Status: DESATIVADA');
    if (state.deactivatedAt) {
      console.log(`  Desativada em: ${new Date(state.deactivatedAt).toLocaleString('pt-BR')}`);
    }
    console.log('  Os crons NAO serao executados ate que voce ative.');
  }
  console.log('='.repeat(50));
}

switch (command) {
  case 'start':
    activateAutomation('cli');
    console.log('[OK] Automacao ATIVADA com sucesso!');
    console.log('     Os crons diario e semanal agora serao executados normalmente.');
    showStatus();
    break;

  case 'stop':
    deactivateAutomation('cli');
    console.log('[OK] Automacao DESATIVADA com sucesso!');
    console.log('     Os crons nao serao executados ate que voce ative novamente.');
    showStatus();
    break;

  case 'status':
    showStatus();
    break;

  default:
    console.log('Uso: npx tsx scripts/automation-control.ts [start|stop|status]');
    console.log();
    console.log('  start   - Ativa a automacao (da o OK para os crons rodarem)');
    console.log('  stop    - Desativa a automacao (para tudo imediatamente)');
    console.log('  status  - Mostra o estado atual');
    break;
}
