# GUIA COMPLETO: Como Obter as 5 Credenciais

Voce precisa de 5 chaves para o sistema funcionar.
Siga na ordem abaixo - leva de 15 a 30 minutos no total.

```
Credencial               Onde obter                         Tempo estimado
---------------------------------------------------------------------
1. META_AD_ACCOUNT_ID    Ads Manager (URL)                  2 min
2. META_BUSINESS_ID      Business Settings                  2 min
3. META_PAGE_ID          Sua Facebook Page                  2 min
4. META_ACCESS_TOKEN     App Developer > Marketing API      10-15 min
5. GEMINI_API_KEY        aistudio.google.com                3 min
```

---

## CREDENCIAL 1: META_AD_ACCOUNT_ID

O que e: O ID da sua conta de anuncios no Meta.

### Passo a passo:

1. Abra o navegador e va para:
   ```
   https://adsmanager.facebook.com
   ```
2. Faca login com sua conta do Facebook (a mesma que gerencia seus anuncios)

3. Quando o Ads Manager abrir, olhe para a **barra de URL** do navegador

4. Na URL, procure por `act=` seguido de numeros:
   ```
   https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=123456789012&...
                                                                   ^^^^^^^^^^^^^
                                                                   ESSE NUMERO
   ```

5. O seu Ad Account ID e: `act_` + esse numero
   ```
   Exemplo: act_123456789012
   ```

6. **Copie e salve em algum lugar** (bloco de notas, por exemplo)

### Se nao encontrar:
- Verifique se voce esta logado na conta certa do Facebook
- Se voce tem mais de uma conta de anuncios, cada uma tem um ID diferente
- O numero vem logo apos `act=` e vai ate o proximo `&`

---

## CREDENCIAL 2: META_BUSINESS_ID

O que e: O ID da sua conta Business (Gerenciador de Negocios).

### Passo a passo:

1. Abra no navegador:
   ```
   https://business.facebook.com/settings
   ```

2. Faca login se necessario (mesma conta do Facebook)

3. Voce vai cair nas configuracoes do Business Manager

4. No menu lateral esquerdo, procure **"Informacoes do Negocio"** (ou "Business Info")

5. O **Business ID** aparece na pagina principal - e um numero longo, tipo:
   ```
   123456789012345
   ```

6. **Copie e salve**

### Alternativa (se nao encontrar):
- Na barra de URL de qualquer pagina do Business Manager, procure por `business_id=`
- Ou acesse: `https://business.facebook.com/latest/settings/business_info`
- O ID tambem aparece no rodape da pagina em algumas versoes

### Se voce NAO tem um Business Manager:
1. Acesse `https://business.facebook.com`
2. Clique em "Criar Conta"
3. Preencha o nome da empresa, seu nome e email
4. Depois volte ao passo 1 acima

---

## CREDENCIAL 3: META_PAGE_ID

O que e: O ID da sua pagina do Facebook (necessario para publicar anuncios).

### Passo a passo:

**Metodo 1 - Pelo Facebook (mais facil):**

1. Abra sua **Pagina do Facebook** (nao seu perfil pessoal, a PAGINA da empresa)

2. Clique em **"Sobre"** ou **"About"** no menu da pagina

3. Role ate o final - o Page ID aparece la embaixo

**Metodo 2 - Pela URL:**

1. Abra sua Pagina do Facebook

2. Olhe a URL:
   - Se for tipo `facebook.com/SuaEmpresa` → use o Metodo 3
   - Se for tipo `facebook.com/profile.php?id=123456789` → o numero e seu Page ID

**Metodo 3 - Pelo Business Manager (mais confiavel):**

1. Acesse: `https://business.facebook.com/settings/pages`

2. Clique na sua pagina na lista

3. O **Page ID** aparece logo abaixo do nome da pagina

4. **Copie e salve**

### Se voce NAO tem uma pagina:
Voce PRECISA de uma Facebook Page para rodar anuncios. Para criar:
1. No Facebook, clique em "Paginas" no menu lateral
2. Clique em "Criar nova Pagina"
3. Preencha nome, categoria e descricao da empresa
4. Depois volte e pegue o Page ID

---

## CREDENCIAL 4: META_ACCESS_TOKEN

O que e: A chave que permite nosso sistema se comunicar com o Meta Ads.
Este e o passo mais longo, mas so precisa fazer uma vez (renovar a cada 60 dias).

### Parte A - Criar Conta de Desenvolvedor:

1. Abra no navegador:
   ```
   https://developers.facebook.com
   ```

2. Faca login com sua conta do Facebook

3. Se for sua primeira vez, ele vai pedir para **aceitar os termos de desenvolvedor**
   - Aceite normalmente, e gratuito

4. Voce vai cair no **dashboard de desenvolvedor**

### Parte B - Criar um Aplicativo:

1. No dashboard, clique no botao **"Criar Aplicativo"** (ou "Create App")

2. Na primeira tela vai perguntar o caso de uso:
   - Selecione **"Other"** (Outro)
   - Clique em "Avançar"

3. Na segunda tela, tipo de aplicativo:
   - Selecione **"Business"** (Negocio)
   - Clique em "Avançar"

4. Preencha os dados:
   - **Nome do app**: `Marketing Automation` (ou qualquer nome que faca sentido pra voce)
   - **Email de contato**: Seu email
   - **Conta Business**: Selecione sua conta (se aparecer)
   - Clique em **"Criar Aplicativo"**

5. Vai pedir sua senha do Facebook - digite e confirme

6. Pronto! O app foi criado

### Parte C - Adicionar Marketing API ao App:

1. No dashboard do app recem-criado, procure a secao **"Adicionar Produtos"** ou **"Add Products"**

2. Na lista de produtos, encontre **"Marketing API"**

3. Clique em **"Configurar"** ou **"Set Up"**

4. Pronto! A Marketing API esta habilitada

### Parte D - Gerar o Token:

1. No menu lateral do seu app, va em **"Marketing API"** > **"Tools"**
   (ou acesse diretamente a pagina de ferramentas da Marketing API)

2. Na secao de **Permissoes (Permissions)**, marque TODOS estes checkboxes:
   - [x] `ads_management`
   - [x] `ads_read`
   - [x] `pages_read_engagement` (pode ser util)
   - [x] `business_management` (opcional mas recomendado)

3. Clique no botao **"Get Token"** (Obter Token)

4. Um token longo vai aparecer - algo tipo:
   ```
   EAABsbCS1IHgBO5kZBFrZC5hT... (muito longo)
   ```

5. **COPIE TUDO e salve imediatamente!**

### IMPORTANTE sobre o Token:
- Esse token **EXPIRA em ~60 dias**
- Quando expirar, basta repetir a Parte D (ir em Tools e gerar novo token)
- Coloque um LEMBRETE no celular para daqui 50 dias renovar
- **NUNCA compartilhe** esse token com ninguem - ele da acesso total aos seus anuncios

---

## CREDENCIAL 5: GEMINI_API_KEY

O que e: A chave da API do Google Gemini, usada para gerar as imagens dos anuncios.

### Passo a passo:

1. Abra no navegador:
   ```
   https://aistudio.google.com
   ```

2. Faca login com sua **conta Google** (Gmail)

3. No menu lateral esquerdo, clique em **"Get API Key"** (Obter chave de API)

4. Clique em **"Create API Key"** (Criar chave de API)

5. Se pedir, selecione um projeto do Google Cloud:
   - Se nao tiver nenhum, ele vai criar um automaticamente
   - Ou clique em "Create project" para criar um novo

6. A chave sera gerada! Vai aparecer algo tipo:
   ```
   AIzaSyB1234567890abcdefghijk
   ```

7. **Copie e salve**

### Sobre custos:
- O Gemini tem um **tier gratuito** generoso
- Para o volume de imagens que vamos gerar, provavelmente nao vai custar nada
- Se ultrapassar o tier gratuito, o custo e muito baixo (centavos por dezenas de imagens)

---

## MONTANDO O .env

Agora que voce tem as 5 credenciais, me mande todas que eu configuro o sistema.

Formato esperado:
```
META_AD_ACCOUNT_ID=act_XXXXXXXX
META_BUSINESS_ID=XXXXXXXX
META_ACCESS_TOKEN=EAAB...token...longo
META_PAGE_ID=XXXXXXXX
GEMINI_API_KEY=AIza...
```

Apos configurar, vou rodar:
1. `npm run setup` - Valida se tudo esta funcionando
2. `npm run generate` - Gera criativos e sobe para o Meta

---

## CHECKLIST RAPIDO

Antes de me mandar as credenciais, confirme:

- [ ] Tenho uma conta no Facebook Ads Manager
- [ ] Tenho (ou criei) um Business Manager
- [ ] Tenho (ou criei) uma Facebook Page para a empresa
- [ ] Criei o app em developers.facebook.com
- [ ] Adicionei Marketing API ao app
- [ ] Gerei o Access Token com permissoes ads_management + ads_read
- [ ] Criei a API Key do Gemini em aistudio.google.com

---

## PROBLEMAS COMUNS

| Problema | Solucao |
|---|---|
| "Nao consigo acessar developers.facebook.com" | Verifique se sua conta Facebook nao esta restrita. Tente com outra conta |
| "Nao aparece Marketing API nos produtos" | Seu app precisa ser do tipo "Business". Crie um novo app |
| "Token invalido ao rodar setup" | O token pode ter expirado. Gere um novo em Marketing API > Tools |
| "Permissao negada no Ads Manager" | Voce precisa ser admin da conta de anuncios |
| "Nao tenho Business Manager" | Crie em business.facebook.com - e gratuito |
| "Nao tenho Facebook Page" | Crie uma pagina no Facebook primeiro - necessario para anunciar |
| "Gemini pede cartao de credito" | O tier gratuito NAO pede cartao. Se pedir, verifique se esta no aistudio.google.com (nao no Cloud Console) |
