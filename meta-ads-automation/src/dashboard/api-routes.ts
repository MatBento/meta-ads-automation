import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { z } from 'zod';
import { fetchDailyPerformance, classifyPerformance } from '../optimization/monitor';
import { loadPendingActions, approveAction, rejectAction } from '../optimization/optimizer';
import {
  isAutomationActive,
  activateAutomation,
  deactivateAutomation,
  loadState,
} from '../core/automation-state';
import { metaApi } from '../core/meta-api';
import { META_CONFIG } from '../../config/meta-config';
import { PERSONAS } from '../../config/icp-definition';
import { createMainCampaign } from '../campaign/campaign-builder';
import { uploadAllCreatives } from '../campaign/creative-uploader';
import { createAllAds, generateDeployReport } from '../campaign/ad-builder';
import { generateMonthlyReport } from '../reporting/monthly-report';
import {
  autoRefreshToken,
  inspectToken,
  exchangeForLongLivedToken,
  getPageToken,
  getTokenHistory,
} from '../core/token-manager';
import { login } from '../core/auth-middleware';
import type { Creative } from '../creative/types';

export const apiRouter = Router();

// ====== Multer config para upload de arquivos ======
const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.resolve('creatives');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const id = 'creative_' + Date.now();
    const ext = path.extname(file.originalname) || '.png';
    cb(null, id + ext);
  },
});
const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Formato nao suportado: ${ext}. Use: ${allowed.join(', ')}`));
    }
  },
});

// ====== Zod Schemas para validacao ======
const tokenSchema = z.object({
  token: z.string().min(20, 'Token deve ter pelo menos 20 caracteres'),
});

const deploySchema = z.object({
  campaign: z.object({
    name: z.string().min(1).max(200).optional(),
    dailyBudget: z.number().int().min(100).max(10000000).optional(), // 1 real a 100k
    objective: z.string().optional(),
    ageMin: z.number().int().min(13).max(65).optional(),
    ageMax: z.number().int().min(18).max(65).optional(),
    gender: z.number().int().min(0).max(2).optional(),
    cities: z.array(z.object({
      city: z.string().min(1),
      state: z.string().min(1),
    })).optional(),
    interests: z.array(z.string().min(1)).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }).optional(),
});

const loginSchema = z.object({
  password: z.string().min(1, 'Senha obrigatoria'),
});

// ====== Auth ======

apiRouter.post('/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: parsed.error.issues[0].message });
    return;
  }
  res.json(login(parsed.data.password));
});

const REPORTS_DIR = path.resolve('output/reports');
const CREATIVES_DIR = path.resolve('creatives');
const CREATIVES_DB = path.resolve('data/creatives.json');
const CONFIG_DB = path.resolve('data/config.json');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ====== Automation Control ======

apiRouter.get('/automation/status', (_req, res) => {
  res.json(loadState());
});

apiRouter.post('/automation/start', (_req, res) => {
  res.json(activateAutomation('dashboard'));
});

apiRouter.post('/automation/stop', (_req, res) => {
  res.json(deactivateAutomation('dashboard'));
});

// ====== Token Status ======

apiRouter.get('/token-status', async (_req, res) => {
  try {
    const token = META_CONFIG.accessToken;
    if (!token) {
      return res.json({ valid: false, daysUntilExpiry: 0, message: 'Token nao configurado' });
    }

    const url = `${META_CONFIG.baseUrl}/${META_CONFIG.apiVersion}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`;
    const response = await fetch(url);
    const json = await response.json() as Record<string, Record<string, unknown>>;

    if (json.data) {
      const { is_valid, expires_at, scopes } = json.data as { is_valid: boolean; expires_at: number; scopes: string[] };
      const now = Math.floor(Date.now() / 1000);
      const neverExpires = expires_at === 0;
      const secondsLeft = !neverExpires && expires_at > 0 ? expires_at - now : null;
      const daysLeft = secondsLeft !== null ? Math.floor(secondsLeft / 86400) : null;

      res.json({
        valid: is_valid,
        daysUntilExpiry: neverExpires ? 999 : (daysLeft ?? 0),
        neverExpires,
        expiresAt: !neverExpires && expires_at > 0 ? new Date(expires_at * 1000).toISOString() : null,
        scopes: scopes || [],
        message: neverExpires
          ? 'Token permanente'
          : is_valid
            ? `Token valido, expira em ${daysLeft} dias`
            : 'Token invalido ou expirado',
      });
    } else {
      res.json({ valid: false, daysUntilExpiry: 0, message: 'Nao foi possivel verificar o token' });
    }
  } catch (error) {
    // Fallback: tenta testConnection se debug_token falhar
    try {
      const result = await metaApi.testConnection();
      res.json({
        valid: result.success,
        daysUntilExpiry: result.success ? -1 : 0,
        message: result.success ? 'Token funcional (expiracao desconhecida)' : result.message,
      });
    } catch {
      res.json({ valid: false, daysUntilExpiry: 0, message: 'Erro ao verificar token: ' + String(error) });
    }
  }
});

// ====== Test Connection ======

apiRouter.get('/test-connection', async (_req, res) => {
  try {
    const result = await metaApi.testConnection();
    const match = result.message.match(/"name":"([^"]+)"/);
    res.json({ success: result.success, accountName: match ? match[1] : '', message: result.message });
  } catch (error) {
    res.json({ success: false, message: String(error) });
  }
});

// ====== Update Token ======

apiRouter.post('/update-token', (req, res) => {
  try {
    const parsed = tokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.json({ success: false, message: parsed.error.issues[0].message });
      return;
    }
    const { token } = parsed.data;
    const envPath = path.resolve('.env');
    if (fs.existsSync(envPath)) {
      let envContent = fs.readFileSync(envPath, 'utf-8');
      envContent = envContent.replace(/META_ACCESS_TOKEN=.*/, `META_ACCESS_TOKEN=${token}`);
      fs.writeFileSync(envPath, envContent, 'utf-8');
      process.env.META_ACCESS_TOKEN = token;
      metaApi.updateToken(token);
      res.json({ success: true });
    } else {
      res.json({ success: false, message: '.env nao encontrado' });
    }
  } catch (error) {
    res.json({ success: false, message: String(error) });
  }
});

// ====== Config ======

function loadConfig(): Record<string, unknown> {
  ensureDir(path.dirname(CONFIG_DB));
  if (fs.existsSync(CONFIG_DB)) {
    return JSON.parse(fs.readFileSync(CONFIG_DB, 'utf-8'));
  }
  return {
    dailyBudget: META_CONFIG.campaign.dailyBudget,
    objective: META_CONFIG.campaign.objective,
    currency: META_CONFIG.campaign.currency,
    bidStrategy: META_CONFIG.campaign.bidStrategy,
    targetRoas: META_CONFIG.performanceTargets.targetRoas,
    targetCpa: META_CONFIG.performanceTargets.targetCpa,
    maxFrequency: 3.0,
    minCtr: 0.8,
    accountId: META_CONFIG.adAccountId,
    pageId: process.env.META_PAGE_ID || '',
    tokenPreview: process.env.META_ACCESS_TOKEN
      ? process.env.META_ACCESS_TOKEN.substring(0, 8) + '***'
      : '',
  };
}

apiRouter.get('/config', (_req, res) => {
  const cfg = loadConfig();
  cfg.accountId = META_CONFIG.adAccountId;
  cfg.pageId = process.env.META_PAGE_ID || '';
  cfg.tokenPreview = process.env.META_ACCESS_TOKEN
    ? process.env.META_ACCESS_TOKEN.substring(0, 8) + '***'
    : '';
  res.json(cfg);
});

apiRouter.post('/config', (req, res) => {
  try {
    ensureDir(path.dirname(CONFIG_DB));
    const existing = loadConfig();
    const updated = { ...existing, ...req.body };
    fs.writeFileSync(CONFIG_DB, JSON.stringify(updated, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false, error: String(error) });
  }
});

// ====== Personas ======

apiRouter.get('/personas', (_req, res) => {
  res.json(PERSONAS.map((p) => ({ id: p.id, name: p.name, description: p.description })));
});

// ====== Creatives ======

function loadCreativesDb(): Record<string, unknown>[] {
  ensureDir(path.dirname(CREATIVES_DB));
  if (fs.existsSync(CREATIVES_DB)) {
    return JSON.parse(fs.readFileSync(CREATIVES_DB, 'utf-8'));
  }
  return [];
}

function saveCreativesDb(list: Record<string, unknown>[]) {
  ensureDir(path.dirname(CREATIVES_DB));
  fs.writeFileSync(CREATIVES_DB, JSON.stringify(list, null, 2), 'utf-8');
}

apiRouter.get('/creatives', (_req, res) => {
  res.json(loadCreativesDb());
});

apiRouter.post('/creatives', upload.single('image'), (req, res) => {
  try {
    ensureDir(CREATIVES_DIR);
    const list = loadCreativesDb();
    const id = 'creative_' + Date.now();

    let imageUrl = '';
    let imagePath = '';

    if (req.file) {
      imagePath = req.file.path;
      imageUrl = '/uploads/' + req.file.filename;
    }

    const creative = {
      id,
      name: req.body.name || '',
      headline: req.body.headline || '',
      bodyText: req.body.bodyText || '',
      personaId: req.body.personaId || '',
      callToAction: req.body.callToAction || 'LEARN_MORE',
      landingPage: req.body.landingPage || '',
      imagePath,
      imageUrl,
      uploadedToMeta: false,
      createdAt: new Date().toISOString(),
    };

    list.push(creative);
    saveCreativesDb(list);
    res.json({ success: true, creative });
  } catch (error) {
    res.json({ success: false, error: String(error) });
  }
});

apiRouter.delete('/creatives/:id', (req, res) => {
  try {
    let list = loadCreativesDb();
    const creative = list.find((c) => c.id === req.params.id);
    if (creative && creative.imagePath) {
      const imgPath = creative.imagePath as string;
      if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
    }
    list = list.filter((c) => c.id !== req.params.id);
    saveCreativesDb(list);
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false, error: String(error) });
  }
});

// ====== Deploy ======

apiRouter.post('/deploy', async (req, res) => {
  try {
    const parsed = deploySchema.safeParse(req.body);
    if (!parsed.success) {
      res.json({ success: false, error: 'Dados invalidos: ' + parsed.error.issues.map((e: { message: string }) => e.message).join(', ') });
      return;
    }
    const campConfig = parsed.data.campaign;
    const pageId = process.env.META_PAGE_ID || '';

    if (!pageId) {
      return res.json({ success: false, error: 'META_PAGE_ID nao configurado no .env' });
    }

    if (!META_CONFIG.accessToken) {
      return res.json({ success: false, error: 'META_ACCESS_TOKEN nao configurado no .env' });
    }

    const list = loadCreativesDb();
    const pending = list.filter((c) => !c.uploadedToMeta);

    if (pending.length === 0) {
      return res.json({ success: false, error: 'Nenhum criativo para fazer deploy. Adicione criativos na aba Criativos.' });
    }

    const campaignName = campConfig?.name || 'Auto Campaign - ' + new Date().toISOString().split('T')[0];
    const dailyBudget = campConfig?.dailyBudget || META_CONFIG.campaign.dailyBudget;
    const objective = campConfig?.objective || META_CONFIG.campaign.objective;

    const logLines: string[] = [];
    logLines.push(`[Deploy] Campanha: ${campaignName}`);
    logLines.push(`[Deploy] Objetivo: ${objective} | Budget: R$${(dailyBudget / 100).toFixed(2)}/dia`);
    logLines.push(`[Deploy] ${pending.length} criativos para enviar`);
    logLines.push('');

    // ETAPA 1: Criar campanha no Meta
    logLines.push('[1/4] Criando campanha no Meta Ads...');
    const metaCampaign = await createMainCampaign({
      name: campaignName,
      objective,
      dailyBudget,
    });
    logLines.push(`   Campanha criada: ${metaCampaign.id} (PAUSED)`);
    logLines.push('');

    // ETAPA 2: Criar Ad Set com targeting da campanha configurada
    logLines.push('[2/4] Criando ad set com segmentacao...');

    const targeting: Record<string, unknown> = {};
    if (campConfig?.ageMin) targeting.age_min = campConfig.ageMin;
    if (campConfig?.ageMax) targeting.age_max = campConfig.ageMax;
    if (campConfig?.gender && campConfig.gender !== 0) targeting.genders = [campConfig.gender];

    if (campConfig?.cities && campConfig.cities.length > 0) {
      targeting.geo_locations = {
        cities: campConfig.cities.map((c: { city: string; state: string }) => ({
          key: c.city,
          name: c.city,
          region: c.state,
          country: 'BR',
        })),
      };
    } else {
      targeting.geo_locations = { countries: ['BR'] };
    }

    if (campConfig?.interests && campConfig.interests.length > 0) {
      targeting.flexible_spec = [{
        interests: campConfig.interests.map((name: string) => ({ name })),
      }];
    }

    targeting.publisher_platforms = ['facebook', 'instagram'];
    targeting.facebook_positions = ['feed', 'right_hand_column'];
    targeting.instagram_positions = ['stream', 'story', 'reels'];

    const adSetParams = {
      name: `AdSet - ${campaignName}`,
      campaign_id: metaCampaign.id,
      targeting,
      billing_event: 'IMPRESSIONS',
      optimization_goal: 'OFFSITE_CONVERSIONS',
      status: META_CONFIG.campaign.status,
      daily_budget: dailyBudget,
      ...(campConfig?.startDate ? { start_time: new Date(campConfig.startDate).toISOString() } : {}),
      ...(campConfig?.endDate ? { end_time: new Date(campConfig.endDate).toISOString() } : {}),
    };

    const adSetResponse = await metaApi.createAdSet(adSetParams);
    if (adSetResponse.error) {
      throw new Error(`Erro ao criar ad set: ${adSetResponse.error.message}`);
    }
    const adSetId = (adSetResponse as Record<string, unknown>).id as string;
    const adSets = [{ id: adSetId, name: adSetParams.name, personaId: '' }];

    logLines.push(`   Ad set criado: ${adSetId}`);
    if (campConfig?.cities?.length) logLines.push(`   Regioes: ${campConfig.cities.length} municipio(s)`);
    if (campConfig?.interests?.length) logLines.push(`   Interesses: ${campConfig.interests.join(', ')}`);
    logLines.push('');

    // ETAPA 3: Upload criativos para Meta
    logLines.push('[3/4] Fazendo upload dos criativos...');

    const creativesToUpload: Creative[] = pending.map((c) => ({
      id: c.id as string,
      name: c.name as string,
      imagePath: c.imagePath as string,
      headline: c.headline as string,
      bodyText: c.bodyText as string,
      callToAction: c.callToAction as string,
      landingPage: c.landingPage as string,
      personaId: c.personaId as string,
      uploadedToMeta: false,
    }));

    const uploadResults = await uploadAllCreatives(creativesToUpload, pageId);
    logLines.push(`   ${uploadResults.length}/${pending.length} criativos enviados`);
    logLines.push('');

    // Atualizar DB com status de upload
    for (const creative of creativesToUpload) {
      if (creative.uploadedToMeta) {
        const dbItem = list.find((c) => c.id === creative.id);
        if (dbItem) {
          dbItem.uploadedToMeta = true;
          dbItem.metaCreativeId = creative.metaCreativeId;
          dbItem.imageHash = creative.imageHash;
        }
      }
    }
    saveCreativesDb(list);

    // ETAPA 4: Criar Ads
    logLines.push('[4/4] Criando ads...');
    const ads = await createAllAds(creativesToUpload, adSets, uploadResults);
    logLines.push(`   ${ads.length} ads criados (todos PAUSED)`);
    logLines.push('');

    // Gerar relatorio
    generateDeployReport(metaCampaign.id, adSets, uploadResults, ads);

    logLines.push('='.repeat(50));
    logLines.push('DEPLOY COMPLETO!');
    logLines.push(`Campanha: ${metaCampaign.id}`);
    logLines.push(`Ad Sets: ${adSets.length} | Criativos: ${uploadResults.length} | Ads: ${ads.length}`);
    logLines.push('');
    logLines.push('Todos os ads estao PAUSED. Revise no Ads Manager antes de ativar!');

    res.json({
      success: true,
      log: logLines.join('\n'),
      campaignId: metaCampaign.id,
      summary: {
        adSets: adSets.length,
        creatives: uploadResults.length,
        ads: ads.length,
      },
    });
  } catch (error) {
    console.error('[Deploy] Erro:', error);
    res.json({ success: false, error: String(error) });
  }
});

// ====== Metrics ======

function computeTotals(performances: ReturnType<typeof classifyPerformance>) {
  const totals = performances.reduce(
    (acc, p) => ({
      spend: acc.spend + p.spend,
      impressions: acc.impressions + p.impressions,
      reach: acc.reach + p.reach,
      clicks: acc.clicks + p.clicks,
      conversions: acc.conversions + p.conversions,
    }),
    { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0 }
  );
  return {
    ...totals,
    ctr: totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0,
    cpc: totals.clicks > 0 ? totals.spend / totals.clicks : 0,
    cpm: totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : 0,
    cpa: totals.conversions > 0 ? totals.spend / totals.conversions : 0,
    roas: performances.length > 0 ? performances.reduce((sum, p) => sum + p.roas, 0) / performances.length : 0,
    frequency: performances.length > 0 ? performances.reduce((sum, p) => sum + p.frequency, 0) / performances.length : 0,
  };
}

apiRouter.get('/metrics', async (req, res) => {
  try {
    const period = (req.query.period as string) || 'daily';
    const since = req.query.since as string;
    const until = req.query.until as string;

    let fetchOpts: Parameters<typeof fetchDailyPerformance>[0];
    if (since && until) {
      fetchOpts = { timeRange: { since, until }, level: 'campaign' };
    } else {
      const datePreset = period === 'weekly' ? 'last_7d' : period === 'monthly' ? 'last_30d' : 'today';
      fetchOpts = { datePreset, level: 'campaign' };
    }

    const rawPerf = await fetchDailyPerformance(fetchOpts);
    const performances = classifyPerformance(rawPerf);
    const metrics = computeTotals(performances);

    // Extra metrics for the new dashboard
    const link_clicks = performances.reduce((s, p) => s + (p.clicks || 0), 0);
    const page_views = performances.reduce((s, p) => s + (p.conversions || 0), 0); // approximate
    const cost_per_page_view = page_views > 0 ? metrics.spend / page_views : 0;

    res.json({
      period,
      metrics: {
        ...metrics,
        budget: metrics.spend, // budget = total spend for the period
        link_clicks,
        page_views,
        cost_per_page_view,
      },
      campaigns: performances,
    });
  } catch (error) {
    const empty = { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0, ctr: 0, cpc: 0, cpm: 0, cpa: 0, roas: 0, frequency: 0, budget: 0, link_clicks: 0, page_views: 0, cost_per_page_view: 0 };
    res.json({ period: (req.query.period as string) || 'daily', metrics: empty, campaigns: [], warning: 'Nao foi possivel conectar a Meta API: ' + String(error) });
  }
});

apiRouter.get('/campaigns', async (req, res) => {
  try {
    const since = req.query.since as string;
    const until = req.query.until as string;
    let fetchOpts: Parameters<typeof fetchDailyPerformance>[0];
    if (since && until) {
      fetchOpts = { timeRange: { since, until }, level: 'campaign' };
    } else {
      fetchOpts = { datePreset: 'last_7d', level: 'campaign' };
    }
    const rawPerf = await fetchDailyPerformance(fetchOpts);
    res.json(classifyPerformance(rawPerf));
  } catch (error) {
    res.json([]);
  }
});

apiRouter.get('/chart-data', async (req, res) => {
  try {
    const since = req.query.since as string;
    const until = req.query.until as string;
    let fetchSince: string;
    let fetchUntil: string;

    if (since && until) {
      fetchSince = since;
      fetchUntil = until;
    } else {
      const days = parseInt((req.query.period as string) || '7', 10);
      const today = new Date();
      const start = new Date(today);
      start.setDate(today.getDate() - days);
      fetchSince = start.toISOString().split('T')[0];
      fetchUntil = today.toISOString().split('T')[0];
    }

    const rawPerf = await fetchDailyPerformance({
      timeRange: { since: fetchSince, until: fetchUntil },
      level: 'campaign',
    });

    const byDate = new Map<string, typeof rawPerf>();
    for (const p of rawPerf) {
      const existing = byDate.get(p.dateStart) || [];
      existing.push(p);
      byDate.set(p.dateStart, existing);
    }

    const labels: string[] = [];
    const reach: number[] = [];
    const frequency: number[] = [];
    const cpa: number[] = [];
    const budget: number[] = [];
    const spend: number[] = [];
    const impressions: number[] = [];
    const cpm: number[] = [];
    const link_clicks: number[] = [];
    const cpc: number[] = [];
    const ctr: number[] = [];
    const clicks: number[] = [];
    const page_views: number[] = [];
    const cost_per_page_view: number[] = [];

    for (const date of [...byDate.keys()].sort()) {
      const dayPerf = byDate.get(date) || [];
      const daySpend = dayPerf.reduce((s, p) => s + p.spend, 0);
      const dayImpressions = dayPerf.reduce((s, p) => s + p.impressions, 0);
      const dayClicks = dayPerf.reduce((s, p) => s + p.clicks, 0);
      const dayConversions = dayPerf.reduce((s, p) => s + p.conversions, 0);
      const dayReach = dayPerf.reduce((s, p) => s + p.reach, 0);

      labels.push(date);
      reach.push(dayReach);
      frequency.push(dayPerf.length > 0 ? dayPerf.reduce((s, p) => s + p.frequency, 0) / dayPerf.length : 0);
      cpa.push(dayConversions > 0 ? daySpend / dayConversions : 0);
      budget.push(daySpend);
      spend.push(daySpend);
      impressions.push(dayImpressions);
      cpm.push(dayImpressions > 0 ? (daySpend / dayImpressions) * 1000 : 0);
      link_clicks.push(dayClicks);
      cpc.push(dayClicks > 0 ? daySpend / dayClicks : 0);
      ctr.push(dayImpressions > 0 ? (dayClicks / dayImpressions) * 100 : 0);
      clicks.push(dayClicks);
      page_views.push(dayConversions);
      cost_per_page_view.push(dayConversions > 0 ? daySpend / dayConversions : 0);
    }

    res.json({ labels, reach, frequency, cpa, budget, spend, impressions, cpm, link_clicks, cpc, ctr, clicks, page_views, cost_per_page_view });
  } catch (error) {
    res.json({ labels: [], spend: [], roas: [], impressions: [], conversions: [] });
  }
});

// ====== Análise de Área ======

apiRouter.get('/analise', async (req, res) => {
  try {
    const period = (req.query.period as string) || 'last_7d';
    const since = req.query.since as string | undefined;
    const until = req.query.until as string | undefined;

    const fetchOpts = period === 'custom' && since && until
      ? { timeRange: { since, until }, level: 'campaign' as const }
      : { datePreset: period, level: 'campaign' as const };

    const rawCampaigns = await fetchDailyPerformance(fetchOpts);
    const campaigns = classifyPerformance(rawCampaigns);

    const fetchOptsAds = period === 'custom' && since && until
      ? { timeRange: { since, until }, level: 'ad' as const }
      : { datePreset: period, level: 'ad' as const };

    const rawAds = await fetchDailyPerformance(fetchOptsAds);
    const classifiedAds = classifyPerformance(rawAds);

    // Agregar ads por adId (multiplas entradas por dia)
    const adMap = new Map<string, (typeof classifiedAds)[0]>();
    for (const ad of classifiedAds) {
      const existing = adMap.get(ad.adId);
      if (existing) {
        existing.spend += ad.spend;
        existing.impressions += ad.impressions;
        existing.clicks += ad.clicks;
        existing.conversions += ad.conversions;
        existing.reach += ad.reach;
        existing.ctr = existing.impressions > 0 ? (existing.clicks / existing.impressions) * 100 : 0;
        existing.cpa = existing.conversions > 0 ? existing.spend / existing.conversions : 0;
        if (ad.roas > 0) existing.roas = ad.roas;
        if (ad.frequency > existing.frequency) existing.frequency = ad.frequency;
      } else {
        adMap.set(ad.adId, { ...ad });
      }
    }
    const aggregatedAds = [...adMap.values()];

    const adsWithSpend = aggregatedAds.filter(a => a.spend > 0);
    const topAds = [...adsWithSpend].sort((a, b) => b.roas - a.roas).slice(0, 5);
    const worstAds = [...adsWithSpend].sort((a, b) => a.roas - b.roas).slice(0, 5);

    const fatigueAlerts = aggregatedAds
      .filter(a => a.frequency > 3.0 || (a.ctr < 0.5 && a.impressions > 1000))
      .map(a => ({
        adId: a.adId,
        adName: a.adName,
        frequency: a.frequency,
        ctr: a.ctr,
        reason: a.frequency > 3.0 ? 'Frequencia alta (' + a.frequency.toFixed(1) + ')' : 'CTR muito baixo',
      }));

    const recommendations: Array<{ type: string; title: string; description: string }> = [];
    const totals = computeTotals(campaigns);

    const criticalCount = campaigns.filter(c => c.classification === 'critical').length;
    const excellentCount = campaigns.filter(c => c.classification === 'excellent').length;

    if (criticalCount > 0) {
      recommendations.push({
        type: 'critical',
        title: criticalCount + ' campanha(s) em estado critico',
        description: 'Considere pausar ou realocar verba dessas campanhas para as que estao performando melhor.',
      });
    }
    if (fatigueAlerts.length > 0) {
      recommendations.push({
        type: 'warning',
        title: fatigueAlerts.length + ' ad(s) com sinais de fadiga',
        description: 'Ads com frequencia alta ou CTR caindo. Considere novos criativos ou pausar temporariamente.',
      });
    }
    if (excellentCount > 0) {
      recommendations.push({
        type: 'success',
        title: excellentCount + ' campanha(s) com ROAS excelente',
        description: 'Essas campanhas estao acima da meta. Considere aumentar o orcamento para escalar.',
      });
    }
    if (totals.frequency > 3.0) {
      recommendations.push({
        type: 'warning',
        title: 'Frequencia media alta (' + totals.frequency.toFixed(1) + ')',
        description: 'Publico vendo mesmos anuncios com frequencia alta. Hora de renovar criativos.',
      });
    }

    res.json({ period, totals, campaigns, topAds, worstAds, fatigueAlerts, recommendations });
  } catch (error) {
    res.json({ error: 'Nao foi possivel conectar a Meta API. Verifique seu token na aba Central. Detalhe: ' + String(error) });
  }
});

// ====== Pending Actions ======

apiRouter.get('/pending-actions', (_req, res) => {
  res.json(loadPendingActions());
});

apiRouter.post('/pending-actions/:id/approve', async (req, res) => {
  try {
    res.json({ success: await approveAction(req.params.id) });
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

apiRouter.post('/pending-actions/:id/reject', (req, res) => {
  res.json({ success: rejectAction(req.params.id) });
});

// ====== Reports ======

apiRouter.get('/reports', (_req, res) => {
  try {
    if (!fs.existsSync(REPORTS_DIR)) return res.json([]);
    const files = fs.readdirSync(REPORTS_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort().reverse()
      .map((f) => ({
        filename: f,
        type: f.startsWith('daily') ? 'daily' : f.startsWith('weekly') ? 'weekly' : 'monthly',
        date: f.replace(/^(daily|weekly|monthly)-/, '').replace('.json', ''),
      }));
    res.json(files);
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

apiRouter.get('/reports/:filename', (req, res) => {
  try {
    // Prevenir path traversal
    const filename = path.basename(req.params.filename);
    if (filename !== req.params.filename || !filename.endsWith('.json')) {
      res.status(400).json({ error: 'Nome de arquivo invalido' });
      return;
    }
    const filePath = path.join(REPORTS_DIR, filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Nao encontrado' });
    res.json(JSON.parse(fs.readFileSync(filePath, 'utf-8')));
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

apiRouter.post('/reports/generate-monthly', async (_req, res) => {
  try {
    const report = await generateMonthlyReport();
    res.json({ success: true, report });
  } catch (error) {
    console.error('[Report] Erro ao gerar relatorio mensal:', error);
    res.status(500).json({ success: false, error: String(error) });
  }
});

// ====== Token Management ======

// Inspecionar token atual
apiRouter.get('/token/inspect', async (_req, res) => {
  try {
    const info = await inspectToken();
    res.json(info);
  } catch (error) {
    res.json({ error: String(error) });
  }
});

// Auto-refresh: verifica e renova se necessário
apiRouter.post('/token/auto-refresh', async (_req, res) => {
  try {
    const result = await autoRefreshToken();
    res.json(result);
  } catch (error) {
    res.json({ action: 'error', message: String(error) });
  }
});

// Trocar token atual por long-lived
apiRouter.post('/token/exchange-long-lived', async (_req, res) => {
  try {
    const result = await exchangeForLongLivedToken();
    res.json(result);
  } catch (error) {
    res.json({ success: false, error: String(error) });
  }
});

// Obter page token permanente
apiRouter.post('/token/page-token', async (_req, res) => {
  try {
    const result = await getPageToken();
    res.json(result);
  } catch (error) {
    res.json({ success: false, error: String(error) });
  }
});

// Histórico de renovações
apiRouter.get('/token/history', (_req, res) => {
  res.json(getTokenHistory());
});

