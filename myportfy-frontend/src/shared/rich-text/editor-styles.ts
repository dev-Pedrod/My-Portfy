import styled from 'styled-components';

export const Wrap = styled.div<{ $plain?: boolean }>`
  position: relative;
  ${(props) =>
    props.$plain
      ? 'background: transparent;'
      : `border: 1px solid #d8dee9;
  border-radius: 12px;
  background: #fff;
  &:focus-within { border-color: #5cebae; box-shadow: 0 0 0 3px rgba(92, 235, 174, 0.25); }`}
`;

export const Toolbar = styled.div<{ $plain?: boolean }>`
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px;
  ${(props) =>
    props.$plain
      ? 'border-top: 1px solid #edf1f5; padding: 6px 0 0;'
      : `border-bottom: 1px solid #edf1f5;
  border-radius: 12px 12px 0 0;
  background: #fcfcfc;`}
`;

export const ToolButton = styled.button`
  min-width: 36px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #101522;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  &:hover,
  &:focus-visible {
    background: #a0f3d0;
    outline: none;
  }
`;

export const Editable = styled.div<{ $rows?: number }>`
  min-height: ${(props) => (props.$rows ?? 4) * 1.45}em;
  padding: 12px;
  color: #2f2e41;
  line-height: 1.5;
  overflow-wrap: anywhere;
  outline: none;
  &:empty::before {
    content: attr(data-placeholder);
    color: #8a93a6;
    pointer-events: none;
  }
  p,
  ul,
  ol,
  blockquote {
    margin: 0 0 0.6em;
  }
  h3 {
    font-size: 1.15em;
    margin: 0.7em 0 0.35em;
  }
  h4 {
    font-size: 1.02em;
    margin: 0.7em 0 0.35em;
  }
  ul,
  ol {
    padding-left: 1.4em;
  }
  blockquote {
    border-left: 3px solid #5cebae;
    padding-left: 0.8em;
  }
  a {
    color: #0e7a4f;
  }
  .tag-chip {
    color: #0e7a4f;
    background: rgba(160, 243, 208, 0.55);
    border-radius: 6px;
    padding: 0 4px;
    font-weight: 600;
    white-space: nowrap;
  }
`;
