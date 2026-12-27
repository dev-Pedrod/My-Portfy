import { describe, expect, it } from 'vitest';

import type { Portfolio } from './types';
import {
  PALETTE_PRESETS,
  PORTFOLIO_FONTS,
  isDarkColor,
  loadPortfolioFonts,
  resolvePortfolioTheme,
} from './theme';

const base: Portfolio = {
  publicId: 'portfolio-1',
  username: 'maria',
  displayName: 'Maria',
  headline: null,
  bio: null,
  photoUrl: null,
  accentColor: null,
  headingFont: null,
  bodyFont: null,
  sections: [],
};

describe('resolvePortfolioTheme', () => {
  it('defaults reproduzem o visual atual', () => {
    const theme = resolvePortfolioTheme(base);
    expect(theme.accent).toBe('#5CEBAE');
    expect(theme.background).toBe('#FCFCFC');
    expect(theme.heading).toBe('#101522');
    expect(theme.headingFont).toBe('Montserrat');
    expect(theme.bodyFont).toBe('Open Sans');
    expect(theme.heroAlignment).toBe('left');
    expect(theme.buttonStyle).toBe('solid');
  });

  it('aplica cores, fontes e layout salvos; inválidos caem no default', () => {
    const theme = resolvePortfolioTheme({
      ...base,
      backgroundColor: '#FFF8E7',
      buttonColor: 'vermelho',
      headingFont: 'Playfair Display',
      bodyFont: 'Fonte Inventada',
      heroAlignment: 'center',
      containerWidth: 'wide',
      borderRadius: 'square',
      buttonStyle: 'outline',
    });
    expect(theme.background).toBe('#FFF8E7');
    expect(theme.button).toBe(theme.accent);
    expect(theme.headingFont).toBe('Playfair Display');
    expect(theme.bodyFont).toBe('Open Sans');
    expect(theme.heroAlignment).toBe('center');
    expect(theme.containerWidth).toBe('132rem');
    expect(theme.radius).toBe('0.4rem');
    expect(theme.buttonStyle).toBe('outline');
  });

  it('catálogo tem fontes variadas e paletas completas', () => {
    expect(PORTFOLIO_FONTS.length).toBeGreaterThanOrEqual(15);
    expect(PORTFOLIO_FONTS).toContain('Poppins');
    expect(PORTFOLIO_FONTS).toContain('Playfair Display');
    for (const palette of PALETTE_PRESETS) {
      expect(palette.values.backgroundColor).toMatch(/^#[0-9A-F]{6}$/i);
      expect(palette.values.buttonColor).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('carrega só as fontes escolhidas, uma vez', () => {
    loadPortfolioFonts(['Poppins', 'Fonte Inventada']);
    loadPortfolioFonts(['Poppins']);
    const links = document.head.querySelectorAll(
      'link[data-portfolio-fonts="Poppins"]',
    );
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toContain('family=Poppins');
  });
});

describe('isDarkColor', () => {
  it('classifica os fundos dos templates por luminância', () => {
    expect(isDarkColor('#101522')).toBe(true);
    expect(isDarkColor('#0D1220')).toBe(true);
    expect(isDarkColor('#FCFCFC')).toBe(false);
    expect(isDarkColor('#FFFFFF')).toBe(false);
    expect(isDarkColor('#FFF8F4')).toBe(false);
  });

  it('cor fora do formato conta como clara', () => {
    expect(isDarkColor(null)).toBe(false);
    expect(isDarkColor(undefined)).toBe(false);
    expect(isDarkColor('navy')).toBe(false);
  });
});
