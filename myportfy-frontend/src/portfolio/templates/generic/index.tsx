import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaPencilAlt,
  FaPlus,
  FaShareAlt,
} from "react-icons/fa";

import astro from "../../../assets/images/astro.png";
import customization from "../../../assets/images/customization.svg";
import logo from "../../../assets/images/logo.svg";
import personalData from "../../../assets/images/personal-data.svg";
import portfolioImg from "../../../assets/images/portfolio.svg";
import { useToast } from "../../../contexts/toast";
import * as Styled from "./styles";

type GenericTemplateProps = {
  /**
   * `true` apenas nas rotas de edição/teste (/test, /test/:id).
   * Na rota pública /:username o portfólio é somente leitura.
   */
  editable?: boolean;
};

const SECTIONS = [
  { id: "hero", label: "Início" },
  { id: "sobre", label: "Sobre" },
  { id: "projetos", label: "Projetos" },
  { id: "habilidades", label: "Habilidades" },
  { id: "experiencia", label: "Experiência" },
  { id: "contato", label: "Contato" },
];

const ACCENTS = [
  { name: "Verde-menta", value: "#5CEBAE" },
  { name: "Menta claro", value: "#A0F3D0" },
  { name: "Navy", value: "#101522" },
  { name: "Carmesim", value: "#DC143C" },
  { name: "Coral", value: "#FF8A7A" },
  { name: "Ardósia", value: "#2F2E41" },
];

const FONTS = ["Montserrat", "Open Sans"];

type CustomSection = { id: string; title: string; text: string };

export const GenericTemplate = ({ editable = false }: GenericTemplateProps) => {
  const { username } = useParams();
  const { showToast } = useToast();
  const [preview, setPreview] = useState(false);
  const [accent, setAccent] = useState(ACCENTS[0].value);
  const [headingFont, setHeadingFont] = useState("Montserrat");
  const [bodyFont, setBodyFont] = useState("Open Sans");
  const [activeSection, setActiveSection] = useState("hero");
  const [hiddenSections, setHiddenSections] = useState<string[]>([]);
  const [customSections, setCustomSections] = useState<CustomSection[]>([]);
  const [dirty, setDirty] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = username ? `${username} | MyPortfy` : "Portfólio | MyPortfy";
  }, [username]);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    canvasRef.current
      ?.querySelector(`#pf-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleSection = (id: string) => {
    setHiddenSections((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
    setDirty(true);
  };

  const addSection = () => {
    const id = `custom-${customSections.length + 1}`;
    setCustomSections((current) => [
      ...current,
      {
        id,
        title: "Nova seção",
        text: "Conte aqui um pouco mais sobre você, seus projetos ou o que quiser destacar.",
      },
    ]);
    setDirty(true);
    window.setTimeout(() => scrollToSection(id), 80);
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link do portfólio copiado!", true);
    } catch {
      showToast("Não foi possível copiar o link.", false);
    }
  };

  const resetCustomization = () => {
    setAccent(ACCENTS[0].value);
    setHeadingFont("Montserrat");
    setBodyFont("Open Sans");
    setHiddenSections([]);
    setDirty(false);
  };

  const applyCustomization = () => {
    setDirty(false);
    showToast("Personalização aplicada à pré-visualização.", true);
  };

  const isVisible = (id: string) => !hiddenSections.includes(id);
  const allSections = [
    ...SECTIONS,
    ...customSections.map((section) => ({
      id: section.id,
      label: section.title || "Nova seção",
    })),
  ];

  const portfolio = (
    <Styled.Portfolio
      ref={canvasRef}
      style={
        {
          "--pf-accent": accent,
          "--pf-heading": `'${headingFont}', sans-serif`,
          "--pf-body": `'${bodyFont}', sans-serif`,
        } as CSSProperties
      }
    >
      <Styled.PortfolioNav>
        <span className="brand">
          <Styled.Avatar aria-hidden="true">CS</Styled.Avatar>
          Catarina Silva
        </span>
        <span className="links">
          <button type="button" onClick={() => scrollToSection("projetos")}>
            Projetos
          </button>
          <button type="button" onClick={() => scrollToSection("sobre")}>
            Sobre
          </button>
          <button type="button" onClick={() => scrollToSection("contato")}>
            Contato
          </button>
        </span>
        <Styled.HireButton
          type="button"
          onClick={() => scrollToSection("contato")}
        >
          Contrate-me
        </Styled.HireButton>
      </Styled.PortfolioNav>

      {isVisible("hero") && (
        <Styled.PortfolioSection id="pf-hero">
          <Styled.HeroGrid>
            <div>
              <Styled.HeroTitle>
                Olá, eu sou a Catarina — crio <em>sites criativos</em> para a
                sua marca.
              </Styled.HeroTitle>
              <Styled.HeroText>
                Desenvolvedora apaixonada por produtos de ponta a ponta:
                sistemas sociais e técnicos sustentáveis e escaláveis, que
                geram impacto de verdade.
              </Styled.HeroText>
              <Styled.HeroActions>
                <Styled.AccentButton
                  type="button"
                  onClick={() => scrollToSection("projetos")}
                >
                  Ver meu trabalho
                </Styled.AccentButton>
                <Styled.GhostButton
                  type="button"
                  onClick={() => scrollToSection("contato")}
                >
                  Falar comigo
                </Styled.GhostButton>
              </Styled.HeroActions>
            </div>
            <Styled.HeroArt>
              <img src={astro} alt="Ilustração do portfólio de Catarina Silva" />
            </Styled.HeroArt>
          </Styled.HeroGrid>
        </Styled.PortfolioSection>
      )}

      {isVisible("sobre") && (
        <Styled.PortfolioSection id="pf-sobre">
          <Styled.SectionHeading>Sobre mim</Styled.SectionHeading>
          <Styled.SectionLead>
            Trabalho na interseção entre design e tecnologia, transformando
            ideias em experiências digitais claras, acessíveis e bonitas —
            do primeiro rascunho à entrega final.
          </Styled.SectionLead>
        </Styled.PortfolioSection>
      )}

      {isVisible("projetos") && (
        <Styled.PortfolioSection id="pf-projetos">
          <Styled.SectionHeading>Projetos em destaque</Styled.SectionHeading>
          <Styled.ProjectsGrid>
            <Styled.ProjectCard>
              <img src={portfolioImg} alt="" />
              <div>
                <h3>Portfólio interativo</h3>
                <p>Site pessoal com animações suaves e foco em conversão.</p>
              </div>
            </Styled.ProjectCard>
            <Styled.ProjectCard>
              <img src={personalData} alt="" />
              <div>
                <h3>Dashboard de dados</h3>
                <p>Visualização clara de métricas para equipes de produto.</p>
              </div>
            </Styled.ProjectCard>
            <Styled.ProjectCard>
              <img src={customization} alt="" />
              <div>
                <h3>Design system</h3>
                <p>Componentes acessíveis e consistentes para toda a marca.</p>
              </div>
            </Styled.ProjectCard>
          </Styled.ProjectsGrid>
        </Styled.PortfolioSection>
      )}

      {isVisible("habilidades") && (
        <Styled.PortfolioSection id="pf-habilidades">
          <Styled.SectionHeading>Habilidades</Styled.SectionHeading>
          <Styled.SkillsList>
            {["React", "TypeScript", "UI Design", "Acessibilidade", "Design System", "Prototipação"].map(
              (skill) => (
                <li key={skill}>{skill}</li>
              ),
            )}
          </Styled.SkillsList>
        </Styled.PortfolioSection>
      )}

      {isVisible("experiencia") && (
        <Styled.PortfolioSection id="pf-experiencia">
          <Styled.SectionHeading>Experiência</Styled.SectionHeading>
          <Styled.Timeline>
            <li>
              <strong>Desenvolvedora front-end</strong>
              <span>2023 — hoje</span>
              <p>Construção de interfaces web com React e TypeScript.</p>
            </li>
            <li>
              <strong>Designer de produto</strong>
              <span>2021 — 2023</span>
              <p>Pesquisa, prototipação e testes de usabilidade.</p>
            </li>
          </Styled.Timeline>
        </Styled.PortfolioSection>
      )}

      {customSections
        .filter((section) => isVisible(section.id))
        .map((section) => (
          <Styled.PortfolioSection key={section.id} id={`pf-${section.id}`}>
            {editable && !preview ? (
              <>
                <Styled.CustomSectionInput
                  aria-label="Título da seção"
                  value={section.title}
                  onChange={(event) =>
                    setCustomSections((current) =>
                      current.map((item) =>
                        item.id === section.id
                          ? { ...item, title: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <Styled.CustomSectionText
                  aria-label="Texto da seção"
                  rows={3}
                  value={section.text}
                  onChange={(event) =>
                    setCustomSections((current) =>
                      current.map((item) =>
                        item.id === section.id
                          ? { ...item, text: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </>
            ) : (
              <>
                <Styled.SectionHeading>{section.title}</Styled.SectionHeading>
                <Styled.SectionLead>{section.text}</Styled.SectionLead>
              </>
            )}
          </Styled.PortfolioSection>
        ))}

      {isVisible("contato") && (
        <Styled.PortfolioSection id="pf-contato">
          <Styled.ContactBox>
            <h2>Vamos trabalhar juntos?</h2>
            <p>
              Tem um projeto em mente ou quer trocar uma ideia sobre design e
              tecnologia? Me chama!
            </p>
            <Styled.AccentButton type="button" onClick={share}>
              Compartilhar este portfólio
            </Styled.AccentButton>
          </Styled.ContactBox>
        </Styled.PortfolioSection>
      )}
    </Styled.Portfolio>
  );

  if (!editable) {
    return (
      <Styled.PublicWrap>
        <Styled.Canvas>{portfolio}</Styled.Canvas>
      </Styled.PublicWrap>
    );
  }

  return (
    <Styled.EditorShell>
      <Styled.Toolbar>
        <Styled.ToolbarBrand to="/" aria-label="Voltar para o MyPortfy">
          <FaArrowLeft aria-hidden="true" />
          <img src={logo} alt="" />
          <span>MyPortfy</span>
        </Styled.ToolbarBrand>
        <Styled.ToolbarDivider aria-hidden="true" />
        <Styled.PortfolioName>
          <FaPencilAlt aria-hidden="true" /> Meu portfólio
        </Styled.PortfolioName>
        <Styled.SavedStatus>
          {dirty ? "Alterações locais" : "Pré-visualização atualizada"}
        </Styled.SavedStatus>
        <Styled.ToolbarActions>
          <Styled.ToolbarButton
            type="button"
            aria-pressed={preview}
            onClick={() => setPreview((value) => !value)}
          >
            <FaEye aria-hidden="true" /> {preview ? "Editar" : "Pré-visualizar"}
          </Styled.ToolbarButton>
          <Styled.ToolbarButton type="button" onClick={share}>
            <FaShareAlt aria-hidden="true" /> Compartilhar
          </Styled.ToolbarButton>
        </Styled.ToolbarActions>
      </Styled.Toolbar>

      <Styled.EditorBody $preview={preview}>
        {!preview && (
          <Styled.SectionsPanel aria-label="Seções do portfólio">
            <h2>
              Seções <FaPlus aria-hidden="true" />
            </h2>
            <Styled.SectionList>
              {allSections.map((section) => (
                <Styled.SectionItem
                  key={section.id}
                  $active={activeSection === section.id}
                  $hidden={!isVisible(section.id)}
                >
                  <button
                    type="button"
                    className="section-name"
                    onClick={() => scrollToSection(section.id)}
                  >
                    {section.label}
                  </button>
                  <button
                    type="button"
                    className="eye"
                    aria-label={
                      isVisible(section.id)
                        ? `Ocultar seção ${section.label}`
                        : `Mostrar seção ${section.label}`
                    }
                    aria-pressed={!isVisible(section.id)}
                    onClick={() => toggleSection(section.id)}
                  >
                    {isVisible(section.id) ? <FaEye /> : <FaEyeSlash />}
                  </button>
                </Styled.SectionItem>
              ))}
            </Styled.SectionList>
            <Styled.AddSectionButton type="button" onClick={addSection}>
              <FaPlus aria-hidden="true" /> Adicionar seção
            </Styled.AddSectionButton>
          </Styled.SectionsPanel>
        )}

        <Styled.CanvasWrap>
          <Styled.Canvas>{portfolio}</Styled.Canvas>
        </Styled.CanvasWrap>

        {!preview && (
          <Styled.CustomizePanel aria-label="Personalizar portfólio">
            <h2>Personalizar</h2>

            <h3>Cores</h3>
            <Styled.Swatches>
              {ACCENTS.map((color) => (
                <Styled.Swatch
                  key={color.value}
                  type="button"
                  $color={color.value}
                  $active={accent === color.value}
                  aria-label={`Cor de destaque: ${color.name}`}
                  aria-pressed={accent === color.value}
                  onClick={() => {
                    setAccent(color.value);
                    setDirty(true);
                  }}
                >
                  {accent === color.value && <FaCheck aria-hidden="true" />}
                </Styled.Swatch>
              ))}
            </Styled.Swatches>

            <h3>Fontes</h3>
            <Styled.FieldRow>
              Títulos
              <select
                value={headingFont}
                onChange={(event) => {
                  setHeadingFont(event.target.value);
                  setDirty(true);
                }}
              >
                {FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </Styled.FieldRow>
            <Styled.FieldRow>
              Texto
              <select
                value={bodyFont}
                onChange={(event) => {
                  setBodyFont(event.target.value);
                  setDirty(true);
                }}
              >
                {FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </Styled.FieldRow>

            <Styled.PanelActions>
              <Styled.PanelButton type="button" onClick={resetCustomization}>
                Redefinir
              </Styled.PanelButton>
              <Styled.PanelButton
                type="button"
                $primary
                onClick={applyCustomization}
              >
                Aplicar
              </Styled.PanelButton>
            </Styled.PanelActions>
            <Styled.PanelNote>
              As personalizações valem para esta pré-visualização. Salvar no
              servidor ainda depende de suporte no back-end.
            </Styled.PanelNote>
          </Styled.CustomizePanel>
        )}
      </Styled.EditorBody>
    </Styled.EditorShell>
  );
};
