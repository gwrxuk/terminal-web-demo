export const theme = {
  color: {
    bg: '#0b0e13',
    surface: '#12161e',
    surfaceRaised: '#181d27',
    border: '#242b38',
    borderStrong: '#323b4d',
    text: '#e6ebf5',
    textMuted: '#8d99ae',
    textFaint: '#5d6779',
    accent: '#f7931a',
    accentSoft: 'rgba(247, 147, 26, 0.14)',
    /** Outbound liquidity — what you can send. */
    local: '#7b61ff',
    /** Inbound liquidity — what you can receive. */
    remote: '#2bb6a3',
    success: '#3ddc97',
    warning: '#f5c518',
    danger: '#ff5c5c',
  },
  radius: { sm: '4px', md: '8px', lg: '12px' },
  space: (n: number) => `${n * 4}px`,
  font: {
    sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    mono: "'SFMono-Regular', ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace",
  },
} as const;

export type AppTheme = typeof theme;

/**
 * Makes the palette above the type of `props.theme` in every styled component,
 * so a typo in a token name is a compile error rather than `undefined` in CSS.
 */
declare module '@emotion/react' {
  export interface Theme extends AppTheme {}
}
