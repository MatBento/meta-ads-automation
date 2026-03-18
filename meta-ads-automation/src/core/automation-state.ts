/**
 * Controle de Estado da Automacao
 *
 * A automacao so roda quando o usuario explicitamente ativa.
 * O usuario pode desativar a qualquer momento.
 * Estado persistido em data/automation-state.json
 */

import fs from 'fs';
import path from 'path';

const STATE_FILE = path.resolve('data/automation-state.json');

interface AutomationState {
  active: boolean;
  activatedAt: string | null;
  deactivatedAt: string | null;
  activatedBy: string;
}

function getDefaultState(): AutomationState {
  return {
    active: false,
    activatedAt: null,
    deactivatedAt: null,
    activatedBy: 'system',
  };
}

export function loadState(): AutomationState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    }
  } catch {
    // Estado corrompido — retorna padrao (desativado)
  }
  return getDefaultState();
}

function saveState(state: AutomationState): void {
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/**
 * Verifica se a automacao esta ativa.
 */
export function isAutomationActive(): boolean {
  return loadState().active;
}

/**
 * Ativa a automacao (usuario deu OK).
 */
export function activateAutomation(source: string = 'dashboard'): AutomationState {
  const state: AutomationState = {
    active: true,
    activatedAt: new Date().toISOString(),
    deactivatedAt: null,
    activatedBy: source,
  };
  saveState(state);
  return state;
}

/**
 * Desativa a automacao (usuario pediu para parar).
 */
export function deactivateAutomation(source: string = 'dashboard'): AutomationState {
  const state: AutomationState = {
    active: false,
    activatedAt: null,
    deactivatedAt: new Date().toISOString(),
    activatedBy: source,
  };
  saveState(state);
  return state;
}
