# Integracoes Recomendadas

## Skills do SkillsMP para Claude Code

### 1. claude-ads - Auditoria de Campanhas
**O que faz:** 186+ checks de auditoria para Meta/Google/LinkedIn Ads
**Instalacao:**
```bash
# Baixe o skill do GitHub
git clone https://github.com/AgriciDaniel/claude-ads.git ~/.claude/skills/claude-ads
```
**Uso:** Apos instalar, o Claude Code automaticamente ativa o skill quando voce pedir para auditar campanhas.
- Verifica event firing, CAPI deduplication, creative fatigue
- Analisa naming conventions, budget pacing, learning phase risks
- Gera scores e action items priorizados

### 2. meta-ads-analyzer - Analise em Tempo Real
**O que faz:** MCP server que puxa dados da Meta API para o contexto do Claude
**Instalacao:**
```bash
git clone https://github.com/mathiaschu/meta-ads-analyzer.git ~/.claude/skills/meta-ads-analyzer
```

### 3. code-review-excellence - Review de Codigo
**Instalacao:**
```bash
# Acesse: https://skillsmp.com/skills/wshobson-agents-plugins-developer-essentials-skills-code-review-excellence-skill-md
# Baixe e coloque em ~/.claude/skills/
```

### 4. security-review - Auditoria de Seguranca
**Instalacao:**
```bash
# Acesse: https://skillsmp.com/skills/bselee-murp-claude-skills-security-review-skill-md
# Baixe e coloque em ~/.claude/skills/
```

## Alertas (Configuracao Futura)

O sistema suporta as seguintes opcoes para alertas:

### Slack Webhook
Configure `SLACK_WEBHOOK_URL` no .env para receber alertas em um canal Slack.

### Telegram Bot
Configure `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID` no .env.

### Email (Nodemailer)
Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` no .env.

## Variaveis de Ambiente Novas

Apos a melhoria do sistema, as seguintes variaveis foram adicionadas ao `.env.example`:

| Variavel | Descricao | Default |
|----------|-----------|---------|
| `DASHBOARD_PASSWORD` | Senha do dashboard | Auto-gerada |
| `DASHBOARD_AUTH_STRICT` | Se true, todos os endpoints requerem auth | false |
| `MAX_TOTAL_DAILY_BUDGET` | Limite maximo de budget diario total (centavos) | 0 (desabilitado) |
| `LOG_LEVEL` | Nivel de log (debug/info/warn/error) | info |
