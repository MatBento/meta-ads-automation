import { META_CONFIG } from '../../config/meta-config';
import * as path from 'path';

interface MetaApiResponse<T = Record<string, unknown>> {
  data?: T[];
  id?: string;
  error?: {
    message: string;
    type: string;
    code: number;
    fbtrace_id: string;
  };
  paging?: {
    cursors: { before: string; after: string };
    next?: string;
  };
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  params?: Record<string, string | number | boolean>;
  body?: Record<string, unknown> | FormData;
}

/**
 * Client para a Graph API do Meta Ads v21.0
 * Inclui rate limiting, retry com backoff exponencial e error handling.
 */
export class MetaApiClient {
  private baseUrl: string;
  private accessToken: string;
  private adAccountId: string;
  private lastRequestTime = 0;

  constructor() {
    this.baseUrl = `${META_CONFIG.baseUrl}/${META_CONFIG.apiVersion}`;
    this.accessToken = META_CONFIG.accessToken;
    this.adAccountId = META_CONFIG.adAccountId;
  }

  /** Atualiza o token em runtime (usado pelo dashboard) */
  updateToken(newToken: string) {
    this.accessToken = newToken;
  }

  /**
   * Aguarda para respeitar rate limits
   */
  private async throttle(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    const minDelay = META_CONFIG.rateLimiting.delayBetweenRequests;

    if (elapsed < minDelay) {
      await new Promise((resolve) => setTimeout(resolve, minDelay - elapsed));
    }

    this.lastRequestTime = Date.now();
  }

  /**
   * Faz uma requisicao para a Graph API com retry e backoff exponencial
   */
  async request<T = Record<string, unknown>>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<MetaApiResponse<T>> {
    const { method = 'GET', params = {}, body } = options;

    await this.throttle();

    const url = new URL(`${this.baseUrl}${endpoint}`);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < META_CONFIG.rateLimiting.retryAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout
      try {

        const fetchOptions: RequestInit = {
          method,
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
          } as Record<string, string>,
          signal: controller.signal,
        };

        if (body && !(body instanceof FormData)) {
          (fetchOptions.headers as Record<string, string>)['Content-Type'] = 'application/json';
          fetchOptions.body = JSON.stringify(body);
        } else if (body instanceof FormData) {
          fetchOptions.body = body;
        }

        const response = await fetch(url.toString(), fetchOptions);
        clearTimeout(timeoutId);

        // Validar HTTP status
        if (!response.ok && response.status !== 400) {
          // 400 pode conter erros da API com detalhes uteis, parse mesmo assim
          if (response.status === 429 || response.status === 503) {
            console.warn(
              `[Meta API] HTTP ${response.status}. Tentativa ${attempt + 1}/${META_CONFIG.rateLimiting.retryAttempts}. Aguardando...`
            );
            await new Promise((resolve) =>
              setTimeout(resolve, META_CONFIG.rateLimiting.retryDelay * Math.pow(2, attempt))
            );
            continue;
          }
        }

        const data = (await response.json()) as MetaApiResponse<T>;

        if (data.error) {
          // Rate limit hit (codes 17, 4, 32) - backoff exponencial
          if (data.error.code === 17 || data.error.code === 4 || data.error.code === 32) {
            console.warn(
              `[Meta API] Rate limit (code ${data.error.code}). Tentativa ${attempt + 1}/${META_CONFIG.rateLimiting.retryAttempts}. Aguardando...`
            );
            await new Promise((resolve) =>
              setTimeout(resolve, META_CONFIG.rateLimiting.retryDelay * Math.pow(2, attempt))
            );
            continue;
          }
          throw new Error(`Meta API Error: ${data.error.message} (code: ${data.error.code})`);
        }

        return data;
      } catch (error) {
        clearTimeout(timeoutId);
        lastError = error as Error;
        if (attempt < META_CONFIG.rateLimiting.retryAttempts - 1) {
          console.warn(`[Meta API] Erro na requisicao. Tentativa ${attempt + 1}. Aguardando...`);
          await new Promise((resolve) =>
            setTimeout(resolve, META_CONFIG.rateLimiting.retryDelay * Math.pow(2, attempt))
          );
        }
      }
    }

    throw lastError || new Error('Meta API: Todas as tentativas falharam');
  }

  // ===== CAMPANHAS =====

  async createCampaign(params: {
    name: string;
    objective: string;
    status: string;
    special_ad_categories: string[];
    daily_budget?: number;
    bid_strategy?: string;
    currency?: string;
  }) {
    return this.request(META_CONFIG.endpoints.campaigns(this.adAccountId), {
      method: 'POST',
      body: params,
    });
  }

  async getCampaigns(fields: string[] = ['id', 'name', 'status', 'daily_budget']) {
    return this.request(META_CONFIG.endpoints.campaigns(this.adAccountId), {
      params: { fields: fields.join(',') },
    });
  }

  async updateCampaign(campaignId: string, params: Record<string, unknown>) {
    return this.request(`/${campaignId}`, {
      method: 'POST',
      body: params,
    });
  }

  // ===== AD SETS =====

  async createAdSet(params: {
    name: string;
    campaign_id: string;
    targeting: Record<string, unknown>;
    billing_event: string;
    optimization_goal: string;
    status: string;
    daily_budget?: number;
  }) {
    return this.request(META_CONFIG.endpoints.adSets(this.adAccountId), {
      method: 'POST',
      body: params,
    });
  }

  async getAdSets(fields: string[] = ['id', 'name', 'status', 'daily_budget', 'targeting']) {
    return this.request(META_CONFIG.endpoints.adSets(this.adAccountId), {
      params: { fields: fields.join(',') },
    });
  }

  async updateAdSet(adSetId: string, params: Record<string, unknown>) {
    return this.request(`/${adSetId}`, {
      method: 'POST',
      body: params,
    });
  }

  // ===== ADS =====

  async createAd(params: {
    name: string;
    adset_id: string;
    creative: { creative_id: string };
    status: string;
  }) {
    return this.request(META_CONFIG.endpoints.ads(this.adAccountId), {
      method: 'POST',
      body: params,
    });
  }

  async getAds(fields: string[] = ['id', 'name', 'status', 'creative']) {
    return this.request(META_CONFIG.endpoints.ads(this.adAccountId), {
      params: { fields: fields.join(',') },
    });
  }

  async updateAd(adId: string, params: Record<string, unknown>) {
    return this.request(`/${adId}`, {
      method: 'POST',
      body: params,
    });
  }

  // ===== AD CREATIVES =====

  async createAdCreative(params: {
    name: string;
    object_story_spec: Record<string, unknown>;
    degrees_of_freedom_spec?: Record<string, unknown>;
  }) {
    return this.request(META_CONFIG.endpoints.adCreatives(this.adAccountId), {
      method: 'POST',
      body: params,
    });
  }

  // ===== IMAGENS =====

  /**
   * Upload de imagem via Graph API com deteccao automatica de MIME type.
   * Usa o mesmo mecanismo de auth (Bearer header) e rate limiting.
   */
  async uploadImage(imageBuffer: Buffer, filename: string) {
    await this.throttle();

    const ext = path.extname(filename).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    };
    const mimeType = mimeMap[ext] || 'image/png';

    const formData = new FormData();
    const blob = new Blob([new Uint8Array(imageBuffer)], { type: mimeType });
    formData.append('filename', blob, filename);

    const url = `${this.baseUrl}${META_CONFIG.endpoints.adImages(this.adAccountId)}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s para uploads

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
      },
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Upload falhou (HTTP ${response.status}): ${errorBody}`);
    }

    return response.json();
  }

  // ===== INSIGHTS / METRICAS =====

  async getInsights(
    objectId: string,
    params: {
      fields?: string[];
      date_preset?: string;
      time_range?: { since: string; until: string };
      time_increment?: number;
      level?: 'ad' | 'adset' | 'campaign' | 'account';
      breakdowns?: string[];
    } = {}
  ) {
    const queryParams: Record<string, string> = {};

    if (params.fields) {
      queryParams.fields = params.fields.join(',');
    } else {
      queryParams.fields = META_CONFIG.insightFields.join(',');
    }

    if (params.date_preset) queryParams.date_preset = params.date_preset;
    if (params.time_range) queryParams.time_range = JSON.stringify(params.time_range);
    if (params.time_increment) queryParams.time_increment = String(params.time_increment);
    if (params.level) queryParams.level = params.level;
    if (params.breakdowns) queryParams.breakdowns = params.breakdowns.join(',');

    return this.request(META_CONFIG.endpoints.insights(objectId), {
      params: queryParams,
    });
  }

  async getAccountInsights(params?: Parameters<typeof this.getInsights>[1]) {
    return this.getInsights(this.adAccountId, params);
  }

  // ===== TOKEN INFO =====

  /**
   * Consulta a data de expiracao real do token via /debug_token
   */
  async getTokenExpiry(): Promise<{ valid: boolean; daysUntilExpiry: number }> {
    try {
      const url = new URL(`${this.baseUrl}/debug_token`);
      url.searchParams.set('input_token', this.accessToken);

      const response = await fetch(url.toString(), {
        headers: { 'Authorization': `Bearer ${this.accessToken}` },
      });
      const data = await response.json() as {
        data?: { is_valid?: boolean; expires_at?: number };
      };

      if (data.data?.expires_at) {
        const expiresAt = data.data.expires_at * 1000; // seconds -> ms
        const now = Date.now();
        const daysLeft = Math.floor((expiresAt - now) / (1000 * 60 * 60 * 24));
        return { valid: data.data.is_valid !== false, daysUntilExpiry: Math.max(0, daysLeft) };
      }

      // Token sem expiracao (long-lived sem data) - assume valido
      return { valid: true, daysUntilExpiry: 90 };
    } catch {
      return { valid: false, daysUntilExpiry: 0 };
    }
  }

  // ===== UTILIDADES =====

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const response = await this.request(`/${this.adAccountId}`, {
        params: { fields: 'id,name,account_status,currency,timezone_name' },
      });

      if (response.error) {
        return { success: false, message: `Erro: ${response.error.message}` };
      }

      return {
        success: true,
        message: `Conexao OK! Conta: ${JSON.stringify(response)}`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Falha na conexao: ${(error as Error).message}`,
      };
    }
  }
}

// Singleton
export const metaApi = new MetaApiClient();
