import type { PortfolioItem, PortfolioSection } from './types';

/**
 * Biblioteca de seções prontas do editor (etapa 1).
 *
 * Cada preset monta uma `PortfolioSection` comum, no mesmo modelo que
 * o back-end já persiste (PUT /templates/me): nenhum campo novo, logo
 * portfólios antigos abrem e salvam sem migração e o conteúdo de
 * exemplo nasce editável inline, herdando tema/fontes/cores do
 * portfólio. O catálogo é dado puro no cliente — adicionar seção não
 * custa nada ao servidor até o salvamento normal.
 */

export const MAX_SECTIONS = 20;

/** Tipo MIME do arrastar da biblioteca para a página/lista de seções. */
export const PRESET_DRAG_TYPE = 'application/x-myportfy-preset';

export type LibraryCategory =
  | 'Sobre'
  | 'Projetos'
  | 'Habilidades'
  | 'Experiência'
  | 'Depoimentos'
  | 'Publicações'
  | 'Contato';

export type LibraryPreview = 'text' | 'cards' | 'chips' | 'list' | 'social';

export type SectionPreset = {
  id: string;
  category: LibraryCategory;
  name: string;
  description: string;
  keywords: string;
  preview: LibraryPreview;
  /** Preset que só pode existir uma vez no portfólio (publicações). */
  uniqueType?: PortfolioSection['type'];
  build: () => PortfolioSection;
};

const item = (partial: Partial<PortfolioItem>): PortfolioItem => ({
  title: null,
  subtitle: null,
  description: null,
  imageUrl: null,
  linkUrl: null,
  sortOrder: null,
  ...partial,
});

const section = (
  partial: Partial<PortfolioSection> & Pick<PortfolioSection, 'type'>,
): PortfolioSection => ({
  id: null,
  title: null,
  text: null,
  visible: true,
  sortOrder: null,
  items: [],
  ...partial,
});

export const SECTION_PRESETS: SectionPreset[] = [
  {
    id: 'sobre-texto',
    category: 'Sobre',
    name: 'Sobre mim',
    description: 'Texto de apresentação pessoal',
    keywords: 'bio apresentacao quem sou historia',
    preview: 'text',
    build: () =>
      section({
        type: 'ABOUT',
        title: 'Sobre mim',
        text: 'Conte sua trajetória em poucas linhas: o que você faz, o que já construiu e o que procura a seguir. Clique no texto para editar.',
      }),
  },
  {
    id: 'texto-livre',
    category: 'Sobre',
    name: 'Texto livre',
    description: 'Seção de texto para qualquer assunto',
    keywords: 'texto paragrafo livre customizado',
    preview: 'text',
    build: () =>
      section({
        type: 'CUSTOM',
        title: 'Nova seção',
        text: 'Escreva aqui o que quiser destacar. Clique no título e no texto para editar.',
      }),
  },
  {
    id: 'chamada-acao',
    category: 'Sobre',
    name: 'Chamada para ação',
    description: 'Convite centralizado para entrar em contato',
    keywords: 'cta convite contato chamada',
    preview: 'text',
    build: () =>
      section({
        type: 'CUSTOM',
        title: 'Vamos conversar?',
        text: 'Estou aberto a novos projetos e oportunidades. Chame nos links de contato abaixo.',
        textAlignment: 'center',
      }),
  },
  {
    id: 'projetos-cards',
    category: 'Projetos',
    name: 'Projetos em cards',
    description: 'Grade de cards com foto, título e descrição',
    keywords: 'projetos cards grade portfolio trabalhos',
    preview: 'cards',
    build: () =>
      section({
        type: 'PROJECTS',
        title: 'Projetos em destaque',
        itemLayout: 'cards',
        items: [
          item({
            title: 'Projeto um',
            description:
              'Descreva o problema, sua solução e o resultado. Clique na foto do card para trocar a imagem.',
          }),
          item({
            title: 'Projeto dois',
            description:
              'Outro trabalho para destacar, com link para a demonstração ou o código.',
          }),
          item({
            title: 'Projeto três',
            description:
              'Adicione quantos projetos quiser pelo editor de itens.',
          }),
        ],
      }),
  },
  {
    id: 'projetos-lista',
    category: 'Projetos',
    name: 'Projetos em lista',
    description: 'Lista compacta de trabalhos e links',
    keywords: 'projetos lista servicos trabalhos links',
    preview: 'list',
    build: () =>
      section({
        type: 'PROJECTS',
        title: 'Trabalhos e serviços',
        itemLayout: 'list',
        items: [
          item({
            title: 'Serviço ou projeto',
            subtitle: '2026',
            description: 'Resumo curto do que foi entregue.',
          }),
          item({
            title: 'Outro trabalho',
            subtitle: '2025',
            description:
              'Clique em qualquer item para editar título e descrição.',
          }),
        ],
      }),
  },
  {
    id: 'habilidades-chips',
    category: 'Habilidades',
    name: 'Habilidades em etiquetas',
    description: 'Etiquetas com tecnologias e competências',
    keywords: 'habilidades skills tecnologias stack etiquetas',
    preview: 'chips',
    build: () =>
      section({
        type: 'SKILLS',
        title: 'Habilidades',
        itemLayout: 'chips',
        items: ['Java', 'Spring Boot', 'React', 'TypeScript', 'PostgreSQL'].map(
          (title) => item({ title }),
        ),
      }),
  },
  {
    id: 'habilidades-lista',
    category: 'Habilidades',
    name: 'Habilidades detalhadas',
    description: 'Lista com nível ou contexto de cada habilidade',
    keywords: 'habilidades skills lista nivel experiencia',
    preview: 'list',
    build: () =>
      section({
        type: 'SKILLS',
        title: 'Competências',
        itemLayout: 'list',
        items: [
          item({
            title: 'Desenvolvimento back-end',
            description: 'APIs, banco de dados e integrações.',
          }),
          item({
            title: 'Desenvolvimento front-end',
            description: 'Interfaces responsivas e acessíveis.',
          }),
        ],
      }),
  },
  {
    id: 'experiencia',
    category: 'Experiência',
    name: 'Experiência profissional',
    description: 'Linha do tempo de cargos e empresas',
    keywords: 'experiencia trabalho carreira cargos empresas timeline',
    preview: 'list',
    build: () =>
      section({
        type: 'EXPERIENCE',
        title: 'Experiência',
        items: [
          item({
            title: 'Cargo atual',
            subtitle: 'Empresa · 2024 — hoje',
            description: 'Principais responsabilidades e resultados.',
          }),
          item({
            title: 'Cargo anterior',
            subtitle: 'Empresa · 2022 — 2024',
            description: 'O que você aprendeu e entregou nesse período.',
          }),
        ],
      }),
  },
  {
    id: 'formacao',
    category: 'Experiência',
    name: 'Formação e cursos',
    description: 'Graduação, cursos e certificações',
    keywords: 'formacao cursos educacao certificacoes faculdade',
    preview: 'list',
    build: () =>
      section({
        type: 'EXPERIENCE',
        title: 'Formação',
        items: [
          item({
            title: 'Curso ou graduação',
            subtitle: 'Instituição · ano',
            description: 'Área de foco e destaques.',
          }),
          item({
            title: 'Certificação',
            subtitle: 'Emissor · ano',
            description: 'O que essa certificação comprova.',
          }),
        ],
      }),
  },
  {
    id: 'depoimentos',
    category: 'Depoimentos',
    name: 'Depoimentos',
    description: 'Cards com elogios de clientes e colegas',
    keywords: 'depoimentos recomendacoes clientes elogios testemunhos',
    preview: 'cards',
    build: () =>
      section({
        type: 'PROJECTS',
        title: 'O que dizem sobre meu trabalho',
        itemLayout: 'cards',
        items: [
          item({
            title: 'Nome da pessoa · Cargo, empresa',
            description:
              '“Depoimento curto sobre trabalhar com você e o resultado entregue.”',
          }),
          item({
            title: 'Outra pessoa · Cargo, empresa',
            description: '“Clique para trocar pelo depoimento real.”',
          }),
        ],
      }),
  },
  {
    id: 'publicacoes',
    category: 'Publicações',
    name: 'Publicações destacadas',
    description: 'Até 6 posts seus do feed no portfólio',
    keywords: 'publicacoes posts feed artigos destaques',
    preview: 'cards',
    uniqueType: 'POSTS',
    build: () => section({ type: 'POSTS', title: 'Publicações', items: [] }),
  },
  {
    id: 'contato-social',
    category: 'Contato',
    name: 'Contato e redes sociais',
    description: 'Links sociais com ícones para falar com você',
    keywords: 'contato redes sociais links github linkedin email',
    preview: 'social',
    build: () =>
      section({
        type: 'CONTACT',
        title: 'Vamos trabalhar juntos?',
        text: 'Me chame em qualquer um dos canais abaixo.',
        items: [
          item({ title: 'GitHub', icon: 'github' }),
          item({ title: 'LinkedIn', icon: 'linkedin' }),
        ],
      }),
  },
];

export const LIBRARY_CATEGORIES: LibraryCategory[] = [
  'Sobre',
  'Projetos',
  'Habilidades',
  'Experiência',
  'Depoimentos',
  'Publicações',
  'Contato',
];

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Busca sem acento/caixa em nome, categoria, descrição e palavras-chave. */
export function searchPresets(query: string): SectionPreset[] {
  const term = normalize(query.trim());
  if (!term) return SECTION_PRESETS;
  return SECTION_PRESETS.filter((preset) =>
    normalize(
      `${preset.name} ${preset.category} ${preset.description} ${preset.keywords}`,
    ).includes(term),
  );
}

export function presetById(id: string): SectionPreset | undefined {
  return SECTION_PRESETS.find((preset) => preset.id === id);
}

/** Insere a seção na posição pedida (limitada ao intervalo válido). */
export function insertSectionAt(
  sections: PortfolioSection[],
  sectionToInsert: PortfolioSection,
  index: number,
): PortfolioSection[] {
  const at = Math.max(0, Math.min(index, sections.length));
  const next = [...sections];
  next.splice(at, 0, sectionToInsert);
  return next;
}

/** Move a seção de uma posição para outra, sem mutar a lista original. */
export function moveSectionTo(
  sections: PortfolioSection[],
  from: number,
  to: number,
): PortfolioSection[] {
  if (
    from < 0 ||
    from >= sections.length ||
    to < 0 ||
    to >= sections.length ||
    from === to
  ) {
    return sections;
  }
  const next = [...sections];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * Cópia profunda da seção para duplicar: sem id (o back cria outra) e
 * com itens independentes, para editar a cópia sem tocar na original.
 */
export function duplicateSection(
  sectionToCopy: PortfolioSection,
): PortfolioSection {
  return {
    ...sectionToCopy,
    id: null,
    title: sectionToCopy.title ? `${sectionToCopy.title} (cópia)` : null,
    items: sectionToCopy.items.map((sectionItem) => ({ ...sectionItem })),
  };
}

/** Limite de itens/blocos por seção (mesmo teto validado no back). */
export const MAX_ITEMS = 30;

/** Tipo MIME do arrastar de bloco interno para dentro de uma seção. */
export const BLOCK_DRAG_TYPE = 'application/x-myportfy-block';

export type BlockPreset = {
  id: string;
  kind: NonNullable<PortfolioItem['kind']>;
  name: string;
  description: string;
  build: () => PortfolioItem;
};

/**
 * Blocos menores que entram dentro de uma seção existente. São itens
 * comuns com `kind` marcado: persistem no mesmo PUT /templates/me,
 * herdam tema/fontes e portfólios antigos (kind ausente) não mudam.
 */
export const BLOCK_PRESETS: BlockPreset[] = [
  {
    id: 'bloco-texto',
    kind: 'TEXT',
    name: 'Bloco de texto',
    description: 'Título e parágrafo editáveis',
    build: () =>
      item({
        kind: 'TEXT',
        title: 'Novo título',
        description:
          'Escreva aqui o texto deste bloco. Clique no lápis para editar com formatação.',
      }),
  },
  {
    id: 'bloco-imagem',
    kind: 'IMAGE',
    name: 'Imagem',
    description: 'Foto com legenda opcional',
    build: () => item({ kind: 'IMAGE', title: 'Legenda da imagem' }),
  },
  {
    id: 'bloco-cta',
    kind: 'CTA',
    name: 'Botão / chamada',
    description: 'Botão de ação com link',
    build: () => item({ kind: 'CTA', title: 'Falar comigo', linkUrl: null }),
  },
  {
    id: 'bloco-divisor',
    kind: 'DIVIDER',
    name: 'Divisor',
    description: 'Linha para separar conteúdos',
    build: () => item({ kind: 'DIVIDER' }),
  },
  {
    id: 'bloco-lista',
    kind: 'LIST',
    name: 'Lista',
    description: 'Itens um por linha',
    build: () =>
      item({
        kind: 'LIST',
        title: 'Destaques',
        description: 'Primeiro item\nSegundo item\nTerceiro item',
      }),
  },
  {
    id: 'bloco-card',
    kind: 'CARD',
    name: 'Card',
    description: 'Card com foto, título e texto',
    build: () =>
      item({
        kind: 'CARD',
        title: 'Novo card',
        description: 'Texto do card. Clique na foto para trocar a imagem.',
      }),
  },
];

export function blockById(id: string): BlockPreset | undefined {
  return BLOCK_PRESETS.find((block) => block.id === id);
}

/** Seção pronta para virar preset próprio: sem id nem vínculos. */
export function sectionAsPreset(section: PortfolioSection): PortfolioSection {
  return {
    ...section,
    id: null,
    sortOrder: null,
    items: section.items.map((sectionItem) => ({
      ...sectionItem,
      postId: null,
      reactionCount: null,
      commentCount: null,
    })),
  };
}
