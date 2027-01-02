import * as Styled from './styles';

type ProfileTabsProps = {
  tab: string;
  onSelect: (tab: string) => void;
};

/** Abas do próprio perfil: Publicações, Editar perfil e Configurações. */
export const ProfileTabs = ({ tab, onSelect }: ProfileTabsProps) => (
  <Styled.Tabs role="tablist" aria-label="Seções do perfil">
    <Styled.TabButton
      type="button"
      role="tab"
      aria-selected={tab === 'publicacoes'}
      $active={tab === 'publicacoes'}
      onClick={() => onSelect('publicacoes')}
    >
      Publicações
    </Styled.TabButton>
    <Styled.TabButton
      type="button"
      role="tab"
      aria-selected={tab === 'editar'}
      $active={tab === 'editar'}
      onClick={() => onSelect('editar')}
    >
      Editar perfil
    </Styled.TabButton>
    <Styled.TabButton
      type="button"
      role="tab"
      aria-selected={tab === 'configuracoes'}
      $active={tab === 'configuracoes'}
      onClick={() => onSelect('configuracoes')}
    >
      Configurações
    </Styled.TabButton>
  </Styled.Tabs>
);
