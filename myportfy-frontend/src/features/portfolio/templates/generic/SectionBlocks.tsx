import type { DragEvent as ReactDragEvent, ReactNode } from 'react';
import { FaCamera } from 'react-icons/fa';

import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { RichText } from '../../../../shared/rich-text/RichText';
import type { PortfolioItem, PortfolioSection } from '../../types';
import { safeHttpUrl } from '../../validation';
import * as Styled from './styles';

/** Props de arrastar e soltar de um item; vazio fora do editor. */
export type ItemDropProps = {
  onDragOver?: (event: ReactDragEvent) => void;
  onDrop?: (event: ReactDragEvent) => void;
};

export type SectionBlocksProps = {
  section: PortfolioSection;
  sectionIndex: number;
  editing: boolean;
  renderItemActions: (
    section: PortfolioSection,
    sectionIndex: number,
    item: PortfolioItem,
    itemIndex: number,
  ) => ReactNode;
  itemDropProps: (
    section: PortfolioSection,
    sectionIndex: number,
    itemIndex: number,
  ) => ItemDropProps;
  renderItemEditor: (
    section: PortfolioSection,
    sectionIndex: number,
  ) => ReactNode;
  openCardImagePicker: (section: number, item: number) => void;
};

/** Blocos internos (biblioteca etapa 2) de uma seção de texto. */
export const SectionBlocks = ({
  section,
  sectionIndex,
  editing,
  renderItemActions,
  itemDropProps,
  renderItemEditor,
  openCardImagePicker,
}: SectionBlocksProps) => {
  const blocks = section.items
    .map((item, itemIndex) => ({ item, itemIndex }))
    .filter(({ item }) => item.kind);
  if (blocks.length === 0 && !editing) return null;
  return (
    <Styled.BlockList>
      {blocks.map(({ item, itemIndex }) => {
        const actions = renderItemActions(
          section,
          sectionIndex,
          item,
          itemIndex,
        );
        const drop = itemDropProps(section, sectionIndex, itemIndex);
        const imageUrl = safeHttpUrl(item.imageUrl);
        const linkUrl = safeHttpUrl(item.linkUrl);
        switch (item.kind) {
          case 'DIVIDER':
            return (
              <Styled.BlockDivider key={itemIndex} {...drop}>
                <hr />
                {actions}
              </Styled.BlockDivider>
            );
          case 'CTA':
            return (
              <Styled.BlockCta key={itemIndex} {...drop}>
                {linkUrl && !editing ? (
                  <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                    {item.title || 'Saiba mais'}
                  </a>
                ) : (
                  <span>{item.title || 'Saiba mais'}</span>
                )}
                {actions}
              </Styled.BlockCta>
            );
          case 'IMAGE':
            return (
              <Styled.BlockImage key={itemIndex} {...drop}>
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    srcSet={imageSrcSet(imageUrl, [480, 800, 1200, 1600])}
                    sizes="(max-width: 768px) 90vw, 720px"
                    alt={item.title ?? ''}
                    loading="lazy"
                  />
                ) : editing ? (
                  <button
                    type="button"
                    onClick={() => openCardImagePicker(sectionIndex, itemIndex)}
                  >
                    <FaCamera aria-hidden="true" /> Adicionar imagem
                  </button>
                ) : null}
                {item.title && <figcaption>{item.title}</figcaption>}
                {actions}
              </Styled.BlockImage>
            );
          case 'LIST':
            return (
              <Styled.BlockText key={itemIndex} {...drop}>
                {item.title && <h3>{item.title}</h3>}
                <ul>
                  {(item.description ?? '')
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
                {actions}
              </Styled.BlockText>
            );
          case 'CARD':
            return (
              <Styled.BlockCard key={itemIndex} {...drop}>
                {imageUrl && <img src={imageUrl} alt="" loading="lazy" />}
                <div>
                  {item.title && <h3>{item.title}</h3>}
                  {item.description && <RichText value={item.description} />}
                  {linkUrl && !editing && (
                    <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                      Ver mais
                    </a>
                  )}
                </div>
                {actions}
              </Styled.BlockCard>
            );
          default:
            return (
              <Styled.BlockText key={itemIndex} {...drop}>
                {item.title && <h3>{item.title}</h3>}
                {item.description && <RichText value={item.description} />}
                {actions}
              </Styled.BlockText>
            );
        }
      })}
      {editing && renderItemEditor(section, sectionIndex)}
    </Styled.BlockList>
  );
};
