/**
 * Client MCP para dados em tempo real do Meta Ads.
 *
 * Este modulo e OPCIONAL. Se o MCP nao estiver configurado,
 * o sistema usa a Graph API diretamente via meta-api.ts.
 *
 * Para configurar, siga o guia em docs/setup-mcp.md
 */

export interface McpConfig {
  serverUrl: string;
  enabled: boolean;
}

export class McpClient {
  private config: McpConfig;

  constructor(config?: Partial<McpConfig>) {
    this.config = {
      serverUrl: config?.serverUrl || process.env.MCP_SERVER_URL || '',
      enabled: config?.enabled ?? !!process.env.MCP_SERVER_URL,
    };
  }

  isEnabled(): boolean {
    return this.config.enabled && this.config.serverUrl.length > 0;
  }

  /**
   * Consulta metricas em tempo real via MCP
   * Fallback: retorna null e o sistema usa a Graph API diretamente
   */
  async queryMetrics(query: string): Promise<Record<string, unknown> | null> {
    if (!this.isEnabled()) {
      return null;
    }

    try {
      const response = await fetch(this.config.serverUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      if (!response.ok) {
        console.warn(`[MCP] Erro na consulta: ${response.status}`);
        return null;
      }

      return (await response.json()) as Record<string, unknown>;
    } catch (error) {
      console.warn(`[MCP] Falha na conexao: ${(error as Error).message}. Usando Graph API como fallback.`);
      return null;
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.isEnabled()) {
      return { success: false, message: 'MCP nao configurado (opcional). Usando Graph API diretamente.' };
    }

    try {
      const result = await this.queryMetrics('test connection');
      return {
        success: result !== null,
        message: result !== null ? 'MCP conectado com sucesso!' : 'MCP nao respondeu.',
      };
    } catch (error) {
      return {
        success: false,
        message: `Falha MCP: ${(error as Error).message}`,
      };
    }
  }
}

export const mcpClient = new McpClient();
