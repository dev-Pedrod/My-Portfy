import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { ViewCount, formatViewCount } from './ViewCount';

describe('formatViewCount', () => {
  it('formata em pt-BR com mil abreviado', () => {
    expect(formatViewCount(0)).toBe('0');
    expect(formatViewCount(999)).toBe('999');
    expect(formatViewCount(1_000)).toBe('1 mil');
    expect(formatViewCount(1_250)).toBe('1,2 mil');
    expect(formatViewCount(2_000)).toBe('2 mil');
    expect(formatViewCount(12_345)).toBe('12,3 mil');
  });
});

describe('ViewCount', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('expõe a explicação completa no aria-label e não é botão', () => {
    renderWithProviders(<ViewCount count={128} />);
    const counter = screen.getByLabelText(
      'Visualizações: 128. Pessoas que visualizaram. Cada pessoa conta uma vez só.',
    );
    expect(counter.tagName).toBe('SPAN');
    expect(screen.getByText('128')).toBeInTheDocument();
  });

  // Regressão: o balão era centralizado na âncora e as âncoras
  // moram na borda direita (selo no canto da moldura, linha
  // própria à direita), então ele vazava e era cortado pela
  // moldura/tela no desktop e no celular. Ele ancora na borda
  // direita da âncora e cresce para a esquerda.
  it('o balão ancora na borda direita da âncora, sem centralizar (inline e selo)', () => {
    renderWithProviders(<ViewCount count={5} />);
    const tip = screen.getByText('Visualizações');
    expect(getComputedStyle(tip).right).toBe('0px');
    expect(getComputedStyle(tip).left).toBe('auto');
    expect(getComputedStyle(tip).transform).not.toContain('translateX');
  });

  it('o balão do selo sobre a foto também ancora na borda direita', () => {
    renderWithProviders(<ViewCount count={5} variant="badge" />);
    const tip = screen.getByText('Visualizações');
    expect(getComputedStyle(tip).right).toBe('0px');
    expect(getComputedStyle(tip).left).toBe('auto');
    expect(getComputedStyle(tip).transform).not.toContain('translateX');
  });

  it('mostra o tooltip no hover e esconde ao sair', () => {
    renderWithProviders(<ViewCount count={5} />);
    const tip = screen.getByText('Visualizações');
    expect(tip).toHaveStyle('opacity: 0');
    const counter = screen.getByLabelText(/Visualizações: 5/);
    fireEvent.mouseEnter(counter);
    expect(tip).toHaveStyle('opacity: 1');
    fireEvent.mouseLeave(counter);
    expect(tip).toHaveStyle('opacity: 0');
  });

  it('no toque, o tooltip exige segurar ~450ms e some ao soltar', () => {
    vi.useFakeTimers();
    renderWithProviders(<ViewCount count={5} />);
    const tip = screen.getByText('Visualizações');
    const counter = screen.getByLabelText(/Visualizações: 5/);
    fireEvent.pointerDown(counter, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(449);
    });
    expect(tip).toHaveStyle('opacity: 0');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(tip).toHaveStyle('opacity: 1');
    fireEvent.pointerUp(counter);
    expect(tip).toHaveStyle('opacity: 0');
  });
});
