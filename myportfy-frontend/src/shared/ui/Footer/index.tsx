// styles
import * as Styled from './styles';

// icons
import { FaLinkedin, FaGithub } from 'react-icons/fa';

export const Footer = () => {
  return (
    <Styled.FooterContainer>
      <Styled.FooterWrap>
        <Styled.FooterLinksContainer>
          <Styled.FooterLinksWrapper>
            <Styled.FooterLinksItems>
              <Styled.FooterLinkTitle>Sobre Nós</Styled.FooterLinkTitle>
              <Styled.FooterLink
                href="https://www.linkedin.com/in/pedrooliveiradev/"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn do desenvolvedor (abre em nova aba)"
              >
                LinkedIn
              </Styled.FooterLink>
              <Styled.FooterLink
                href="https://github.com/dev-Pedrod"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub do desenvolvedor (abre em nova aba)"
              >
                GitHub
              </Styled.FooterLink>
            </Styled.FooterLinksItems>
            <Styled.FooterLinksItems>
              <Styled.FooterLinkTitle>Ilustrações</Styled.FooterLinkTitle>
              <Styled.FooterLink
                href="https://undraw.co/illustrations"
                target="_blank"
                rel="noreferrer"
              >
                unDraw
              </Styled.FooterLink>
            </Styled.FooterLinksItems>
            <Styled.FooterLinksItems>
              <Styled.FooterLinkTitle>Desenvolvedor</Styled.FooterLinkTitle>
              <Styled.FooterLink
                href="https://www.linkedin.com/in/pedrooliveiradev/"
                target="_blank"
                rel="noreferrer"
              >
                LinkedIn
              </Styled.FooterLink>
              <Styled.FooterLink
                href="https://github.com/dev-Pedrod"
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </Styled.FooterLink>
            </Styled.FooterLinksItems>
            <Styled.FooterLinksItems>
              <Styled.FooterLinkTitle>Projeto</Styled.FooterLinkTitle>
              <Styled.FooterLink
                href="https://github.com/dev-Pedrod/My-Portfy"
                target="_blank"
                rel="noreferrer"
              >
                Código-fonte
              </Styled.FooterLink>
            </Styled.FooterLinksItems>
          </Styled.FooterLinksWrapper>
        </Styled.FooterLinksContainer>
        <Styled.SocialMedia>
          <Styled.SocialMediaWrap>
            <Styled.SocialLogo to="/">MyPortfy</Styled.SocialLogo>
            <Styled.WebsiteRights>
              MyPortfy © {new Date().getFullYear()} Todos os direitos reservados
            </Styled.WebsiteRights>
            <Styled.SocailIcons>
              <Styled.SocailIconLink
                href="https://www.linkedin.com/in/pedrooliveiradev/"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn do desenvolvedor (abre em nova aba)"
              >
                <FaLinkedin aria-hidden="true" />
              </Styled.SocailIconLink>
              <Styled.SocailIconLink
                href="https://github.com/dev-Pedrod"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub do desenvolvedor (abre em nova aba)"
              >
                <FaGithub aria-hidden="true" />
              </Styled.SocailIconLink>
            </Styled.SocailIcons>
          </Styled.SocialMediaWrap>
        </Styled.SocialMedia>
      </Styled.FooterWrap>
    </Styled.FooterContainer>
  );
};
