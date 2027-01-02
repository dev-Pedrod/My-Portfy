// styles
import * as Styled from './styles';

// components
import { BrandLogoMark } from '../BrandLogo';

type FooterLinkItem = {
  label: string;
  to: string;
};

/* Termos de Uso e Privacidade ainda não têm página no app: os links já
   apontam pras rotas futuras (/termos e /privacidade) e, até as páginas
   existirem, caem na página 404 padrão. Quando as páginas entrarem, os
   links passam a funcionar sem tocar no rodapé. */
const LINKS: FooterLinkItem[] = [
  { label: 'Início', to: '/' },
  { label: 'Modelos', to: '/#templates' },
  { label: 'Termos de Uso', to: '/termos' },
  { label: 'Privacidade', to: '/privacidade' },
  { label: 'Entrar', to: '/signin' },
  { label: 'Criar conta', to: '/signup' },
];

export const Footer = () => {
  return (
    <Styled.FooterContainer>
      <Styled.FooterWrap>
        <Styled.LinksNav aria-label="Rodapé">
          <Styled.LinksList>
            {LINKS.map((item) => (
              <li key={item.label}>
                <Styled.FooterLink to={item.to}>{item.label}</Styled.FooterLink>
              </li>
            ))}
          </Styled.LinksList>
        </Styled.LinksNav>
        <Styled.BrandRow>
          <Styled.BrandMark aria-hidden="true">
            <BrandLogoMark />
          </Styled.BrandMark>
          <Styled.WebsiteRights>
            © {new Date().getFullYear()} My-Portfy
          </Styled.WebsiteRights>
        </Styled.BrandRow>
      </Styled.FooterWrap>
    </Styled.FooterContainer>
  );
};
