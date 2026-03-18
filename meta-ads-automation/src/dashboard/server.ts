import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { apiRouter } from './api-routes';
import { autoRefreshToken } from '../core/token-manager';
import { initAuth, authMiddleware } from '../core/auth-middleware';
import { globalErrorHandler } from '../core/error-handler';

dotenv.config();

// Garantir que todos os diretorios necessarios existem
const REQUIRED_DIRS = [
  path.resolve('data'),
  path.resolve('creatives'),
  path.resolve('output/reports'),
  path.resolve('output/logs'),
];
for (const dir of REQUIRED_DIRS) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const app = express();
const PORT = parseInt(process.env.DASHBOARD_PORT || '3001', 10);

app.use(express.json());

// CORS restritivo - apenas localhost
const allowedOrigins = [
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
];
app.use((_req, res, next) => {
  const origin = _req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (_req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});

// Inicializar autenticacao
initAuth();

// Servir arquivos estaticos (HTML, CSS, JS)
app.use(express.static(path.resolve(__dirname, 'public')));

// Servir imagens de criativos
app.use('/uploads', express.static(path.resolve('creatives')));

// Autenticacao para rotas da API
app.use('/api', authMiddleware);

// Rotas da API
app.use('/api', apiRouter);

// Error handler global (deve vir ANTES do fallback SPA)
app.use(globalErrorHandler);

// Fallback para SPA
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.resolve(__dirname, 'public', 'index.html'));
});

app.listen(PORT, async () => {
  console.log(`[Dashboard] Rodando em http://localhost:${PORT}`);
  console.log(`[Dashboard] API: http://localhost:${PORT}/api`);
  console.log();
  console.log('  Abas disponiveis:');
  console.log('  - Dashboard: metricas e graficos');
  console.log('  - Central: configuracoes, credenciais e deploy');
  console.log('  - Criativos: upload e gestao de criativos');
  console.log('  - Relatorios: historico');
  console.log();

  // Auto-refresh de token no startup
  try {
    const result = await autoRefreshToken();
    const icon = result.action === 'renewed' ? '🔄' : result.action === 'ok' ? '✅' : '⚠️';
    console.log(`[Token] ${icon} ${result.message}`);
  } catch (error) {
    console.log(`[Token] ⚠️  Erro ao verificar token: ${error}`);
  }

  // Verificar token a cada 12 horas
  setInterval(async () => {
    try {
      const result = await autoRefreshToken();
      if (result.action !== 'ok') {
        console.log(`[Token Auto-Refresh] ${result.message}`);
      }
    } catch { /* silent */ }
  }, 12 * 60 * 60 * 1000);
});
