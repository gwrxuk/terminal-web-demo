'use client';

import { Global, css, useTheme } from '@emotion/react';

export function GlobalStyles() {
  const theme = useTheme();
  return (
    <Global
      styles={css`
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }

        html,
        body {
          margin: 0;
          padding: 0;
          background: ${theme.color.bg};
          color: ${theme.color.text};
          font-family: ${theme.font.sans};
          font-size: 14px;
          line-height: 1.5;
          -webkit-font-smoothing: antialiased;
        }

        a {
          color: inherit;
          text-decoration: none;
        }

        /* Keyboard focus stays visible everywhere; this is an app operators
           drive with the keyboard while watching a node. */
        :focus-visible {
          outline: 2px solid ${theme.color.accent};
          outline-offset: 2px;
          border-radius: 3px;
        }

        ::-webkit-scrollbar {
          width: 10px;
          height: 10px;
        }
        ::-webkit-scrollbar-thumb {
          background: ${theme.color.border};
          border-radius: 999px;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}
    />
  );
}
