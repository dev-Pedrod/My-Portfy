import type { CSSProperties } from "react";

import type { Portfolio } from "../types/template";

/** Catálogo de fontes do editor (Google Fonts populares). */
export const PORTFOLIO_FONTS = [
  "Montserrat",
  "Open Sans",
  "Poppins",
  "Inter",
  "Roboto",
  "Lato",
  "Playfair Display",
  "Merriweather",
  "Space Grotesk",
  "DM Sans",
  "Work Sans",
  "Raleway",
  "Nunito",
  "Source Sans 3",
  "Rubik",
  "Archivo",
  "Libre Baskerville",
  "Cormorant Garamond",
  "JetBrains Mono",
  "Bebas Neue",
] as const;

export type PalettePreset = {
  name: string;
  values: Partial<Portfolio>;
};

/** Paletas prontas; aplicar preserva conteúdo, só troca o tema. */
export const PALETTE_PRESETS: PalettePreset[] = [
  {
    name: "Menta (padrão)",
    values: {
      accentColor: "#5CEBAE",
      backgroundColor: "#FCFCFC",
      textColor: "#2F2E41",
      headingColor: "#101522",
      buttonColor: "#5CEBAE",
      buttonTextColor: "#101522",
      logoColor: "#5CEBAE",
    },
  },
  {
    name: "Coral quente",
    values: {
      accentColor: "#FF8A7A",
      backgroundColor: "#FFF8F4",
      textColor: "#4A342E",
      headingColor: "#2B1A16",
      buttonColor: "#FF8A7A",
      buttonTextColor: "#2B1A16",
      logoColor: "#FF8A7A",
    },
  },
  {
    name: "Azul oceano",
    values: {
      accentColor: "#38BDF8",
      backgroundColor: "#F5FAFF",
      textColor: "#334155",
      headingColor: "#0C2D48",
      buttonColor: "#0284C7",
      buttonTextColor: "#FFFFFF",
      logoColor: "#38BDF8",
    },
  },
  {
    name: "Violeta criativo",
    values: {
      accentColor: "#C4B5FD",
      backgroundColor: "#FAF8FF",
      textColor: "#3B3355",
      headingColor: "#221C3A",
      buttonColor: "#7C5CFC",
      buttonTextColor: "#FFFFFF",
      logoColor: "#C4B5FD",
    },
  },
  {
    name: "Areia editorial",
    values: {
      accentColor: "#E7C873",
      backgroundColor: "#FFF9EC",
      textColor: "#4A4232",
      headingColor: "#26221A",
      buttonColor: "#26221A",
      buttonTextColor: "#FFF9EC",
      logoColor: "#E7C873",
    },
  },
  {
    name: "Rosa suave",
    values: {
      accentColor: "#F9A8D4",
      backgroundColor: "#FFF7FB",
      textColor: "#4A3040",
      headingColor: "#331C29",
      buttonColor: "#EC4899",
      buttonTextColor: "#FFFFFF",
      logoColor: "#F9A8D4",
    },
  },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const safeColor = (value: string | null | undefined, fallback: string) =>
  value && HEX.test(value) ? value : fallback;
const safeFont = (value: string | null | undefined, fallback: string) =>
  value && (PORTFOLIO_FONTS as readonly string[]).includes(value)
    ? value
    : fallback;

export type PortfolioTheme = {
  accent: string;
  background: string;
  text: string;
  heading: string;
  button: string;
  buttonText: string;
  logo: string;
  headingFont: string;
  bodyFont: string;
  heroAlignment: "left" | "center";
  containerWidth: string;
  sectionSpacing: string;
  radius: string;
  buttonRadius: string;
  buttonStyle: "solid" | "outline" | "soft";
};

/** Resolve o tema com defaults que reproduzem o visual atual. */
export function resolvePortfolioTheme(portfolio: Portfolio): PortfolioTheme {
  const accent = safeColor(portfolio.accentColor, "#5CEBAE");
  const radius =
    portfolio.borderRadius === "square"
      ? "0.4rem"
      : portfolio.borderRadius === "pill"
        ? "3.2rem"
        : "1.8rem";
  return {
    accent,
    background: safeColor(portfolio.backgroundColor, "#FCFCFC"),
    text: safeColor(portfolio.textColor, "#2F2E41"),
    heading: safeColor(portfolio.headingColor, "#101522"),
    button: safeColor(portfolio.buttonColor, accent),
    buttonText: safeColor(portfolio.buttonTextColor, "#101522"),
    logo: safeColor(portfolio.logoColor, accent),
    headingFont: safeFont(portfolio.headingFont, "Montserrat"),
    bodyFont: safeFont(portfolio.bodyFont, "Open Sans"),
    heroAlignment: portfolio.heroAlignment === "center" ? "center" : "left",
    containerWidth:
      portfolio.containerWidth === "narrow"
        ? "88rem"
        : portfolio.containerWidth === "wide"
          ? "132rem"
          : portfolio.containerWidth === "full"
            ? "100%"
            : "112rem",
    sectionSpacing:
      portfolio.sectionSpacing === "compact"
        ? "3.2rem"
        : portfolio.sectionSpacing === "spacious"
          ? "8rem"
          : "4.8rem",
    radius,
    buttonRadius:
      portfolio.borderRadius === "square" ? "0.6rem" : "999px",
    buttonStyle:
      portfolio.buttonStyle === "outline" || portfolio.buttonStyle === "soft"
        ? portfolio.buttonStyle
        : "solid",
  };
}

export function portfolioCssVars(theme: PortfolioTheme): CSSProperties {
  return {
    "--pf-accent": theme.accent,
    "--pf-bg": theme.background,
    "--pf-text": theme.text,
    "--pf-heading-color": theme.heading,
    "--pf-button": theme.button,
    "--pf-button-text": theme.buttonText,
    "--pf-logo": theme.logo,
    "--pf-heading": `'${theme.headingFont}', sans-serif`,
    "--pf-body": `'${theme.bodyFont}', sans-serif`,
    "--pf-container": theme.containerWidth,
    "--pf-spacing": theme.sectionSpacing,
    "--pf-radius": theme.radius,
    "--pf-button-radius": theme.buttonRadius,
  } as CSSProperties;
}

const loaded = new Set<string>();

/** Carrega só as fontes escolhidas (uma vez por fonte). */
export function loadPortfolioFonts(fonts: string[]): void {
  if (typeof document === "undefined") return;
  const wanted = [...new Set(fonts)].filter(
    (font) =>
      (PORTFOLIO_FONTS as readonly string[]).includes(font) &&
      !loaded.has(font),
  );
  if (wanted.length === 0) return;
  wanted.forEach((font) => loaded.add(font));
  const families = wanted
    .map(
      (font) =>
        `family=${font.replace(/ /g, "+")}:wght@400;600;700;800`,
    )
    .join("&");
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  link.dataset.portfolioFonts = wanted.join(",");
  document.head.appendChild(link);
}
