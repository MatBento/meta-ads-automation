/**
 * BRAND FILE - Arquivo de Marca
 *
 * Este e o arquivo mais importante do projeto. Define TUDO sobre sua marca
 * e sera referenciado por todos os scripts de geracao de criativos.
 *
 * INSTRUCOES: Substitua todos os [PLACEHOLDER] com as informacoes reais da sua marca.
 * Quanto mais detalhado, melhores serao os resultados dos anuncios gerados.
 */

// ============================================
// CORES DA MARCA
// ============================================
export const BRAND_COLORS = {
  primary: '#1A1A2E',      // Azul escuro sofisticado
  secondary: '#E2B97F',    // Dourado/bronze arquitetonico
  accent: '#FF6B35',       // Laranja vibrante para CTAs
  background: '#FFFFFF',   // Fundo branco limpo
  backgroundDark: '#0F0F1A', // Fundo escuro premium
  text: '#2D2D2D',         // Texto principal escuro
  textLight: '#7A7A8C',    // Texto secundario cinza
} as const;

// ============================================
// FONTES DA MARCA
// ============================================
export const BRAND_FONTS = {
  heading: 'Montserrat Bold',
  body: 'Inter Regular',
  accent: 'Playfair Display Italic',
} as const;

// ============================================
// IDENTIDADE DA MARCA
// ============================================
export const BRAND_IDENTITY = {
  companyName: 'Studio Arch',
  tagline: 'Conteudo visual que vende projetos de arquitetura',
  shortDescription: 'Producao audiovisual e renderizacao 3D para escritorios de arquitetura que querem vender mais projetos',
  longDescription: 'Somos especialistas em conteudo audiovisual e renderizacao 3D para o mercado de arquitetura. Combinamos producao de video, fotografia profissional e tecnologia de renderizacao para transformar projetos arquitetonicos em experiencias visuais que convencem clientes e fecham contratos. Atendemos escritorios de arquitetura, imobiliarias e arquitetos autonomos que precisam apresentar seus projetos com impacto visual profissional e agilidade na entrega.',
  website: 'https://studioarch.com.br',
  industry: 'Conteudo Audiovisual e SaaS de Renderizacao para Arquitetura',
} as const;

// ============================================
// PONTOS DE VENDA UNICOS (USPs)
// ============================================
export const BRAND_USPS: string[] = [
  'Renderizacoes entregues em ate 48 horas',
  'Conteudo audiovisual profissional que vende projetos',
  'Plataforma de renderizacao com tecnologia de ponta',
  'Mais de 500 projetos de arquitetura apresentados com sucesso',
  'Solucao completa: video, foto e render 3D em um so lugar',
];

// ============================================
// TOM DE VOZ
// ============================================
export const BRAND_VOICE = {
  style: 'Profissional e sofisticado, com linguagem tecnica acessivel. Transmite autoridade no mercado de arquitetura sem ser distante.',

  doUse: [
    'Linguagem visual e descritiva que evoca qualidade e impacto',
    'Dados concretos de resultados e prazos de entrega',
    'Termos do universo de arquitetura e design que geram identificacao',
  ],

  dontUse: [
    'Girias ou informalidade excessiva',
    'Promessas de resultado sem fundamento',
    'Tom generico que poderia ser de qualquer agencia',
  ],

  examplePhrases: [
    'Seus projetos merecem ser apresentados com o impacto que tem',
    'Renderizacao profissional em 48h. Sem enrolacao.',
    'Arquitetos que vendem mais investem em conteudo visual de qualidade',
  ],
} as const;

// ============================================
// FORMATOS DE ANUNCIO
// ============================================
export const AD_FORMATS = {
  feed_square: {
    name: 'Feed Quadrado',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    placement: 'Facebook Feed, Instagram Feed',
  },
  stories_portrait: {
    name: 'Stories/Reels',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    placement: 'Instagram Stories, Facebook Stories, Reels',
  },
  feed_landscape: {
    name: 'Feed Paisagem',
    width: 1200,
    height: 628,
    aspectRatio: '1.91:1',
    placement: 'Facebook Feed, Audience Network',
  },
} as const;

export type AdFormatKey = keyof typeof AD_FORMATS;

// ============================================
// LANDING PAGES
// ============================================
export const LANDING_PAGES = {
  main: 'https://studioarch.com.br',
  product: 'https://studioarch.com.br/servicos',
  offer: 'https://studioarch.com.br/oferta',
  lead: 'https://studioarch.com.br/orcamento',
  whatsapp: 'https://wa.me/5511999999999',
} as const;

// ============================================
// DIRETRIZES VISUAIS PARA GERACAO DE IMAGENS
// ============================================
export const VISUAL_GUIDELINES = {
  // Instrucoes que serao incluidas em TODOS os prompts de geracao de imagem
  globalInstructions: [
    'Usar as cores da marca de forma proeminente',
    'NAO incluir texto na imagem (texto sera adicionado pelo Meta)',
    'Estilo profissional e clean',
    'Alta qualidade, resolucao de anuncio',
    'Composicao equilibrada com espaco para overlay de texto',
  ],

  // Elementos visuais que a marca usa frequentemente
  brandElements: [
    'Renderizacoes 3D fotorrealistas de projetos arquitetonicos',
    'Ambientes internos e externos com iluminacao cinematografica',
    'Composicoes limpas e sofisticadas com paleta neutra e toques dourados',
  ],

  // Elementos visuais que NUNCA devem aparecer
  avoidElements: [
    'Imagens de banco genericas ou de baixa qualidade',
    'Renders com aparencia artificial ou plastica',
    'Elementos graficos cartunescos ou infantis',
  ],
} as const;
