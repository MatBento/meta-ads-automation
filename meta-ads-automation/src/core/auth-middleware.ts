import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

/**
 * Middleware de autenticacao para o dashboard.
 *
 * Usa uma senha configurada via DASHBOARD_PASSWORD no .env.
 * Se nao configurada, gera uma senha aleatoria no startup e mostra no console.
 *
 * Fluxo:
 * 1. POST /api/auth/login com { password } → retorna { token }
 * 2. Demais requests enviam header: Authorization: Bearer <token>
 * 3. Endpoints publicos (GET /api/automation/status, GET /api/token-status) nao requerem auth
 */

const SESSION_DURATION = 24 * 60 * 60 * 1000; // 24h

// Armazena sessoes ativas: token → expiry timestamp
const activeSessions = new Map<string, number>();

let dashboardPassword: string;

export function initAuth(): string {
  dashboardPassword = process.env.DASHBOARD_PASSWORD || '';

  if (!dashboardPassword) {
    dashboardPassword = crypto.randomBytes(8).toString('hex');
    console.log();
    console.log('  ==========================================');
    console.log('  DASHBOARD PASSWORD (gerada automaticamente):');
    console.log(`  ${dashboardPassword}`);
    console.log('  ==========================================');
    console.log('  Para fixar, adicione DASHBOARD_PASSWORD no .env');
    console.log();
  }

  return dashboardPassword;
}

export function login(password: string): { success: boolean; token?: string; message?: string } {
  if (password !== dashboardPassword) {
    return { success: false, message: 'Senha incorreta' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_DURATION);

  // Limpar sessoes expiradas
  for (const [t, expiry] of activeSessions) {
    if (expiry < Date.now()) activeSessions.delete(t);
  }

  return { success: true, token };
}

// Endpoints que NAO requerem autenticacao
const PUBLIC_ENDPOINTS = [
  'GET:/api/auth/login',
  'POST:/api/auth/login',
];

// Endpoints que sao somente leitura (menos criticos)
const READ_ONLY_ENDPOINTS = [
  'GET:/api/automation/status',
  'GET:/api/token-status',
  'GET:/api/metrics',
  'GET:/api/campaigns',
  'GET:/api/chart-data',
  'GET:/api/analise',
  'GET:/api/creatives',
  'GET:/api/personas',
  'GET:/api/config',
  'GET:/api/pending-actions',
  'GET:/api/reports',
  'GET:/api/token/history',
];

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const key = `${req.method}:${req.path}`;

  // Endpoints publicos passam direto
  if (PUBLIC_ENDPOINTS.includes(key)) {
    next();
    return;
  }

  // Se nao ha senha configurada (DASHBOARD_PASSWORD vazio e senha nao foi gerada), pular auth
  if (!dashboardPassword) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // Endpoints read-only podem ser acessados sem auth se DASHBOARD_AUTH_STRICT nao estiver setado
    if (READ_ONLY_ENDPOINTS.includes(key) && !process.env.DASHBOARD_AUTH_STRICT) {
      next();
      return;
    }

    // Endpoints de reports com parametros (GET /api/reports/:filename)
    if (req.method === 'GET' && req.path.startsWith('/api/reports/') && !process.env.DASHBOARD_AUTH_STRICT) {
      next();
      return;
    }

    res.status(401).json({ error: 'Autenticacao necessaria. Faca login primeiro.' });
    return;
  }

  const token = authHeader.substring(7);
  const expiry = activeSessions.get(token);

  if (!expiry || expiry < Date.now()) {
    activeSessions.delete(token);
    res.status(401).json({ error: 'Sessao expirada. Faca login novamente.' });
    return;
  }

  next();
}
