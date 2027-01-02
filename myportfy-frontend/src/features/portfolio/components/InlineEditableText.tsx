import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import styled from 'styled-components';

type InlineEditableTextProps = {
  /** Valor salvo/editável; null usa o texto padrão exibido. */
  value: string | null | undefined;
  /** Texto exibido quando ainda não há valor personalizado. */
  fallback: string;
  /** Nome acessível do campo, ex.: "Título da seção Sobre". */
  label: string;
  maxLength: number;
  onCommit: (value: string) => void;
  className?: string;
};

/**
 * Texto do preview editável ao clicar/tocar ou focar e pressionar
 * Enter/Espaço. Enter ou sair do campo confirma; Esc cancela e
 * restaura. Texto vazio não confirma: mostra o erro e mantém a
 * edição aberta para corrigir.
 */
export const InlineEditableText = ({
  value,
  fallback,
  label,
  maxLength,
  onCommit,
  className,
}: InlineEditableTextProps) => {
  const display = value?.trim() || fallback;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(display);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Enter/Esc encerram a edição; o blur da desmontagem não pode
  // confirmar de novo (nem desfazer o cancelamento do Esc).
  const finishedRef = useRef(false);
  const errorId = useId();

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  const start = () => {
    finishedRef.current = false;
    setDraft(display);
    setError(null);
    setEditing(true);
  };

  const cancel = () => {
    finishedRef.current = true;
    setDraft(display);
    setError(null);
    setEditing(false);
  };

  const commit = () => {
    if (finishedRef.current) return;
    const next = draft.trim();
    if (!next) {
      setError('O texto não pode ficar vazio.');
      inputRef.current?.focus();
      return;
    }
    finishedRef.current = true;
    setError(null);
    setEditing(false);
    if (next !== display) onCommit(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
    }
  };

  if (!editing) {
    return (
      <InlineButton
        type="button"
        className={className}
        aria-label={`Editar ${label.toLowerCase()}: ${display}`}
        title="Clique para editar"
        onClick={start}
      >
        {display}
      </InlineButton>
    );
  }

  return (
    <InlineWrap className={className}>
      <InlineInput
        ref={inputRef}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={draft}
        maxLength={maxLength}
        onChange={(event) => {
          setDraft(event.target.value);
          if (error && event.target.value.trim()) setError(null);
        }}
        onBlur={commit}
        onKeyDown={handleKeyDown}
      />
      {error && (
        <InlineError id={errorId} role="alert">
          {error}
        </InlineError>
      )}
    </InlineWrap>
  );
};

const InlineButton = styled.button`
  display: inline;
  max-width: 100%;
  min-height: 4.4rem;
  padding: 0.2rem 0.4rem;
  margin: -0.2rem -0.4rem;
  border: none;
  border-bottom: 0.2rem dashed transparent;
  border-radius: 0.6rem;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: inherit;
  overflow-wrap: anywhere;
  word-break: break-word;
  cursor: text;

  &:hover {
    border-bottom-color: currentColor;
    background: color-mix(in srgb, currentColor 7%, transparent);
  }

  &:focus-visible {
    outline: 0.25rem solid ${({ theme }) => theme.colors.mintDark};
    outline-offset: 0.25rem;
  }
`;

const InlineWrap = styled.span`
  display: inline-grid;
  max-width: 100%;
  gap: 0.4rem;
  vertical-align: baseline;
`;

const InlineInput = styled.input`
  width: min(36rem, 85vw);
  max-width: 100%;
  min-height: 4.4rem;
  padding: 0.4rem 0.8rem;
  border: 0.2rem solid ${({ theme }) => theme.colors.mintDark};
  border-radius: 0.8rem;
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
  text-align: inherit;

  &:focus-visible {
    outline: 0.25rem solid
      color-mix(
        in srgb,
        ${({ theme }) => theme.colors.mintStrong} 65%,
        transparent
      );
    outline-offset: 0.15rem;
  }

  &[aria-invalid='true'] {
    border-color: ${({ theme }) => theme.colors.crimson};
  }
`;

const InlineError = styled.span`
  font-family: 'Open Sans', sans-serif;
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.4;
  color: ${({ theme }) => theme.colors.inlineErrorText};
`;
