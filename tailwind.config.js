/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './labs.html',
    './js/**/*.js'
  ],
  theme: {
    extend: {
      screens: {
        xs: '420px'
      },
      fontFamily: {
        sans: [
          'Inter',
          'Sarabun',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"Noto Sans Thai"',
          '"Leelawadee UI"',
          'sans-serif'
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace'
        ]
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        muted: 'var(--bg-muted)',
        line: {
          DEFAULT: 'var(--border-subtle)',
          strong: 'var(--border-strong)'
        },
        ink: {
          DEFAULT: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)'
        },
        accent: {
          DEFAULT: 'var(--accent-primary)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
          border: 'var(--accent-border)',
          ink: 'var(--accent-ink)'
        }
      },
      boxShadow: {
        'efb-sm': 'var(--shadow-sm)',
        'efb-md': 'var(--shadow-md)',
        'efb-lg': 'var(--shadow-lg)',
        'accent-glow': '0 0 0 3px var(--accent-ring)'
      }
    }
  },
  plugins: []
};
