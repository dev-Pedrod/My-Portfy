import * as Styled from './styles';

/**
 * Skeletons de carregamento (#636): o pré-componente da região que
 * está buscando dados, no formato exato do conteúdo real e na
 * identidade do produto. Só na carga inicial da região — refetch
 * com dados em tela não volta para cá, e a paginação usa a versão
 * curta (um item) no fim da lista. O load de abertura do app não
 * muda: continua sendo a tela de carregamento própria.
 */

function Status({ label }: { label: string }) {
  return <Styled.VisuallyHidden role="status">{label}</Styled.VisuallyHidden>;
}

export function PostSkeleton({ count = 1 }: { count?: number }) {
  return (
    <div>
      <Status label="Carregando publicações" />
      {Array.from({ length: count }, (_, i) => (
        <Styled.PostFrame key={i} aria-hidden="true">
          <Styled.Row>
            <Styled.Block $w="4.8rem" $h="4.8rem" $round />
            <Styled.Column $gap="0.6rem">
              <Styled.Block $w="38%" $h="1.5rem" />
              <Styled.Block $w="24%" $h="1.2rem" />
            </Styled.Column>
          </Styled.Row>
          <Styled.Block $w="55%" $h="1.9rem" />
          <Styled.Column $gap="0.6rem">
            <Styled.Block $w="100%" $h="1.4rem" />
            <Styled.Block $w="92%" $h="1.4rem" />
            <Styled.Block $w="64%" $h="1.4rem" />
          </Styled.Column>
          <Styled.MediaBlock />
          <Styled.Row $gap="2.4rem">
            <Styled.Block $w="3.2rem" $h="1.6rem" />
            <Styled.Block $w="3.2rem" $h="1.6rem" />
            <Styled.Block $w="3.2rem" $h="1.6rem" />
            <Styled.Block $w="3.2rem" $h="1.6rem" />
          </Styled.Row>
        </Styled.PostFrame>
      ))}
    </div>
  );
}

export function CommentSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div>
      <Status label="Carregando comentários" />
      {Array.from({ length: count }, (_, i) => (
        <Styled.CommentFrame key={i} aria-hidden="true">
          <Styled.Block $w="3.6rem" $h="3.6rem" $round />
          <Styled.Column $gap="0.6rem">
            <Styled.Block $w="30%" $h="1.3rem" />
            <Styled.Block $w="88%" $h="1.3rem" />
            <Styled.Block $w="55%" $h="1.3rem" />
          </Styled.Column>
        </Styled.CommentFrame>
      ))}
    </div>
  );
}

export function ReactorListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div>
      <Status label="Carregando reações" />
      {Array.from({ length: count }, (_, i) => (
        <Styled.ReactorFrame key={i} aria-hidden="true">
          <Styled.Block $w="4rem" $h="4rem" $round />
          <Styled.Column $gap="0.6rem">
            <Styled.Block $w="42%" $h="1.45rem" />
            <Styled.Block $w="26%" $h="1.3rem" />
          </Styled.Column>
        </Styled.ReactorFrame>
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div>
      <Status label="Carregando perfil" />
      <Styled.Column $gap="1.2rem" aria-hidden="true">
        <Styled.Row>
          <Styled.Block $w="8rem" $h="8rem" $round />
          <Styled.Column $gap="0.8rem">
            <Styled.Block $w="45%" $h="2.2rem" />
            <Styled.Block $w="28%" $h="1.4rem" />
            <Styled.Row $gap="2rem">
              <Styled.Block $w="6rem" $h="1.4rem" />
              <Styled.Block $w="6rem" $h="1.4rem" />
              <Styled.Block $w="6rem" $h="1.4rem" />
            </Styled.Row>
          </Styled.Column>
        </Styled.Row>
        <Styled.Block $w="70%" $h="1.4rem" />
        <Styled.Block $w="40%" $h="3.6rem" />
      </Styled.Column>
      <PostSkeleton count={2} />
    </div>
  );
}

export function UserRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div>
      <Status label="Carregando resultados" />
      {Array.from({ length: count }, (_, i) => (
        <Styled.CommentFrame key={i} aria-hidden="true">
          <Styled.Block $w="4.4rem" $h="4.4rem" $round />
          <Styled.Column $gap="0.6rem">
            <Styled.Block $w="34%" $h="1.4rem" />
            <Styled.Block $w="22%" $h="1.2rem" />
          </Styled.Column>
          <Styled.Block $w="7rem" $h="3rem" />
        </Styled.CommentFrame>
      ))}
    </div>
  );
}

export function NotificationSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div>
      <Status label="Carregando notificações" />
      {Array.from({ length: count }, (_, i) => (
        <Styled.CommentFrame key={i} aria-hidden="true">
          <Styled.Block $w="4rem" $h="4rem" $round />
          <Styled.Column $gap="0.6rem">
            <Styled.Block $w="82%" $h="1.3rem" />
            <Styled.Block $w="30%" $h="1.1rem" />
          </Styled.Column>
        </Styled.CommentFrame>
      ))}
    </div>
  );
}

export function PortfolioSkeleton() {
  return (
    <div>
      <Status label="Carregando portfólio" />
      <Styled.Column $gap="1.6rem" aria-hidden="true">
        <Styled.Block $w="100%" $h="16rem" />
        <Styled.Block $w="48%" $h="2.6rem" />
        <Styled.Block $w="72%" $h="1.5rem" />
        <Styled.Block $w="64%" $h="1.5rem" />
        <Styled.Row $gap="1.6rem">
          <Styled.Block $w="48%" $h="10rem" />
          <Styled.Block $w="48%" $h="10rem" />
        </Styled.Row>
        <Styled.Block $w="40%" $h="2.2rem" />
        <Styled.Block $w="90%" $h="1.5rem" />
        <Styled.Block $w="84%" $h="1.5rem" />
      </Styled.Column>
    </div>
  );
}
