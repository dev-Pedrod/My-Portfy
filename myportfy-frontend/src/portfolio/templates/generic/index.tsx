import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link, useParams } from "react-router-dom";
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowUp,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaPencilAlt,
  FaPlus,
  FaSave,
  FaShareAlt,
  FaTrashAlt,
} from "react-icons/fa";

import customization from "../../../assets/images/customization.svg";
import logo from "../../../assets/images/logo.svg";
import personalData from "../../../assets/images/personal-data.svg";
import portfolioImg from "../../../assets/images/portfolio.svg";
import { Loading } from "../../../components/Loading";
import { useToast } from "../../../contexts/toast";
import {
  getMyPortfolio,
  getPortfolioByUsername,
  saveMyPortfolio,
} from "../../../service/portfolio.service";
import type {
  Portfolio,
  PortfolioItem,
  PortfolioSection,
  SectionType,
} from "../../../types/template";
import * as Styled from "./styles";

type GenericTemplateProps = {
  /**
   * `true` nas rotas de edição (/editor, /test): carrega e salva o
   * portfólio do usuário logado. Na rota pública /:username, somente
   * leitura, com os dados daquele usuário.
   */
  editable?: boolean;
};

const SECTION_LABELS: Record<SectionType, string> = {
  HERO: "Início",
  ABOUT: "Sobre",
  PROJECTS: "Projetos",
  SKILLS: "Habilidades",
  EXPERIENCE: "Experiência",
  CONTACT: "Contato",
  CUSTOM: "Nova seção",
};

const ACCENTS = [
  { name: "Verde-menta", value: "#5CEBAE" },
  { name: "Menta claro", value: "#A0F3D0" },
  { name: "Navy", value: "#101522" },
  { name: "Carmesim", value: "#DC143C" },
  { name: "Coral", value: "#FF8A7A" },
  { name: "Ardósia", value: "#2F2E41" },
];

const FONTS = ["Montserrat", "Open Sans"];
const PROJECT_ART = [portfolioImg, personalData, customization];

const sectionKey = (section: PortfolioSection, index: number) =>
  `${section.type.toLowerCase()}-${section.id ?? index}`;

const initials = (name: string | null) =>
  (name ?? "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

const isNotFound = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "response" in error &&
  (error as { response?: { status?: number } }).response?.status === 404;

export const GenericTemplate = ({ editable = false }: GenericTemplateProps) => {
  const { username } = useParams();
  const { showToast } = useToast();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [preview, setPreview] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    try {
      const data = editable
        ? await getMyPortfolio()
        : await getPortfolioByUsername(username ?? "");
      setPortfolio(data);
      setDirty(false);
    } catch (error) {
      if (!editable && isNotFound(error)) {
        setNotFound(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  }, [editable, username]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    document.title = portfolio?.displayName
      ? `${portfolio.displayName} | MyPortfy`
      : "Portfólio | MyPortfy";
  }, [portfolio?.displayName]);

  const update = (patch: Partial<Portfolio>) => {
    setPortfolio((current) => (current ? { ...current, ...patch } : current));
    setDirty(true);
  };

  const updateSections = (sections: PortfolioSection[]) =>
    update({
      sections: sections.map((section, index) => ({
        ...section,
        sortOrder: index,
        items: section.items.map((item, itemIndex) => ({
          ...item,
          sortOrder: itemIndex,
        })),
      })),
    });

  const patchSection = (index: number, patch: Partial<PortfolioSection>) => {
    if (!portfolio) return;
    updateSections(
      portfolio.sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    );
  };

  const patchItem = (
    sectionIndex: number,
    itemIndex: number,
    patch: Partial<PortfolioItem>,
  ) => {
    if (!portfolio) return;
    const section = portfolio.sections[sectionIndex];
    patchSection(sectionIndex, {
      items: section.items.map((item, i) =>
        i === itemIndex ? { ...item, ...patch } : item,
      ),
    });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    if (!portfolio) return;
    const target = index + direction;
    if (target < 0 || target >= portfolio.sections.length) return;
    const sections = [...portfolio.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updateSections(sections);
  };

  const addSection = () => {
    if (!portfolio) return;
    updateSections([
      ...portfolio.sections,
      {
        id: null,
        type: "CUSTOM",
        title: "Nova seção",
        text: "Conte aqui um pouco mais sobre você, seus projetos ou o que quiser destacar.",
        visible: true,
        sortOrder: portfolio.sections.length,
        items: [],
      },
    ]);
  };

  const removeSection = (index: number) => {
    if (!portfolio) return;
    updateSections(portfolio.sections.filter((_, i) => i !== index));
  };

  const scrollToSection = (key: string) => {
    setActiveKey(key);
    canvasRef.current
      ?.querySelector(`#pf-${key}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const scrollToType = (type: SectionType) => {
    if (!portfolio) return;
    const index = portfolio.sections.findIndex(
      (section) => section.type === type && section.visible,
    );
    if (index >= 0) scrollToSection(sectionKey(portfolio.sections[index], index));
  };

  const share = async () => {
    const url = portfolio?.username
      ? `${window.location.origin}/${portfolio.username}`
      : window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link do portfólio copiado!", true);
    } catch {
      showToast("Não foi possível copiar o link.", false);
    }
  };

  const save = async () => {
    if (!portfolio || saving) return;
    setSaving(true);
    try {
      const saved = await saveMyPortfolio(portfolio);
      setPortfolio(saved);
      setDirty(false);
      showToast("Portfólio salvo com sucesso!", true);
    } catch {
      showToast("Não foi possível salvar o portfólio. Tente de novo.", false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loading />;
  }

  if (notFound) {
    return (
      <Styled.StateMessage>
        <h1>Portfólio não encontrado</h1>
        <p>
          Não existe um portfólio público para “{username}”. Confira o nome de
          usuário ou crie o seu no MyPortfy.
        </p>
        <Link to="/">Voltar para o MyPortfy</Link>
      </Styled.StateMessage>
    );
  }

  if (loadError || !portfolio) {
    return (
      <Styled.StateMessage>
        <h1>Não foi possível carregar o portfólio</h1>
        <p>Algo deu errado ao buscar os dados. Tente novamente em instantes.</p>
        <button type="button" onClick={() => void load()}>
          Tentar de novo
        </button>
      </Styled.StateMessage>
    );
  }

  const editing = editable && !preview;
  const accent = portfolio.accentColor ?? ACCENTS[0].value;
  const headingFont = portfolio.headingFont ?? "Montserrat";
  const bodyFont = portfolio.bodyFont ?? "Open Sans";

  const renderItemsEditor = (section: PortfolioSection, sectionIndex: number) => (
    <Styled.ItemEdit>
      {section.items.map((item, itemIndex) => (
        <div key={itemIndex}>
          <input
            aria-label={`Título do item ${itemIndex + 1}`}
            value={item.title ?? ""}
            placeholder="Título"
            onChange={(event) =>
              patchItem(sectionIndex, itemIndex, { title: event.target.value })
            }
          />
          {section.type === "EXPERIENCE" && (
            <input
              aria-label={`Período do item ${itemIndex + 1}`}
              value={item.subtitle ?? ""}
              placeholder="Período (ex.: 2023 — hoje)"
              onChange={(event) =>
                patchItem(sectionIndex, itemIndex, {
                  subtitle: event.target.value,
                })
              }
            />
          )}
          {section.type !== "SKILLS" && (
            <textarea
              aria-label={`Descrição do item ${itemIndex + 1}`}
              rows={2}
              value={item.description ?? ""}
              placeholder="Descrição"
              onChange={(event) =>
                patchItem(sectionIndex, itemIndex, {
                  description: event.target.value,
                })
              }
            />
          )}
          <Styled.SmallButton
            type="button"
            onClick={() =>
              patchSection(sectionIndex, {
                items: section.items.filter((_, i) => i !== itemIndex),
              })
            }
          >
            Remover item
          </Styled.SmallButton>
        </div>
      ))}
      <Styled.SmallButton
        type="button"
        onClick={() =>
          patchSection(sectionIndex, {
            items: [
              ...section.items,
              {
                title: "Novo item",
                subtitle: null,
                description: "",
                imageUrl: null,
                linkUrl: null,
                sortOrder: section.items.length,
              },
            ],
          })
        }
      >
        <FaPlus aria-hidden="true" /> Adicionar item
      </Styled.SmallButton>
    </Styled.ItemEdit>
  );

  const renderSection = (section: PortfolioSection, index: number) => {
    if (!section.visible) return null;
    const key = sectionKey(section, index);

    switch (section.type) {
      case "HERO":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            <Styled.HeroGrid>
              <div>
                <Styled.HeroTitle>
                  {portfolio.headline ?? portfolio.displayName}
                </Styled.HeroTitle>
                <Styled.HeroText>{portfolio.bio}</Styled.HeroText>
                <Styled.HeroActions>
                  <Styled.AccentButton
                    type="button"
                    onClick={() => scrollToType("PROJECTS")}
                  >
                    Ver meu trabalho
                  </Styled.AccentButton>
                  <Styled.GhostButton
                    type="button"
                    onClick={() => scrollToType("CONTACT")}
                  >
                    Falar comigo
                  </Styled.GhostButton>
                </Styled.HeroActions>
              </div>
              <Styled.HeroArt>
                <img
                  src={portfolio.photoUrl ?? customization}
                  alt={
                    portfolio.photoUrl
                      ? `Foto de ${portfolio.displayName ?? "portfólio"}`
                      : "Ilustração do portfólio"
                  }
                />
              </Styled.HeroArt>
            </Styled.HeroGrid>
          </Styled.PortfolioSection>
        );
      case "ABOUT":
      case "CUSTOM":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            {editing ? (
              <>
                <Styled.CustomSectionInput
                  aria-label="Título da seção"
                  value={section.title ?? ""}
                  onChange={(event) =>
                    patchSection(index, { title: event.target.value })
                  }
                />
                <Styled.CustomSectionText
                  aria-label="Texto da seção"
                  rows={3}
                  value={section.text ?? ""}
                  onChange={(event) =>
                    patchSection(index, { text: event.target.value })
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
        );
      case "PROJECTS":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            <Styled.SectionHeading>
              {section.title ?? "Projetos em destaque"}
            </Styled.SectionHeading>
            <Styled.ProjectsGrid>
              {section.items.map((item, itemIndex) => (
                <Styled.ProjectCard key={itemIndex}>
                  <img
                    src={item.imageUrl ?? PROJECT_ART[itemIndex % PROJECT_ART.length]}
                    alt=""
                  />
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    {item.linkUrl && (
                      <a href={item.linkUrl} target="_blank" rel="noreferrer">
                        Ver projeto
                      </a>
                    )}
                  </div>
                </Styled.ProjectCard>
              ))}
            </Styled.ProjectsGrid>
            {editing && renderItemsEditor(section, index)}
          </Styled.PortfolioSection>
        );
      case "SKILLS":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            <Styled.SectionHeading>
              {section.title ?? "Habilidades"}
            </Styled.SectionHeading>
            <Styled.SkillsList>
              {section.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item.title}</li>
              ))}
            </Styled.SkillsList>
            {editing && renderItemsEditor(section, index)}
          </Styled.PortfolioSection>
        );
      case "EXPERIENCE":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            <Styled.SectionHeading>
              {section.title ?? "Experiência"}
            </Styled.SectionHeading>
            <Styled.Timeline>
              {section.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                  <p>{item.description}</p>
                </li>
              ))}
            </Styled.Timeline>
            {editing && renderItemsEditor(section, index)}
          </Styled.PortfolioSection>
        );
      case "CONTACT":
        return (
          <Styled.PortfolioSection key={key} id={`pf-${key}`}>
            <Styled.ContactBox>
              {editing ? (
                <>
                  <Styled.CustomSectionInput
                    aria-label="Título da seção de contato"
                    value={section.title ?? ""}
                    onChange={(event) =>
                      patchSection(index, { title: event.target.value })
                    }
                  />
                  <Styled.CustomSectionText
                    aria-label="Texto da seção de contato"
                    rows={2}
                    value={section.text ?? ""}
                    onChange={(event) =>
                      patchSection(index, { text: event.target.value })
                    }
                  />
                </>
              ) : (
                <>
                  <h2>{section.title ?? "Vamos trabalhar juntos?"}</h2>
                  <p>{section.text}</p>
                </>
              )}
              <Styled.AccentButton type="button" onClick={share}>
                Compartilhar este portfólio
              </Styled.AccentButton>
            </Styled.ContactBox>
          </Styled.PortfolioSection>
        );
      default:
        return null;
    }
  };

  const portfolioView = (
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
          <Styled.Avatar aria-hidden="true">
            {initials(portfolio.displayName)}
          </Styled.Avatar>
          {portfolio.displayName}
        </span>
        <span className="links">
          <button type="button" onClick={() => scrollToType("PROJECTS")}>
            Projetos
          </button>
          <button type="button" onClick={() => scrollToType("ABOUT")}>
            Sobre
          </button>
          <button type="button" onClick={() => scrollToType("CONTACT")}>
            Contato
          </button>
        </span>
        <Styled.HireButton
          type="button"
          onClick={() => scrollToType("CONTACT")}
        >
          Contrate-me
        </Styled.HireButton>
      </Styled.PortfolioNav>

      {portfolio.sections.map(renderSection)}
    </Styled.Portfolio>
  );

  if (!editable) {
    return (
      <Styled.PublicWrap>
        <Styled.Canvas>{portfolioView}</Styled.Canvas>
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
          {saving
            ? "Salvando..."
            : dirty
              ? "Alterações pendentes"
              : "Salvo"}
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
          <Styled.ToolbarButton
            type="button"
            $primary
            disabled={saving || !dirty}
            onClick={() => void save()}
          >
            <FaSave aria-hidden="true" /> {saving ? "Salvando..." : "Salvar"}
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
              {portfolio.sections.map((section, index) => {
                const key = sectionKey(section, index);
                const label =
                  section.type === "CUSTOM"
                    ? section.title || SECTION_LABELS.CUSTOM
                    : SECTION_LABELS[section.type];
                return (
                  <Styled.SectionItem
                    key={key}
                    $active={activeKey === key}
                    $hidden={!section.visible}
                  >
                    <button
                      type="button"
                      className="section-name"
                      onClick={() => scrollToSection(key)}
                    >
                      {label}
                    </button>
                    <Styled.SectionActions>
                      <button
                        type="button"
                        aria-label={`Mover seção ${label} para cima`}
                        disabled={index === 0}
                        onClick={() => moveSection(index, -1)}
                      >
                        <FaArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Mover seção ${label} para baixo`}
                        disabled={index === portfolio.sections.length - 1}
                        onClick={() => moveSection(index, 1)}
                      >
                        <FaArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          section.visible
                            ? `Ocultar seção ${label}`
                            : `Mostrar seção ${label}`
                        }
                        aria-pressed={!section.visible}
                        onClick={() =>
                          patchSection(index, { visible: !section.visible })
                        }
                      >
                        {section.visible ? <FaEye /> : <FaEyeSlash />}
                      </button>
                      {section.type === "CUSTOM" && (
                        <button
                          type="button"
                          aria-label={`Remover seção ${label}`}
                          onClick={() => removeSection(index)}
                        >
                          <FaTrashAlt aria-hidden="true" />
                        </button>
                      )}
                    </Styled.SectionActions>
                  </Styled.SectionItem>
                );
              })}
            </Styled.SectionList>
            <Styled.AddSectionButton type="button" onClick={addSection}>
              <FaPlus aria-hidden="true" /> Adicionar seção
            </Styled.AddSectionButton>
          </Styled.SectionsPanel>
        )}

        <Styled.CanvasWrap>
          <Styled.Canvas>{portfolioView}</Styled.Canvas>
        </Styled.CanvasWrap>

        {!preview && (
          <Styled.CustomizePanel aria-label="Personalizar portfólio">
            <h2>Personalizar</h2>

            <h3>Conteúdo</h3>
            <Styled.EditorField>
              Nome exibido
              <input
                value={portfolio.displayName ?? ""}
                onChange={(event) =>
                  update({ displayName: event.target.value })
                }
              />
            </Styled.EditorField>
            <Styled.EditorField>
              Headline
              <textarea
                rows={2}
                value={portfolio.headline ?? ""}
                onChange={(event) => update({ headline: event.target.value })}
              />
            </Styled.EditorField>
            <Styled.EditorField>
              Bio
              <textarea
                rows={3}
                value={portfolio.bio ?? ""}
                onChange={(event) => update({ bio: event.target.value })}
              />
            </Styled.EditorField>
            <Styled.EditorField>
              URL da foto
              <input
                value={portfolio.photoUrl ?? ""}
                placeholder="https://..."
                onChange={(event) =>
                  update({ photoUrl: event.target.value || null })
                }
              />
            </Styled.EditorField>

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
                  onClick={() => update({ accentColor: color.value })}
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
                onChange={(event) =>
                  update({ headingFont: event.target.value })
                }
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
                onChange={(event) => update({ bodyFont: event.target.value })}
              >
                {FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </Styled.FieldRow>

            <Styled.PanelActions>
              <Styled.PanelButton type="button" onClick={() => void load()}>
                Descartar
              </Styled.PanelButton>
              <Styled.PanelButton
                type="button"
                $primary
                disabled={saving || !dirty}
                onClick={() => void save()}
              >
                {saving ? "Salvando..." : "Salvar"}
              </Styled.PanelButton>
            </Styled.PanelActions>
            <Styled.PanelNote>
              As alterações são salvas no servidor e aparecem no seu
              portfólio público
              {portfolio.username ? ` em /${portfolio.username}` : ""}.
            </Styled.PanelNote>
          </Styled.CustomizePanel>
        )}
      </Styled.EditorBody>
    </Styled.EditorShell>
  );
};
