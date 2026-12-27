import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaArrowRight, FaHeart } from 'react-icons/fa';

import personalData from '../../../../assets/images/personal-data.svg';
import personalDataDark from '../../../../assets/images/personal-data-dark.svg';
import personalFile from '../../../../assets/images/personal-file.svg';
import personalFileDark from '../../../../assets/images/personal-file-dark.svg';
import customization from '../../../../assets/images/customization.svg';
import customizationDark from '../../../../assets/images/customization-dark.svg';
import portfolio from '../../../../assets/images/portfolio.svg';
import portfolioDark from '../../../../assets/images/portfolio-dark.svg';
import { theme } from '../../../../shared/ui/styles/theme';
import { useThemeMode } from '../../../../shared/ui/styles/theme-mode';
import { useAuth } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import type { TemplatePreset } from '../../api/portfolio';
import { useApplyTemplatePreset } from '../../hooks/usePortfolio';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import * as Styled from './styles';

/**
 * Cada template da home corresponde a um preset visual real do
 * portfólio (cor de destaque + fontes), dentro da identidade
 * menta/navy. Aplicar o preset preserva todo o conteúdo do usuário.
 */
const templates: Array<{
  name: string;
  description: string;
  tags: string[];
  image: string;
  alt: string;
  preset: TemplatePreset;
}> = [
  {
    name: 'Essencial',
    description:
      'Direto ao ponto: quem você é, o que faz e como falar com você.',
    tags: ['Currículo', 'Minimalista'],
    image: personalData,
    alt: 'Pré-visualização do template Essencial',
    preset: {
      accentColor: theme.colors.mintStrong,
      headingFont: 'Montserrat',
      bodyFont: 'Open Sans',
    },
  },
  {
    name: 'Criativo',
    description:
      'Espaço de sobra para projetos, imagens e a sua personalidade.',
    tags: ['Design', 'Projetos'],
    image: portfolio,
    alt: 'Pré-visualização do template Criativo',
    preset: {
      accentColor: theme.colors.coral,
      headingFont: 'Montserrat',
      bodyFont: 'Open Sans',
    },
  },
  {
    name: 'Profissional',
    description:
      'Estrutura completa para experiência, habilidades e conquistas.',
    tags: ['Carreira', 'Experiência'],
    image: personalFile,
    alt: 'Pré-visualização do template Profissional',
    preset: {
      accentColor: theme.colors.mint,
      headingFont: 'Open Sans',
      bodyFont: 'Open Sans',
    },
  },
  {
    name: 'Personalizável',
    description:
      'Cores, fontes e seções do seu jeito, com edição visual simples.',
    tags: ['Cores', 'Fontes'],
    image: customization,
    alt: 'Pré-visualização do template Personalizável',
    preset: {
      accentColor: theme.colors.mintStrong,
      headingFont: 'Montserrat',
      bodyFont: 'Montserrat',
    },
  },
];

/** Variante escura de cada arte de template (mesma geometria, paleta remapeada). */
const DARK_ART: Record<string, string> = {
  [personalData]: personalDataDark,
  [personalFile]: personalFileDark,
  [customization]: customizationDark,
  [portfolio]: portfolioDark,
};

export const TemplatesSection = () => {
  const { resolved } = useThemeMode();
  const artFor = (light: string) =>
    resolved === 'dark' ? (DARK_ART[light] ?? light) : light;
  const { authenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [applying, setApplying] = useState<string | null>(null);
  const applyPreset = useApplyTemplatePreset();

  /**
   * Logado: aplica o preset ao portfólio existente via API
   * (GET/PUT /templates/me, preservando o conteúdo) e abre o editor
   * já com o visual novo (#59). Deslogado: segue para o cadastro.
   */
  const handleUseTemplate = async (template: (typeof templates)[number]) => {
    if (applying) return;
    setApplying(template.name);
    try {
      await applyPreset.mutateAsync(template.preset);
      showToast(`Template ${template.name} aplicado ao seu portfólio!`, true);
      navigate('/editor');
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível aplicar o template. Tente de novo.',
        ),
        false,
      );
    } finally {
      setApplying(null);
    }
  };

  return (
    <Styled.Section id="templates">
      <Styled.Inner>
        <Styled.Eyebrow>Templates</Styled.Eyebrow>
        <Styled.Title>Comece com um template que você ama</Styled.Title>
        <Styled.Subtitle>
          Modelos pensados para apresentar seu trabalho com clareza — escolha um
          e personalize em minutos.
        </Styled.Subtitle>

        <Styled.Grid>
          {templates.map((template) => (
            <Styled.Card key={template.name}>
              <Styled.Preview>
                <Styled.PreviewBar aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </Styled.PreviewBar>
                <img
                  src={artFor(template.image)}
                  alt={template.alt}
                  loading="lazy"
                />
                <Styled.Favorite aria-hidden="true">
                  <FaHeart />
                </Styled.Favorite>
              </Styled.Preview>
              <Styled.CardBody>
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <Styled.Tags>
                  {template.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </Styled.Tags>
                {authenticated ? (
                  <Styled.CardButton
                    type="button"
                    disabled={applying !== null}
                    onClick={() => void handleUseTemplate(template)}
                  >
                    {applying === template.name
                      ? 'Aplicando...'
                      : 'Usar este template'}{' '}
                    <FaArrowRight aria-hidden="true" />
                  </Styled.CardButton>
                ) : (
                  <Styled.CardLink as={Link} to="/signup">
                    Usar este template <FaArrowRight aria-hidden="true" />
                  </Styled.CardLink>
                )}
              </Styled.CardBody>
            </Styled.Card>
          ))}
        </Styled.Grid>
      </Styled.Inner>
    </Styled.Section>
  );
};
