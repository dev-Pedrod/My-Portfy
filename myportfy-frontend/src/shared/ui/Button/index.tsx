import type { MouseEventHandler, ReactNode } from 'react';

import * as Styled from './styles';

type ButtonProps = {
  children: ReactNode;
  background?: boolean;
  to?: string;
  type?: 'link' | 'scroll' | 'default';
  onClick?: MouseEventHandler<HTMLElement>;
  disabled?: boolean;
  loading?: boolean;
};

export const Button = ({
  children,
  background = true,
  to,
  type = 'default',
  onClick,
  disabled = false,
  loading = false,
}: ButtonProps) => {
  const isDisabled = disabled || loading;
  const content = (
    <>
      {loading && <Styled.Spinner aria-hidden="true" />}
      {children}
    </>
  );

  if (type === 'link') {
    return (
      <Styled.ButtonLink
        to={to ?? '#'}
        $background={background}
        aria-disabled={isDisabled || undefined}
        onClick={isDisabled ? (event) => event.preventDefault() : onClick}
      >
        {content}
      </Styled.ButtonLink>
    );
  }

  if (type === 'scroll') {
    return (
      <Styled.ButtonScroll
        to={to ?? ''}
        $background={background}
        aria-disabled={isDisabled || undefined}
        onClick={isDisabled ? undefined : (onClick as (() => void) | undefined)}
      >
        {content}
      </Styled.ButtonScroll>
    );
  }

  return (
    <Styled.Button
      type="button"
      $background={background}
      onClick={onClick}
      disabled={isDisabled}
      aria-busy={loading || undefined}
    >
      {content}
    </Styled.Button>
  );
};
