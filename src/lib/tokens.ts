// Tokens do sistema de design Corrente (tokens.json, versão 1).
//
// Este arquivo é a ÚNICA fonte de cor do site: nenhum componente, página ou
// folha de estilo escreve um hex. As cores saem daqui como custom properties
// com os mesmos nomes que o CSS do Corrente (src/styles/corrente.css) lê
// (`--bg`, `--ink`, `--accent`...). A outra fonte permitida é o acento por
// projeto no frontmatter dos MDX, restrito ao esquemático e ao marcador da
// ficha daquele projeto.

export const MODES = ['dark', 'light'] as const;
export type Mode = (typeof MODES)[number];

export interface Palette {
  /** Fundo da página. Branco puro no claro, preto quase puro no escuro. */
  bg: string;
  /** Cartões, campos e painéis sobre bg. */
  surface: string;
  /** Desabilitados, trilhos e blocos de código sobre surface. */
  'surface-raised': string;
  /** Fio decorativo: contorno de cartões e divisores. Não carrega significado. */
  line: string;
  /** Borda de controles; mantém 3:1 sobre bg e surface. */
  'line-strong': string;
  /** Texto principal sobre bg, surface e surface-raised. */
  ink: string;
  /** Texto de apoio sobre bg, surface e surface-raised. */
  'ink-muted': string;
  /** A cor da identidade: azul no claro, vermelho no escuro. Ação primária,
   *  links e linhas d'água. */
  accent: string;
  /** O preenchimento que escorre sobre accent no hover. */
  'accent-strong': string;
  /** Fundo tingido de Tags e do hover do botão fantasma. */
  'accent-soft': string;
  /** Texto sobre accent e accent-strong. Nunca branco literal. */
  'on-accent': string;
  /** Segunda água: só decoração, nunca texto nem controle. */
  flow: string;
  /** Estados, sempre com palavra junto. */
  success: string;
  warning: string;
  danger: string;
  /** Anel de foco de 2px em peças sem corte. */
  focus: string;
  /** Sombra de quem flutua (menus, diálogos). Cartões não têm sombra. */
  'shadow-lift': string;
}

export const PALETTE: Record<Mode, Palette> = {
  light: {
    bg: '#ffffff',
    surface: '#f3f6fb',
    'surface-raised': '#e6edf7',
    line: '#d5deeb',
    'line-strong': '#6b7f9c',
    ink: '#0b1220',
    'ink-muted': '#4a5a73',
    accent: '#1257e6',
    'accent-strong': '#0b3fb0',
    'accent-soft': '#e3ecff',
    'on-accent': '#ffffff',
    flow: '#5cc8ff',
    success: '#006f7a',
    warning: '#8a5a00',
    danger: '#c2310a',
    focus: '#0b1220',
    'shadow-lift': '0 8px 24px rgba(11, 18, 32, 0.12)',
  },
  dark: {
    bg: '#0a0a0b',
    surface: '#151517',
    'surface-raised': '#1f1f23',
    line: '#2c2c31',
    'line-strong': '#7a7a85',
    ink: '#f5f5f6',
    'ink-muted': '#a3a3ad',
    accent: '#ff4057',
    'accent-strong': '#ff6b7d',
    'accent-soft': '#2a0f14',
    'on-accent': '#0a0a0b',
    flow: '#ff8c5a',
    success: '#3dd6c4',
    warning: '#f2d95c',
    danger: '#ff9d5c',
    focus: '#ffffff',
    'shadow-lift': '0 8px 24px rgba(0, 0, 0, 0.6)',
  },
};

/** Tokens que não mudam com o tema: tipografia, espaço, raio, corte, tempo e curva. */
export const STATIC_TOKENS = {
  'font-display': 'Archivo, "Arial Black", system-ui, sans-serif',
  'font-sans': '"Instrument Sans", system-ui, sans-serif',
  'font-mono': '"JetBrains Mono", ui-monospace, Menlo, monospace',
  'space-1': '4px',
  'space-2': '8px',
  'space-3': '12px',
  'space-4': '16px',
  'space-6': '24px',
  'space-8': '32px',
  'space-12': '48px',
  'space-16': '64px',
  'radius-sharp': '0px',
  'radius-soft': '3px',
  'radius-round': '999px',
  // O corte: sempre 1 de avanço para 4 de altura, inclinado como "/".
  'cut-sm': '6px',
  'cut-md': '11px',
  'cut-lg': '18px',
  'dur-fast': '140ms',
  'dur-base': '280ms',
  'dur-flow': '640ms',
  'dur-tide': '2400ms',
  'dur-ambient': '8000ms',
  'ease-flow': 'cubic-bezier(0.22, 1, 0.36, 1)',
  'ease-swell': 'cubic-bezier(0.65, 0, 0.35, 1)',
} as const;

/** Emite a paleta de um tema como bloco de custom properties CSS. */
export function paletteToCss(mode: Mode): string {
  return Object.entries(PALETTE[mode])
    .map(([key, value]) => `--${key}: ${value};`)
    .join(' ');
}

/** Emite os tokens independentes de tema como custom properties CSS. */
export function staticTokensToCss(): string {
  return Object.entries(STATIC_TOKENS)
    .map(([key, value]) => `--${key}: ${value};`)
    .join(' ');
}

/**
 * O CSS de tema inteiro, na ordem em que precisa entrar no <head>.
 *
 * O Corrente marca o tema com `data-theme` no <html>. Um script inline no
 * <head> grava o atributo a partir da preferência do sistema antes da
 * primeira pintura; sem JavaScript o atributo não existe e a media query
 * decide. O padrão sem preferência continua sendo o escuro, como antes.
 */
export function themeCss(): string {
  return [
    `:root { ${staticTokensToCss()} ${paletteToCss('dark')} color-scheme: dark; }`,
    `@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { ${paletteToCss('light')} color-scheme: light; } }`,
    `:root[data-theme="dark"] { ${paletteToCss('dark')} color-scheme: dark; }`,
    `:root[data-theme="light"] { ${paletteToCss('light')} color-scheme: light; }`,
  ].join('\n');
}
