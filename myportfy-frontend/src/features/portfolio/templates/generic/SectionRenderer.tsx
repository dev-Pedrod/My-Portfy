import type {
  CSSProperties,
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from 'react';
import type { Location } from 'react-router-dom';
import { FaBolt, FaCamera, FaCheck, FaComment, FaPlus } from 'react-icons/fa';

import customization from '../../../../assets/images/customization.svg';
import customizationDark from '../../../../assets/images/customization-dark.svg';
import personalData from '../../../../assets/images/personal-data.svg';
import personalDataDark from '../../../../assets/images/personal-data-dark.svg';
import portfolioImg from '../../../../assets/images/portfolio.svg';
import portfolioDark from '../../../../assets/images/portfolio-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { useThemeMode } from '../../../../shared/ui/styles/theme-mode';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { RichText } from '../../../../shared/rich-text/RichText';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import type { MyPost } from '../../api/portfolio';
import { cardCropStyle, type CardCrop } from '../../card-crop';
import { InlineEditableText } from '../../components/InlineEditableText';
import { photoAdjustmentStyle, resolvePhotoShape } from '../../photo';
import type {
  Portfolio,
  PortfolioItem,
  PortfolioSection,
  SectionType,
} from '../../types';
import { PORTFOLIO_LIMITS, safeHttpUrl } from '../../validation';
import { EditableCardImage } from './EditableCardImage';
import { SectionBlocks, type ItemDropProps } from './SectionBlocks';
import * as Styled from './styles';

const PROJECT_ART = [portfolioImg, personalData, customization];
const PROJECT_ART_DARK = [portfolioDark, personalDataDark, customizationDark];

export const sectionKey = (section: PortfolioSection, index: number) =>
  `${section.type.toLowerCase()}-${section.id ?? index}`;

/**
 * Id de âncora da seção no portfólio público/editor: a primeira seção
 * de cada tipo ganha o id semântico (`pf-projects`, `pf-contact`...)
 * para os links do topo e os botões do hero rolarem até ela; seções
 * repetidas usam a chave única.
 */
export const sectionAnchorId = (
  sections: PortfolioSection[],
  section: PortfolioSection,
  index: number,
) =>
  sections.slice(0, index).some((other) => other.type === section.type)
    ? `pf-${sectionKey(section, index)}`
    : `pf-${section.type.toLowerCase()}`;

type SectionAlignmentProps = {
  'data-text-alignment': PortfolioSection['textAlignment'];
  'data-title-alignment': PortfolioSection['titleAlignment'];
  style: CSSProperties;
};

/**
 * Tudo que a renderização de uma seção lê do GenericTemplate: os
 * dados do portfólio, o estado do editor e os renderizadores de
 * itens/ferramentas que continuam no componente pai.
 */
export type SectionRenderContext = {
  portfolio: Portfolio;
  editing: boolean;
  location: Location;
  uploadingCardImage: string | null;
  postSearch: string;
  myPosts: MyPost[];
  postsLoading: boolean;
  update: (patch: Partial<Portfolio>) => void;
  patchSection: (index: number, patch: Partial<PortfolioSection>) => void;
  setPostSearch: (value: string) => void;
  toggleFeaturedPost: (
    section: PortfolioSection,
    sectionIndex: number,
    post: MyPost,
  ) => void;
  openCardImagePicker: (section: number, item: number) => void;
  onItemCropChange: (section: number, item: number, crop: CardCrop) => void;
  share: () => void;
  hasVisibleSection: (type: SectionType) => boolean;
  handleAnchorClick: (
    type: SectionType,
  ) => (event: ReactMouseEvent<HTMLAnchorElement>) => void;
  sectionAlignmentProps: (section: PortfolioSection) => SectionAlignmentProps;
  renderAlignmentToolbar: (
    section: PortfolioSection,
    index: number,
  ) => ReactNode;
  renderSectionTitle: (
    section: PortfolioSection,
    index: number,
    fallback: string,
  ) => ReactNode;
  renderItems: (section: PortfolioSection, sectionIndex: number) => ReactNode;
  renderItemsToolbar: (
    section: PortfolioSection,
    sectionIndex: number,
  ) => ReactNode;
  renderItemActions: (
    section: PortfolioSection,
    sectionIndex: number,
    item: PortfolioItem,
    itemIndex: number,
  ) => ReactNode;
  renderItemEditor: (
    section: PortfolioSection,
    sectionIndex: number,
  ) => ReactNode;
  itemDropProps: (
    section: PortfolioSection,
    sectionIndex: number,
    itemIndex: number,
  ) => ItemDropProps;
  defaultLayout: (section: PortfolioSection) => 'chips' | 'list' | 'cards';
  itemStyleVars: (section: PortfolioSection) => CSSProperties;
  renderSocialLinks: (
    section: PortfolioSection,
    sectionIndex: number,
  ) => ReactNode;
  renderSocialToolbar: (
    section: PortfolioSection,
    sectionIndex: number,
  ) => ReactNode;
};

export type SectionRendererProps = {
  section: PortfolioSection;
  index: number;
  context: SectionRenderContext;
};

export const SectionRenderer = ({
  section,
  index,
  context,
}: SectionRendererProps) => {
  const { resolved } = useThemeMode();
  const projectArt = resolved === 'dark' ? PROJECT_ART_DARK : PROJECT_ART;
  const heroFallbackArt = useThemedArt(customization, customizationDark);
  const {
    portfolio,
    editing,
    location,
    uploadingCardImage,
    postSearch,
    myPosts,
    postsLoading,
    update,
    patchSection,
    setPostSearch,
    toggleFeaturedPost,
    openCardImagePicker,
    onItemCropChange,
    share,
    hasVisibleSection,
    handleAnchorClick,
    sectionAlignmentProps,
    renderAlignmentToolbar,
    renderSectionTitle,
    renderItems,
    renderItemsToolbar,
    renderItemActions,
    renderItemEditor,
    itemDropProps,
    defaultLayout,
    itemStyleVars,
    renderSocialLinks,
    renderSocialToolbar,
  } = context;
  if (!section.visible) return null;
  const anchorId = sectionAnchorId(portfolio.sections, section, index);

  switch (section.type) {
    case 'HERO': {
      // Foto legada com esquema inválido (ex.: javascript:) nunca
      // vai para o <img>: cai na ilustração padrão (#53).
      const photoUrl = safeHttpUrl(portfolio.photoUrl);
      return (
        <Styled.PortfolioSection
          id={anchorId}
          className="pf-hero"
          {...sectionAlignmentProps(section)}
        >
          <Styled.HeroGrid className="pf-hero-grid">
            <div>
              <Styled.HeroTitle>
                {editing ? (
                  <InlineEditableText
                    value={portfolio.headline}
                    fallback={portfolio.displayName ?? 'Meu portfólio'}
                    label="Título principal"
                    maxLength={PORTFOLIO_LIMITS.headline}
                    onCommit={(headline) => update({ headline })}
                  />
                ) : (
                  (portfolio.headline ?? portfolio.displayName)
                )}
              </Styled.HeroTitle>
              <Styled.HeroText as="div" className="pf-text-box">
                <RichText value={portfolio.bio} />
              </Styled.HeroText>
              {(hasVisibleSection('PROJECTS') ||
                hasVisibleSection('CONTACT')) && (
                <Styled.HeroActions className="pf-hero-actions">
                  {hasVisibleSection('PROJECTS') && (
                    <Styled.AccentLink
                      className="pf-cta"
                      href="#pf-projects"
                      onClick={handleAnchorClick('PROJECTS')}
                    >
                      Ver meu trabalho
                    </Styled.AccentLink>
                  )}
                  {hasVisibleSection('CONTACT') && (
                    <Styled.GhostLink
                      href="#pf-contact"
                      onClick={handleAnchorClick('CONTACT')}
                    >
                      Falar comigo
                    </Styled.GhostLink>
                  )}
                </Styled.HeroActions>
              )}
              {renderAlignmentToolbar(section, index)}
            </div>
            <Styled.HeroArt
              className="pf-hero-art"
              data-shape={resolvePhotoShape(portfolio)}
            >
              <img
                style={photoUrl ? photoAdjustmentStyle(portfolio) : undefined}
                src={photoUrl ?? heroFallbackArt}
                srcSet={
                  photoUrl
                    ? imageSrcSet(photoUrl, [480, 800, 1200, 1600, 2048])
                    : undefined
                }
                sizes="(max-width: 768px) 90vw, 560px"
                alt={
                  photoUrl
                    ? `Foto de ${portfolio.displayName ?? 'portfólio'}`
                    : 'Ilustração do portfólio'
                }
              />
            </Styled.HeroArt>
          </Styled.HeroGrid>
        </Styled.PortfolioSection>
      );
    }
    case 'ABOUT':
    case 'CUSTOM':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          data-section-index={index}
          {...sectionAlignmentProps(section)}
        >
          <Styled.SectionHeading>
            {renderSectionTitle(
              section,
              index,
              section.type === 'ABOUT' ? 'Sobre mim' : 'Nova seção',
            )}
          </Styled.SectionHeading>
          {editing ? (
            <Styled.CustomSectionText
              aria-label="Texto da seção"
              rows={3}
              value={section.text ?? ''}
              onChange={(event) =>
                patchSection(index, { text: event.target.value })
              }
            />
          ) : (
            <Styled.SectionLead className="pf-text-box">
              {section.text}
            </Styled.SectionLead>
          )}
          <SectionBlocks
            section={section}
            sectionIndex={index}
            editing={editing}
            renderItemActions={renderItemActions}
            itemDropProps={itemDropProps}
            renderItemEditor={renderItemEditor}
            openCardImagePicker={openCardImagePicker}
          />
          {renderAlignmentToolbar(section, index)}
        </Styled.PortfolioSection>
      );
    case 'PROJECTS':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          {...sectionAlignmentProps(section)}
        >
          <Styled.SectionHeading>
            {renderSectionTitle(section, index, 'Projetos em destaque')}
          </Styled.SectionHeading>
          {renderAlignmentToolbar(section, index)}
          {defaultLayout(section) !== 'cards' ? (
            renderItems(section, index)
          ) : (
            <Styled.ProjectsGrid style={itemStyleVars(section)}>
              {section.items.map((item, itemIndex) => {
                const linkUrl = safeHttpUrl(item.linkUrl);
                const imageUrl =
                  safeHttpUrl(item.imageUrl) ??
                  projectArt[itemIndex % projectArt.length];
                const cardImage = editing ? (
                  <EditableCardImage
                    item={item}
                    imageUrl={imageUrl}
                    srcSet={imageSrcSet(
                      safeHttpUrl(item.imageUrl),
                      [480, 800, 1200, 1600],
                    )}
                    uploading={uploadingCardImage === `${index}-${itemIndex}`}
                    label={`Trocar foto do card ${item.title ?? itemIndex + 1}`}
                    onPick={() => openCardImagePicker(index, itemIndex)}
                    onCrop={(crop) => onItemCropChange(index, itemIndex, crop)}
                  />
                ) : (
                  <img
                    src={imageUrl}
                    srcSet={imageSrcSet(
                      safeHttpUrl(item.imageUrl),
                      [480, 800, 1200, 1600],
                    )}
                    sizes="(max-width: 768px) 90vw, 400px"
                    alt=""
                    style={cardCropStyle(item)}
                  />
                );
                const cardContent = (
                  <>
                    {cardImage}
                    <div>
                      <h3>{item.title}</h3>
                      <RichText value={item.description} />
                      {linkUrl && (
                        <Styled.ProjectCardCta>
                          Ver projeto
                        </Styled.ProjectCardCta>
                      )}
                    </div>
                  </>
                );
                // Com link http/https válido o card inteiro é clicável;
                // sem link é só um card, sem parecer botão morto (#58).
                if (editing) {
                  return (
                    <Styled.ProjectCard
                      key={itemIndex}
                      {...itemDropProps(section, index, itemIndex)}
                    >
                      {cardContent}
                      {renderItemActions(section, index, item, itemIndex)}
                    </Styled.ProjectCard>
                  );
                }
                return linkUrl ? (
                  <Styled.ProjectCardLink
                    key={itemIndex}
                    href={linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Ver projeto ${item.title ?? ''} (abre em nova aba)`}
                  >
                    {cardContent}
                  </Styled.ProjectCardLink>
                ) : (
                  <Styled.ProjectCard key={itemIndex}>
                    {cardContent}
                  </Styled.ProjectCard>
                );
              })}
            </Styled.ProjectsGrid>
          )}
          {renderItemsToolbar(section, index)}
        </Styled.PortfolioSection>
      );
    case 'SKILLS':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          {...sectionAlignmentProps(section)}
        >
          <Styled.SectionHeading>
            {renderSectionTitle(section, index, 'Habilidades')}
          </Styled.SectionHeading>
          {renderAlignmentToolbar(section, index)}
          {renderItems(section, index)}
          {renderItemsToolbar(section, index)}
        </Styled.PortfolioSection>
      );
    case 'EXPERIENCE':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          {...sectionAlignmentProps(section)}
        >
          <Styled.SectionHeading>
            {renderSectionTitle(section, index, 'Experiência')}
          </Styled.SectionHeading>
          {renderAlignmentToolbar(section, index)}
          {renderItems(section, index)}
          {renderItemsToolbar(section, index)}
        </Styled.PortfolioSection>
      );
    case 'POSTS':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          {...sectionAlignmentProps(section)}
        >
          <Styled.SectionHeading>
            {renderSectionTitle(section, index, 'Publicações')}
          </Styled.SectionHeading>
          {renderAlignmentToolbar(section, index)}
          {section.items.length === 0 && !editing && (
            <Styled.SectionLead className="pf-text-box">
              Nenhuma publicação destacada ainda.
            </Styled.SectionLead>
          )}
          <Styled.ProjectsGrid style={itemStyleVars(section)}>
            {section.items.map((item, itemIndex) => {
              const imageUrl = safeHttpUrl(item.imageUrl);
              // Publicação sem título ainda precisa de texto visível
              // e rótulo acessível no card clicável.
              const heading =
                item.title?.trim() ||
                richTextPlainText(item.description) ||
                'Publicação sem título';
              const card = (
                <>
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      srcSet={imageSrcSet(imageUrl, [480, 800, 1200, 1600])}
                      sizes="(max-width: 768px) 90vw, 400px"
                      alt=""
                    />
                  )}
                  <div>
                    <h3>{heading}</h3>
                    {item.description &&
                      richTextPlainText(item.description) !== heading && (
                        <RichText value={item.description} />
                      )}
                    <Styled.PostCardMeta>
                      <span>
                        <FaBolt aria-hidden="true" /> {item.reactionCount ?? 0}
                      </span>
                      <span>
                        <FaComment aria-hidden="true" />{' '}
                        {item.commentCount ?? 0}
                      </span>
                    </Styled.PostCardMeta>
                  </div>
                </>
              );
              if (editing) {
                return (
                  <Styled.ProjectCard
                    key={item.postPublicId ?? itemIndex}
                    {...itemDropProps(section, index, itemIndex)}
                  >
                    {card}
                    {renderItemActions(section, index, item, itemIndex)}
                  </Styled.ProjectCard>
                );
              }
              return (
                <Styled.FeaturedPostCard
                  key={item.postPublicId ?? itemIndex}
                  to={`/post/${item.postPublicId}`}
                  state={{ background: location }}
                  aria-label={`Abrir publicação ${heading}`}
                >
                  {card}
                </Styled.FeaturedPostCard>
              );
            })}
          </Styled.ProjectsGrid>
          {editing && (
            <Styled.PostPicker aria-label="Escolher publicações destacadas">
              <input
                aria-label="Buscar nas minhas publicações"
                placeholder="Buscar nas minhas publicações..."
                value={postSearch}
                onChange={(event) => setPostSearch(event.target.value)}
              />
              {postsLoading ? (
                <p>Carregando suas publicações...</p>
              ) : myPosts.length === 0 ? (
                <p>
                  Nenhuma publicação encontrada. Publique no feed para destacar
                  aqui.
                </p>
              ) : (
                <ul>
                  {myPosts.map((post) => {
                    const selected = section.items.some(
                      (item) => item.postPublicId === post.publicId,
                    );
                    return (
                      <li key={post.publicId}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          disabled={!selected && section.items.length >= 6}
                          onClick={() =>
                            toggleFeaturedPost(section, index, post)
                          }
                        >
                          {selected ? (
                            <FaCheck aria-hidden="true" />
                          ) : (
                            <FaPlus aria-hidden="true" />
                          )}
                          {post.title}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p>
                {section.items.length}/6 publicações escolhidas. Arraste os
                cards para reordenar.
              </p>
            </Styled.PostPicker>
          )}
        </Styled.PortfolioSection>
      );
    case 'CONTACT':
      return (
        <Styled.PortfolioSection
          id={anchorId}
          {...sectionAlignmentProps(section)}
        >
          <Styled.ContactBox>
            <h2>
              {renderSectionTitle(section, index, 'Vamos trabalhar juntos?')}
            </h2>
            {editing ? (
              <Styled.CustomSectionText
                aria-label="Texto da seção de contato"
                rows={2}
                value={section.text ?? ''}
                onChange={(event) =>
                  patchSection(index, { text: event.target.value })
                }
              />
            ) : (
              <p>{section.text}</p>
            )}
            {renderAlignmentToolbar(section, index)}
            {renderSocialLinks(section, index)}
            {renderSocialToolbar(section, index)}
            <Styled.AccentButton
              className="pf-cta"
              type="button"
              onClick={share}
            >
              Compartilhar este portfólio
            </Styled.AccentButton>
          </Styled.ContactBox>
        </Styled.PortfolioSection>
      );
    default:
      return null;
  }
};
