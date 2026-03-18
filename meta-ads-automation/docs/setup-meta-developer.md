# Guia: Configuracao do Meta Ads para API

Este guia vai te levar passo a passo para configurar tudo que voce precisa no Meta para que o sistema funcione.

---

## Passo 1: Criar Conta de Desenvolvedor Meta

1. Acesse **developers.facebook.com**
2. Faca login com sua conta do Facebook (a mesma que tem acesso ao Ads Manager)
3. Aceite os termos de desenvolvedor se solicitado
4. Voce sera redirecionado para o dashboard de desenvolvedor

## Passo 2: Criar um Aplicativo

1. No dashboard, clique em **"Criar Aplicativo"** (ou "Create App")
2. Na tela de selecao:
   - **Caso de uso**: Selecione **"Other"** (Outro)
   - **Tipo de aplicativo**: Selecione **"Business"** (Negocio)
3. Preencha:
   - **Nome do app**: Algo como "Marketing Automation" ou "Meu Trafego Pago"
   - **Email de contato**: Seu email
   - **Business Account**: Selecione sua conta de negocio (se tiver)
4. Clique em **"Criar Aplicativo"**

## Passo 3: Adicionar a Marketing API

1. No dashboard do seu app recem-criado, va em **"Adicionar Produtos"**
2. Encontre **"Marketing API"** e clique em **"Configurar"**
3. Pronto! A Marketing API esta habilitada no seu app

## Passo 4: Obter o Ad Account ID

1. Abra o **Meta Ads Manager** (business.facebook.com/adsmanager)
2. Olhe na **barra de URL** do navegador
3. Encontre o numero apos `act=` na URL
   - Exemplo: `...adsmanager/manage/campaigns?act=123456789...`
   - Seu Ad Account ID e: `act_123456789`
4. Copie este valor e salve

## Passo 5: Obter o Business ID

1. Acesse **business.facebook.com/settings**
2. Na barra lateral esquerda, clique em **"Informacoes do Negocio"** (Business Info)
3. O **Business ID** aparece na pagina, geralmente um numero longo
4. Copie este valor e salve

## Passo 6: Gerar o Access Token

1. Volte ao **dashboard do seu app** em developers.facebook.com
2. No menu lateral, va em **Marketing API > Tools**
3. Na secao de permissoes, selecione TODAS as seguintes:
   - `ads_management`
   - `ads_read`
   - `business_management` (opcional, mas recomendado)
4. Clique em **"Get Token"** (Obter Token)
5. Copie o token gerado

> **IMPORTANTE**: Este token expira em aproximadamente **60 dias**!
> Coloque um lembrete no calendario para renovar.
> Quando expirar, basta repetir este Passo 6 e atualizar o arquivo `.env`

## Passo 7: Salvar no Projeto

1. Na pasta do projeto, copie o arquivo `.env.example` para `.env`:
   ```bash
   cp .env.example .env
   ```
2. Abra o `.env` e preencha:
   ```
   META_AD_ACCOUNT_ID=act_SEU_ID_AQUI
   META_BUSINESS_ID=SEU_BUSINESS_ID_AQUI
   META_ACCESS_TOKEN=SEU_TOKEN_AQUI
   ```

## Verificacao

Apos preencher, rode o script de setup para validar:
```bash
npm run setup
```

Se tudo estiver correto, voce vera uma mensagem de sucesso confirmando que as credenciais estao funcionando.

---

## Problemas Comuns

| Problema | Solucao |
|---|---|
| "Invalid OAuth access token" | Token expirou. Gere um novo no Passo 6 |
| "User does not have permission" | Verifique se voce e admin da conta de anuncios |
| "App not approved" | Para uso proprio nao precisa de aprovacao. Verifique se o app esta em modo "Development" |
| Nao encontro o Ad Account ID | Certifique-se de estar logado na conta correta do Ads Manager |
