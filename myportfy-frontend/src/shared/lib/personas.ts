import padraoB from '../../assets/images/padrao-b.svg';
import padraoBDark from '../../assets/images/padrao-b-dark.svg';
import f1 from '../../assets/images/personas/f1.svg';
import f2 from '../../assets/images/personas/f2.svg';
import f3 from '../../assets/images/personas/f3.svg';
import f4 from '../../assets/images/personas/f4.svg';
import f5 from '../../assets/images/personas/f5.svg';
import f6 from '../../assets/images/personas/f6.svg';
import f7 from '../../assets/images/personas/f7.svg';
import f8 from '../../assets/images/personas/f8.svg';
import m1 from '../../assets/images/personas/m1.svg';
import m2 from '../../assets/images/personas/m2.svg';
import m3 from '../../assets/images/personas/m3.svg';
import m4 from '../../assets/images/personas/m4.svg';
import m5 from '../../assets/images/personas/m5.svg';
import m6 from '../../assets/images/personas/m6.svg';
import m7 from '../../assets/images/personas/m7.svg';
import m8 from '../../assets/images/personas/m8.svg';
import n1 from '../../assets/images/personas/n1.svg';
import n2 from '../../assets/images/personas/n2.svg';
import n3 from '../../assets/images/personas/n3.svg';
import n4 from '../../assets/images/personas/n4.svg';
import n5 from '../../assets/images/personas/n5.svg';
import n6 from '../../assets/images/personas/n6.svg';
import n7 from '../../assets/images/personas/n7.svg';
import n8 from '../../assets/images/personas/n8.svg';

import {
  builderAvatarSrc,
  parseBuilderConfig,
  type BuilderConfig,
  type CustomAvatar,
} from './avatarBuilder';

export type { BuilderConfig, CustomAvatar } from './avatarBuilder';
export { builderAvatarSrc } from './avatarBuilder';

/**
 * Biblioteca de avatares (Personas by Draftbit, CC BY 4.0): 24
 * avatares locais, os mesmos para todo mundo. A ordem intercala
 * as três séries do pacote (f, m, n) para a grade já nascer
 * misturada; o prefixo do id indica o grupo (f, m, n) e alimenta
 * o filtro da grade, que é só um recorte de exibição: ninguém
 * perde acesso a avatar nenhum. Ver LICENCA-PERSONAS.md junto
 * dos assets.
 */
export type PersonaId =
  | 'f1'
  | 'f2'
  | 'f3'
  | 'f4'
  | 'f5'
  | 'f6'
  | 'f7'
  | 'f8'
  | 'm1'
  | 'm2'
  | 'm3'
  | 'm4'
  | 'm5'
  | 'm6'
  | 'm7'
  | 'm8'
  | 'n1'
  | 'n2'
  | 'n3'
  | 'n4'
  | 'n5'
  | 'n6'
  | 'n7'
  | 'n8';

const SRC_BY_ID: Record<PersonaId, string> = {
  f1,
  f2,
  f3,
  f4,
  f5,
  f6,
  f7,
  f8,
  m1,
  m2,
  m3,
  m4,
  m5,
  m6,
  m7,
  m8,
  n1,
  n2,
  n3,
  n4,
  n5,
  n6,
  n7,
  n8,
};

export const PERSONAS: readonly { id: PersonaId; src: string }[] = [
  'f1',
  'm1',
  'n1',
  'f2',
  'm2',
  'n2',
  'f3',
  'm3',
  'n3',
  'f4',
  'm4',
  'n4',
  'f5',
  'm5',
  'n5',
  'f6',
  'm6',
  'n6',
  'f7',
  'm7',
  'n7',
  'f8',
  'm8',
  'n8',
].map((id) => ({ id: id as PersonaId, src: SRC_BY_ID[id as PersonaId] }));

export function personaSrc(id: PersonaId): string {
  return SRC_BY_ID[id];
}

const PERSONA_IDS: ReadonlySet<string> = new Set(Object.keys(SRC_BY_ID));

export function isPersonaId(value: unknown): value is PersonaId {
  return typeof value === 'string' && PERSONA_IDS.has(value);
}

/** Grupo do avatar da galeria, pelo prefixo do id: f, m ou n. */
export type PersonaGroup = 'f' | 'm' | 'n';

export function personaGroup(id: PersonaId): PersonaGroup {
  return id.charAt(0) as PersonaGroup;
}

/** Bolinha, o avatar padrão (#1166): no escuro, a variante *-dark. */
export function defaultAvatarSrc(dark: boolean): string {
  return dark ? padraoBDark : padraoB;
}

/**
 * Escolha de avatar: um avatar da galeria (o id), um avatar
 * montado no montador (o CustomAvatar) ou o padrão (null).
 */
export type AvatarSelection = PersonaId | CustomAvatar | null;

export function isCustomAvatar(
  selection: AvatarSelection,
): selection is CustomAvatar {
  return typeof selection === 'object' && selection !== null;
}

/** URL de exibição de uma escolha (null = avatar padrão). */
export function avatarSelectionSrc(
  selection: AvatarSelection,
  dark: boolean,
): string {
  if (selection === null) return defaultAvatarSrc(dark);
  if (isCustomAvatar(selection)) return builderAvatarSrc(selection.config);
  return personaSrc(selection);
}

/**
 * Documento da escolha como ele viaja na API e fica salvo na
 * conta (#1166): o id da galeria ou os parâmetros do montador,
 * na forma canônica que o back valida e devolve. Sem escolha
 * (null), devolve null: a conta fica sem documento e resolve o
 * avatar padrão.
 */
export function serializeAvatarChoice(
  selection: AvatarSelection,
): string | null {
  if (selection === null) return null;
  if (isCustomAvatar(selection)) {
    const config: BuilderConfig = selection.config;
    return JSON.stringify({
      kind: 'CUSTOM',
      skinColor: config.skinColor,
      hair: config.hair,
      hairColor: config.hairColor,
      eyes: config.eyes,
      mouth: config.mouth,
      facialHair: config.facialHair,
      body: config.body,
      bodyColor: config.bodyColor,
    });
  }
  return JSON.stringify({ kind: 'PERSONA', id: selection });
}

/**
 * Lê o documento salvo na conta de volta para a escolha. Documento
 * ausente, quebrado ou fora das listas da biblioteca volta null
 * (avatar padrão), nunca quebra a exibição.
 */
export function parseAvatarChoice(
  raw: string | null | undefined,
): AvatarSelection {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const document = data as Record<string, unknown>;
  if (document.kind === 'PERSONA') {
    return isPersonaId(document.id) ? document.id : null;
  }
  if (document.kind === 'CUSTOM') {
    const config = parseBuilderConfig(document);
    return config ? { config } : null;
  }
  return null;
}
