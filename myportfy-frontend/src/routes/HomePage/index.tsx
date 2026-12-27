import { useEffect, useState } from 'react';
import { FaArrowRight, FaHeart, FaStar, FaPlayCircle } from 'react-icons/fa';

import bugImage from '../../assets/images/Bug.svg';
import bugImageDark from '../../assets/images/Bug-dark.svg';
import resume from '../../assets/images/resume.svg';
import resumeDark from '../../assets/images/resume-dark.svg';
import { useThemedArt } from '../../shared/ui/ThemedArt';
import { useAuth } from '../../features/auth';
import { Footer } from '../../shared/ui/Footer';
import { Navbar } from '../layout/Navbar';
import { Sidebar } from '../layout/Sidebar';
import { TemplatesSection } from '../../features/portfolio/components/TemplatesSection';
import * as Styled from './styles';

export const HomePage = () => {
  const heroArt = useThemedArt(resume, resumeDark);
  const bugArt = useThemedArt(bugImage, bugImageDark);
  const { user } = useAuth();
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => {
    document.title = 'MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />

      <main>
        <Styled.Hero>
          <Styled.HeroInner>
            <div>
              <Styled.Badge>Para estudantes e criativos</Styled.Badge>
              <Styled.Headline>
                Seu trabalho merece <em>ser visto.</em>
              </Styled.Headline>
              <Styled.Subtext>
                Crie um portfólio bonito em minutos, sem escrever código.
                Escolha um template, deixe com a sua cara e compartilhe a sua
                história com o mundo — de graça.
              </Styled.Subtext>
              <Styled.CtaRow>
                <Styled.PrimaryCta to={user ? '/editor' : '/signup'}>
                  Criar meu portfólio <FaArrowRight aria-hidden="true" />
                </Styled.PrimaryCta>
                <Styled.SecondaryCta href="#templates">
                  <FaPlayCircle aria-hidden="true" /> Ver exemplos
                </Styled.SecondaryCta>
              </Styled.CtaRow>
              <Styled.SocialProof>
                <span className="stars" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <FaStar key={i} />
                  ))}
                </span>
                <span>
                  Feito para quem está{' '}
                  <strong>começando a mostrar o próprio trabalho</strong>
                </span>
              </Styled.SocialProof>
            </div>

            <Styled.HeroArt>
              <img src={heroArt} alt="Ilustração de um portfólio online" />
              <Styled.FloatingCard $top="6%" $right="2%">
                <FaHeart aria-hidden="true" /> Portfólio publicado
              </Styled.FloatingCard>
              <Styled.FloatingCard $bottom="8%" $left="0">
                Sem código, sem complicação
              </Styled.FloatingCard>
            </Styled.HeroArt>
          </Styled.HeroInner>
        </Styled.Hero>

        <TemplatesSection />

        <Styled.AboutSection id="sobre">
          <Styled.AboutInner>
            <img src={bugArt} alt="Ilustração de colaboração e melhorias" />
            <div>
              <Styled.Eyebrow>Nos ajude a melhorar</Styled.Eyebrow>
              <Styled.SectionTitle>
                Faça sugestões, reporte bugs e melhorias
              </Styled.SectionTitle>
              <Styled.SectionText>
                O MyPortfy é um projeto em evolução, feito com a comunidade. Sua
                sugestão ajuda a entregar uma experiência cada vez melhor para
                quem cria portfólios por aqui.
              </Styled.SectionText>
              <Styled.CtaRow>
                <Styled.SecondaryCta
                  href="https://github.com/dev-Pedrod/My-Portfy"
                  target="_blank"
                  rel="noreferrer"
                >
                  Contribuir no GitHub
                </Styled.SecondaryCta>
              </Styled.CtaRow>
            </div>
          </Styled.AboutInner>
        </Styled.AboutSection>
      </main>

      <Footer />
    </>
  );
};
