import {
  BODY_PIECES,
  EYES_PIECES,
  FACIAL_HAIR_PIECES,
  HAIR_PIECES,
  HEAD_PIECE,
  MOUTH_PIECES,
  NOSE_PIECE,
} from './avatarPieces';

/**
 * Montador de avatar ("Montar meu avatar", #1166): a pessoa combina
 * as peças do pacote Personas by Draftbit (pele, cabelo, olhos,
 * boca, barba e roupa, com as cores) e monta o próprio avatar.
 *
 * A combinação é o que identifica o avatar montado: um
 * `BuilderConfig` com o valor de cada peça. As peças moram no repo
 * (`avatarPieces`) e a composição do SVG acontece aqui, no cliente;
 * a combinação escolhida é o que se salva na conta.
 */
export type BuilderConfig = {
  skinColor: string;
  hair: string;
  hairColor: string;
  eyes: string;
  mouth: string;
  facialHair: string;
  body: string;
  bodyColor: string;
};

/** Avatar montado no montador, identificado pela combinação. */
export type CustomAvatar = {
  config: BuilderConfig;
};

export type BuilderOption = {
  value: string;
  label: string;
};

/** Fundo do avatar montado: o menta clarinho do produto. */
export const BUILDER_BACKGROUND = 'B8EBC5';

export const SKIN_COLORS: readonly string[] = [
  'FFDFC4',
  'F2AD9B',
  'E4A070',
  'B16A5B',
  '92594B',
  '623D36',
];

export const HAIR_COLORS: readonly string[] = [
  '362C47',
  '6C4545',
  'F2C94C',
  'F29C65',
  'DEE1F5',
  '979FB0',
];

export const BODY_COLORS: readonly string[] = [
  '54D7C7',
  '456DFF',
  'F55D81',
  'F3B63A',
  '3E4E7C',
  '6DBB58',
];

export const HAIR_OPTIONS: readonly BuilderOption[] = [
  { value: 'Shortcombover', label: 'Curto penteado' },
  { value: 'Long', label: 'Longo' },
  { value: 'Bobcut', label: 'Chanel' },
  { value: 'Buzzcut', label: 'Raspado' },
  { value: 'Curlybun', label: 'Coque cacheado' },
  { value: 'Pigtails', label: 'Maria-chiquinha' },
  { value: 'Mohawk', label: 'Moicano' },
  { value: 'Fade', label: 'Degradê' },
  { value: 'Extralong', label: 'Bem longo' },
  { value: 'Bald', label: 'Careca' },
];

export const EYE_OPTIONS: readonly BuilderOption[] = [
  { value: 'Open', label: 'Abertos' },
  { value: 'Happy', label: 'Felizes' },
  { value: 'Wink', label: 'Piscando' },
  { value: 'Glasses', label: 'Óculos' },
  { value: 'Sunglasses', label: 'Óculos de sol' },
  { value: 'Sleepy', label: 'Sonolentos' },
];

export const MOUTH_OPTIONS: readonly BuilderOption[] = [
  { value: 'Smile', label: 'Sorriso' },
  { value: 'Bigsmile', label: 'Sorrisão' },
  { value: 'Grin', label: 'Dentes' },
  { value: 'Smirk', label: 'De ladinho' },
  { value: 'Laugh', label: 'Rindo' },
  { value: 'Frown', label: 'Sério' },
];

export const BEARD_OPTIONS: readonly BuilderOption[] = [
  { value: 'None', label: 'Sem barba' },
  { value: 'Shadow', label: 'Por fazer' },
  { value: 'Mustache', label: 'Bigode' },
  { value: 'BeardMustache', label: 'Barba e bigode' },
  { value: 'Goatee', label: 'Cavanhaque' },
];

export const BODY_OPTIONS: readonly BuilderOption[] = [
  { value: 'Hoodie', label: 'Moletom' },
  { value: 'Round', label: 'Camiseta' },
  { value: 'Square', label: 'Camisa' },
  { value: 'Checkered', label: 'Xadrez' },
  { value: 'Stripes', label: 'Listrada' },
  { value: 'Oval', label: 'Regata' },
];

export const DEFAULT_BUILDER_CONFIG: BuilderConfig = {
  skinColor: 'E4A070',
  hair: 'Shortcombover',
  hairColor: '362C47',
  eyes: 'Open',
  mouth: 'Smile',
  facialHair: 'None',
  body: 'Hoodie',
  bodyColor: '54D7C7',
};

function values(options: readonly BuilderOption[]): readonly string[] {
  return options.map((option) => option.value);
}

function isOneOf(list: readonly string[], value: unknown): value is string {
  return typeof value === 'string' && list.includes(value);
}

/**
 * Lê uma combinação vinda de fora (documento salvo na conta) com a
 * mesma régua do back: qualquer peça fora das listas invalida a
 * combinação inteira, que volta null (sem avatar montado).
 */
export function parseBuilderConfig(raw: unknown): BuilderConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const data = raw as Record<string, unknown>;
  const config: BuilderConfig = {
    skinColor: '',
    hair: '',
    hairColor: '',
    eyes: '',
    mouth: '',
    facialHair: '',
    body: '',
    bodyColor: '',
  };
  if (!isOneOf(SKIN_COLORS, data.skinColor)) return null;
  config.skinColor = data.skinColor;
  if (!isOneOf(values(HAIR_OPTIONS), data.hair)) return null;
  config.hair = data.hair;
  if (!isOneOf(HAIR_COLORS, data.hairColor)) return null;
  config.hairColor = data.hairColor;
  if (!isOneOf(values(EYE_OPTIONS), data.eyes)) return null;
  config.eyes = data.eyes;
  if (!isOneOf(values(MOUTH_OPTIONS), data.mouth)) return null;
  config.mouth = data.mouth;
  if (!isOneOf(values(BEARD_OPTIONS), data.facialHair)) return null;
  config.facialHair = data.facialHair;
  if (!isOneOf(values(BODY_OPTIONS), data.body)) return null;
  config.body = data.body;
  if (!isOneOf(BODY_COLORS, data.bodyColor)) return null;
  config.bodyColor = data.bodyColor;
  return config;
}

function fill(piece: string, marker: string, color: string): string {
  // As peças trazem o '#' antes do marcador (fill="#__SKIN__"):
  // entra só a cor, senão o valor sai com '##' e o navegador
  // descarta a cor inteira (bug da #1166: nenhuma cor trocava).
  return piece.split(marker).join(color);
}

/**
 * Compõe o SVG do avatar montado a partir das peças locais, na
 * mesma ordem de camadas da biblioteca: fundo, cabeça, cabelo,
 * roupa, boca, barba, nariz e olhos. A barba usa a cor do cabelo,
 * como na biblioteca.
 */
export function composeAvatarSvg(config: BuilderConfig): string {
  const layers = [
    `<rect width="64" height="64" fill="#${BUILDER_BACKGROUND}"/>`,
    fill(HEAD_PIECE, '__SKIN__', config.skinColor),
    fill(HAIR_PIECES[config.hair], '__HAIR__', config.hairColor),
    fill(BODY_PIECES[config.body], '__BODY__', config.bodyColor),
    MOUTH_PIECES[config.mouth],
    fill(FACIAL_HAIR_PIECES[config.facialHair], '__HAIR__', config.hairColor),
    fill(NOSE_PIECE, '__SKIN__', config.skinColor),
    EYES_PIECES[config.eyes],
  ];
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    layers.join('') +
    '</svg>'
  );
}

/** URL de exibição (data URI) do avatar montado. */
export function builderAvatarSrc(config: BuilderConfig): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(composeAvatarSvg(config))}`;
}
