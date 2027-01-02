export type User = {
  /** Identificador público opaco (#567); o id numérico não sai da API. */
  publicId?: string;
  createdAt?: string;
  username: string;
  password?: Password;
  fullName: string;
  birthDate?: string;
  gender?: Gender;
  /** Texto livre do gênero "Outro" (#589); só vai ao back com gender = OTHER. */
  genderDescription?: string;
  email: string;
  profilePictureURL?: string;
  /**
   * Escolha de avatar (#1166): documento JSON da biblioteca
   * Personas (id da galeria) ou dos parâmetros do montador, como
   * a API devolve e aceita. Ausente = avatar padrão (bolinha).
   */
  avatarChoice?: string;
  /** Quem olha segue este usuário (botão Seguir/Seguindo). */
  followedByMe?: boolean;
  /** Quem olha silenciou/bloqueou este usuário (só a própria direção). */
  mutedByMe?: boolean;
  blockedByMe?: boolean;
  /** Confirmação de e-mail, conforme exposto por GET /users/me. */
  emailConfirmed?: boolean;
  /**
   * Troca de e-mail pendente (#1057): o e-mail novo aguardando o
   * fluxo concluir e a etapa atual — só vêm no GET /users/me com
   * troca pendente; as Configurações exibem os dois.
   */
  pendingEmail?: string;
  emailChangeStep?: 'AWAITING_RELEASE' | 'AWAITING_CONFIRMATION';
  /** Nome legado do mesmo status no domínio do back-end. */
  isEmailEnabled?: boolean;
  emailVerified?: boolean;
  /** Interações do perfil público visíveis (GET /users/me). */
  showInteractions?: boolean;
  /** Quem vê o contador de visualizações dos posts (GET /users/me, #621/#622). */
  viewCountVisibility?: 'PUBLIC' | 'ONLY_AUTHOR';
  biography?: string;
  /**
   * Versão do locking otimista (#665): só vem no GET /users/me e a
   * edição do perfil a devolve no PUT /users/me.
   */
  version?: number;
};

export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female',
  OTHER = 'Other',
}

export type Password = {
  password: string;
  confirmPassword: string;
};

export type UserError = {
  username?: string | null;
  password?: string | null;
  confirmPassword?: string | null;
  fullName?: string | null;
  birthDate?: string | null;
  gender?: string | null;
  genderDescription?: string | null;
  email?: string | null;
};
