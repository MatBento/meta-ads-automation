/**
 * Token Manager — Renovação automática de tokens Meta
 *
 * Fluxo:
 * 1. Short-lived token (~1h) → Long-lived token (~60 dias)
 * 2. Long-lived token prestes a expirar → Novo long-lived token
 * 3. Long-lived user token → Page token permanente (nunca expira)
 *
 * Requer META_APP_ID e META_APP_SECRET no .env
 */

import fs from 'fs';
import path from 'path';
import { META_CONFIG } from '../../config/meta-config';
import { metaApi } from './meta-api';

const ENV_PATH = path.resolve('.env');
const TOKEN_LOG_PATH = path.resolve('data/token-history.json');
const BASE_URL = `${META_CONFIG.baseUrl}/${META_CONFIG.apiVersion}`;

// Renovar quando faltar esse número de dias para expirar
const RENEWAL_THRESHOLD_DAYS = 7;

interface TokenInfo {
  token: string;
  type: 'short-lived' | 'long-lived' | 'page' | 'system-user' | 'unknown';
  valid: boolean;
  expiresAt: string | null; // ISO date or null if permanent
  daysUntilExpiry: number | null; // null = permanent
  scopes: string[];
}

interface TokenLogEntry {
  date: string;
  action: string;
  success: boolean;
  details: string;
  newExpiry?: string;
}

// ====== Token Inspection ======

export async function inspectToken(token?: string): Promise<TokenInfo> {
  const t = token || META_CONFIG.accessToken;
  if (!t) {
    return { token: '', type: 'unknown', valid: false, expiresAt: null, daysUntilExpiry: 0, scopes: [] };
  }

  try {
    const url = `${BASE_URL}/debug_token?input_token=${encodeURIComponent(t)}&access_token=${encodeURIComponent(t)}`;
    const response = await fetch(url);
    const json = await response.json() as Record<string, Record<string, unknown>>;

    if (!json.data) {
      return { token: t, type: 'unknown', valid: false, expiresAt: null, daysUntilExpiry: 0, scopes: [] };
    }

    const data = json.data as {
      is_valid: boolean;
      expires_at: number;
      scopes: string[];
      type: string;
    };

    const neverExpires = data.expires_at === 0;
    const now = Math.floor(Date.now() / 1000);
    const secondsLeft = !neverExpires && data.expires_at > 0 ? data.expires_at - now : null;
    const daysLeft = secondsLeft !== null ? Math.floor(secondsLeft / 86400) : null;

    let tokenType: TokenInfo['type'] = 'unknown';
    if (neverExpires) {
      tokenType = 'page'; // Page tokens or system user tokens don't expire
    } else if (daysLeft !== null && daysLeft > 1) {
      tokenType = 'long-lived';
    } else {
      tokenType = 'short-lived';
    }

    return {
      token: t,
      type: tokenType,
      valid: data.is_valid,
      expiresAt: !neverExpires && data.expires_at > 0
        ? new Date(data.expires_at * 1000).toISOString()
        : null,
      daysUntilExpiry: neverExpires ? null : (daysLeft ?? 0),
      scopes: data.scopes || [],
    };
  } catch {
    return { token: t, type: 'unknown', valid: false, expiresAt: null, daysUntilExpiry: 0, scopes: [] };
  }
}

// ====== Exchange: Short-lived → Long-lived ======

export async function exchangeForLongLivedToken(shortLivedToken?: string): Promise<{
  success: boolean;
  token?: string;
  expiresIn?: number;
  error?: string;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;

  if (!appId || !appSecret) {
    return {
      success: false,
      error: 'META_APP_ID e META_APP_SECRET precisam estar configurados no .env para renovar tokens automaticamente.',
    };
  }

  const inputToken = shortLivedToken || META_CONFIG.accessToken;
  if (!inputToken) {
    return { success: false, error: 'Nenhum token disponivel para trocar.' };
  }

  try {
    const url = `${META_CONFIG.baseUrl}/oauth/access_token`
      + `?grant_type=fb_exchange_token`
      + `&client_id=${encodeURIComponent(appId)}`
      + `&client_secret=${encodeURIComponent(appSecret)}`
      + `&fb_exchange_token=${encodeURIComponent(inputToken)}`;

    const response = await fetch(url);
    const json = await response.json() as {
      access_token?: string;
      token_type?: string;
      expires_in?: number;
      error?: { message: string; code: number };
    };

    if (json.error) {
      logTokenAction('exchange_long_lived', false, json.error.message);
      return { success: false, error: json.error.message };
    }

    if (!json.access_token) {
      logTokenAction('exchange_long_lived', false, 'Resposta sem access_token');
      return { success: false, error: 'Meta retornou resposta sem token.' };
    }

    // Salvar o novo token
    await saveNewToken(json.access_token);

    const expiresIn = json.expires_in || 5184000; // default 60 days
    const expiryDate = new Date(Date.now() + expiresIn * 1000).toISOString();
    logTokenAction('exchange_long_lived', true, `Novo token expira em ${Math.floor(expiresIn / 86400)} dias`, expiryDate);

    return {
      success: true,
      token: json.access_token,
      expiresIn,
    };
  } catch (error) {
    const msg = String(error);
    logTokenAction('exchange_long_lived', false, msg);
    return { success: false, error: msg };
  }
}

// ====== Get Permanent Page Token ======

export async function getPageToken(pageId?: string): Promise<{
  success: boolean;
  token?: string;
  error?: string;
}> {
  const pid = pageId || process.env.META_PAGE_ID;
  if (!pid) {
    return { success: false, error: 'META_PAGE_ID nao configurado no .env.' };
  }

  try {
    // First, the current user token must be long-lived
    const url = `${BASE_URL}/${pid}?fields=access_token&access_token=${encodeURIComponent(META_CONFIG.accessToken)}`;
    const response = await fetch(url);
    const json = await response.json() as {
      access_token?: string;
      error?: { message: string };
    };

    if (json.error) {
      logTokenAction('get_page_token', false, json.error.message);
      return { success: false, error: json.error.message };
    }

    if (!json.access_token) {
      logTokenAction('get_page_token', false, 'Resposta sem access_token');
      return { success: false, error: 'Meta nao retornou page token.' };
    }

    logTokenAction('get_page_token', true, 'Page token obtido (permanente)');

    return { success: true, token: json.access_token };
  } catch (error) {
    const msg = String(error);
    logTokenAction('get_page_token', false, msg);
    return { success: false, error: msg };
  }
}

// ====== Auto-Refresh: Check & Renew ======

export async function autoRefreshToken(): Promise<{
  action: 'renewed' | 'ok' | 'needs_manual' | 'error';
  message: string;
  daysRemaining?: number | null;
}> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;

  // Sem app credentials, não consegue renovar
  if (!appId || !appSecret) {
    const info = await inspectToken();
    return {
      action: 'needs_manual',
      message: 'META_APP_ID e META_APP_SECRET nao configurados. Renovacao automatica indisponivel. '
        + (info.daysUntilExpiry !== null
          ? `Token expira em ${info.daysUntilExpiry} dia(s).`
          : 'Token parece ser permanente.'),
      daysRemaining: info.daysUntilExpiry,
    };
  }

  const info = await inspectToken();

  // Token permanente (page token ou system user)
  if (info.daysUntilExpiry === null) {
    return { action: 'ok', message: 'Token permanente — nao precisa renovar.', daysRemaining: null };
  }

  // Token inválido
  if (!info.valid) {
    // Tenta trocar mesmo assim (pode ser short-lived expirado mas app credentials válidas)
    const result = await exchangeForLongLivedToken();
    if (result.success) {
      return {
        action: 'renewed',
        message: `Token renovado! Novo token expira em ${Math.floor((result.expiresIn || 0) / 86400)} dias.`,
        daysRemaining: Math.floor((result.expiresIn || 0) / 86400),
      };
    }
    return {
      action: 'needs_manual',
      message: 'Token expirado e nao foi possivel renovar automaticamente. Gere um novo token no Meta Business e cole na aba Central.',
      daysRemaining: 0,
    };
  }

  // Token válido mas perto de expirar
  if (info.daysUntilExpiry <= RENEWAL_THRESHOLD_DAYS) {
    console.log(`[Token Manager] Token expira em ${info.daysUntilExpiry} dia(s). Tentando renovar...`);
    const result = await exchangeForLongLivedToken();
    if (result.success) {
      const newDays = Math.floor((result.expiresIn || 0) / 86400);
      return {
        action: 'renewed',
        message: `Token renovado automaticamente! Expira em ${newDays} dias (antes: ${info.daysUntilExpiry} dia(s)).`,
        daysRemaining: newDays,
      };
    }
    return {
      action: 'needs_manual',
      message: `Token expira em ${info.daysUntilExpiry} dia(s) e a renovacao automatica falhou: ${result.error}. Renove manualmente.`,
      daysRemaining: info.daysUntilExpiry,
    };
  }

  // Token OK, não precisa renovar ainda
  return {
    action: 'ok',
    message: `Token valido por mais ${info.daysUntilExpiry} dia(s). Renovacao automatica em ${info.daysUntilExpiry - RENEWAL_THRESHOLD_DAYS} dia(s).`,
    daysRemaining: info.daysUntilExpiry,
  };
}

// ====== Persist New Token ======

async function saveNewToken(newToken: string) {
  // 1. Atualizar .env
  if (fs.existsSync(ENV_PATH)) {
    let content = fs.readFileSync(ENV_PATH, 'utf-8');
    if (content.includes('META_ACCESS_TOKEN=')) {
      content = content.replace(/META_ACCESS_TOKEN=.*/, `META_ACCESS_TOKEN=${newToken}`);
    } else {
      content += `\nMETA_ACCESS_TOKEN=${newToken}\n`;
    }
    fs.writeFileSync(ENV_PATH, content, 'utf-8');
  }

  // 2. Atualizar runtime
  process.env.META_ACCESS_TOKEN = newToken;
  metaApi.updateToken(newToken);
}

// ====== Token History Log ======

function logTokenAction(action: string, success: boolean, details: string, newExpiry?: string) {
  try {
    const dir = path.dirname(TOKEN_LOG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    let history: TokenLogEntry[] = [];
    if (fs.existsSync(TOKEN_LOG_PATH)) {
      history = JSON.parse(fs.readFileSync(TOKEN_LOG_PATH, 'utf-8'));
    }

    history.push({
      date: new Date().toISOString(),
      action,
      success,
      details,
      ...(newExpiry ? { newExpiry } : {}),
    });

    // Manter apenas últimos 100 registros
    if (history.length > 100) {
      history = history.slice(-100);
    }

    fs.writeFileSync(TOKEN_LOG_PATH, JSON.stringify(history, null, 2), 'utf-8');
  } catch {
    // Silently fail - logging shouldn't break the app
  }
}

export function getTokenHistory(): TokenLogEntry[] {
  try {
    if (fs.existsSync(TOKEN_LOG_PATH)) {
      return JSON.parse(fs.readFileSync(TOKEN_LOG_PATH, 'utf-8'));
    }
  } catch { /* empty */ }
  return [];
}
