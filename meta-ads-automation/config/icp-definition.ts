/**
 * ICP - Ideal Customer Profile (Perfil de Cliente Ideal)
 *
 * Define todas as personas, segmentos e comportamentos do seu publico-alvo.
 * Estas definicoes sao usadas para:
 * - Configurar targeting nos ad sets
 * - Segmentar a matriz criativa
 *
 * IMPORTANTE: Os interesses DEVEM usar IDs do Meta Ads (nao nomes).
 * Para encontrar IDs, use: GET /search?type=adinterest&q=NOME_DO_INTERESSE
 * Ou consulte: https://developers.facebook.com/docs/marketing-api/audiences/reference/targeting-search
 */

import type { Persona } from '../src/creative/types';

// ============================================
// PERSONAS
// ============================================
export const PERSONAS: Persona[] = [
  {
    id: 'persona_1',
    name: 'Arquiteto Autonomo',
    description: 'Arquiteto independente, 28-42 anos, precisa apresentar projetos com qualidade visual para fechar contratos com clientes',
    painPoints: [
      'Perde tempo fazendo renders proprios que ficam amadores',
      'Clientes nao conseguem visualizar o projeto e desistem',
      'Nao tem orcamento para contratar equipe de producao fixa',
    ],
    desires: [
      'Apresentar projetos com impacto visual profissional',
      'Fechar mais contratos com apresentacoes que vendem',
      'Ter renders e videos prontos em poucos dias',
    ],
    preferredLanguage: 'Tecnico mas acessivel, linguagem de quem entende arquitetura',
    ageRange: { min: 28, max: 42 },
    gender: 'all',
    interests: [
      { id: '6003384912776', name: 'Architecture' },
      { id: '6003310974812', name: 'Interior design' },
      { id: '6003017847498', name: 'SketchUp' },
    ],
    locations: ['BR'],
  },
  {
    id: 'persona_2',
    name: 'Dono de Escritorio de Arquitetura',
    description: 'Socio ou dono de escritorio de arquitetura medio, 35-55 anos, quer escalar a captacao de clientes e profissionalizar apresentacoes',
    painPoints: [
      'Equipe perde dias fazendo material visual que poderia ser terceirizado',
      'Concorrentes tem apresentacoes mais impactantes e levam os clientes',
      'Processo de renderizacao interno e lento e caro',
    ],
    desires: [
      'Ter parceiro confiavel para toda producao visual do escritorio',
      'Reduzir tempo entre projeto e apresentacao ao cliente',
      'Diferenciar o escritorio pela qualidade visual no mercado',
    ],
    preferredLanguage: 'Profissional e direto, focado em resultados e prazos',
    ageRange: { min: 35, max: 55 },
    gender: 'all',
    interests: [
      { id: '6003384912776', name: 'Architecture' },
      { id: '6003497706498', name: 'Civil engineering' },
      { id: '6003626201838', name: 'Autodesk Revit' },
    ],
    locations: ['BR'],
  },
  {
    id: 'persona_3',
    name: 'Diretor de Imobiliaria',
    description: 'Diretor comercial ou de marketing de imobiliaria, 30-50 anos, precisa de material visual para vender empreendimentos na planta',
    painPoints: [
      'Empreendimentos na planta sao dificeis de vender sem visual impactante',
      'Custo alto com produtoras tradicionais e prazo longo',
      'Material visual fica defasado rapido conforme o projeto evolui',
    ],
    desires: [
      'Tours virtuais e renders que vendem unidades antes da obra',
      'Conteudo visual atualizado com agilidade conforme o projeto muda',
      'ROI claro do investimento em conteudo visual',
    ],
    preferredLanguage: 'Comercial e orientado a vendas, linguagem de negocios',
    ageRange: { min: 30, max: 50 },
    gender: 'all',
    interests: [
      { id: '6003107902433', name: 'Real estate' },
      { id: '6003348604816', name: 'Real estate investing' },
      { id: '6003497706498', name: 'Civil engineering' },
    ],
    locations: ['BR'],
  },
  {
    id: 'persona_4',
    name: 'Arquiteto de Interiores',
    description: 'Designer ou arquiteto de interiores, 25-40 anos, precisa mostrar antes/depois e ambientacoes para captar clientes no Instagram',
    painPoints: [
      'Fotos do celular nao fazem justica ao projeto final',
      'Nao consegue mostrar o resultado antes da obra ficar pronta',
      'Perde clientes para concorrentes com feed mais profissional',
    ],
    desires: [
      'Ter portfolio visual impressionante para redes sociais',
      'Mostrar ambientacoes realistas antes da execucao',
      'Atrair clientes de alto padrao pelo Instagram',
    ],
    preferredLanguage: 'Criativo e inspiracional, linguagem de design e estetica',
    ageRange: { min: 25, max: 40 },
    gender: 'all',
    interests: [
      { id: '6003310974812', name: 'Interior design' },
      { id: '6003233730432', name: 'Home decoration' },
      { id: '6003296944572', name: 'Instagram' },
    ],
    locations: ['BR'],
  },
];

// ============================================
// SEGMENTOS DE PUBLICO (para targeting no Meta)
// ============================================
export const AUDIENCE_SEGMENTS = {
  broadInterests: [
    { id: '6003384912776', name: 'Architecture' },
    { id: '6003310974812', name: 'Interior design' },
    { id: '6003497706498', name: 'Civil engineering' },
  ],

  // Lookalike audiences (preenchido apos primeiras conversoes)
  lookalikeSourceIds: [] as string[],

  // Custom audiences (preenchido apos coleta de dados)
  customAudienceIds: [] as string[],
} as const;

// ============================================
// CONFIGURACAO DE TARGETING POR PERSONA
// ============================================
export function getTargetingForPersona(persona: Persona) {
  // Converter interesses para formato aceito pela Meta API (com id obrigatorio)
  const interests = persona.interests.map((interest) => {
    if (typeof interest === 'string') {
      // Fallback: se ainda for string, usa como nome (pode falhar na API)
      console.warn(`[Targeting] Interesse "${interest}" sem ID. Use { id, name } para garantir funcionamento.`);
      return { name: interest };
    }
    return { id: interest.id, name: interest.name };
  });

  return {
    age_min: persona.ageRange.min,
    age_max: persona.ageRange.max,
    genders: persona.gender === 'all' ? [] : persona.gender === 'male' ? [1] : [2],
    geo_locations: {
      countries: persona.locations,
    },
    flexible_spec: [
      {
        interests,
      },
    ],
    publisher_platforms: ['facebook', 'instagram'],
    facebook_positions: ['feed', 'right_hand_column'],
    instagram_positions: ['stream', 'story', 'reels'],
  };
}
