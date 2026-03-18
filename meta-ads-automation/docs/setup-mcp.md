# Guia: Configuracao do MCP Meta Ads (Opcional)

O MCP (Model Context Protocol) permite que o Claude acesse dados em tempo real da sua conta Meta Ads. E opcional mas altamente recomendado para monitoramento avancado.

---

## Opcao 1: meta-ads-mcp (Gratuito, Self-hosted)

Repositorio: **pipeboard-co/meta-ads-mcp** no GitHub

### Instalacao

1. Clone o repositorio:
   ```bash
   git clone https://github.com/pipeboard-co/meta-ads-mcp.git
   cd meta-ads-mcp
   ```

2. Instale as dependencias:
   ```bash
   npm install
   ```

3. Configure as credenciais:
   - Crie um arquivo `.env` no diretorio do meta-ads-mcp
   - Adicione seu `META_ACCESS_TOKEN`

4. Inicie o servidor:
   ```bash
   npm start
   ```

### Vantagens
- Gratuito e open-source
- Seu token nunca sai da sua maquina
- Controle total sobre os dados

## Opcao 2: Pipeboard (Pago, Sem Codigo)

1. Acesse **pipeboard.co**
2. Conecte sua conta Meta Ads via OAuth
3. O Pipeboard fornecera uma URL de servidor MCP
4. Adicione essa URL ao Claude Code ou Antigravity

### Vantagens
- Sem necessidade de instalar nada
- Interface visual para configuracao
- Suporte tecnico incluido

---

## Testar a Conexao

Apos configurar qualquer uma das opcoes, teste com um prompt simples:

> "Mostre o gasto de ontem em todas as campanhas"

Se retornar dados reais da sua conta, esta funcionando!
