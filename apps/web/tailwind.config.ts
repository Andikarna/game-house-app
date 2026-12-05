import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      screens: {
        xs: '380px',
      },
      gridTemplateColumns: {
        '15': 'repeat(15, minmax(0, 1fr))',
      },
      gridTemplateRows: {
        '15': 'repeat(15, minmax(0, 1fr))',
      },
      colors: {
        background: '#0B0E17',
        surface: '#121727',
        'surface-elevated': '#1A2138',
        'surface-card': '#1E2640',
        gh: {
          primary: '#287BFA',
          secondary: '#A855F7',
          accent: '#FF8A26',
          success: '#20B981',
          pink: '#FF6B9A',
          bg: '#EAF3FF',
          surface: '#FFFFFF',
          text: '#26324A',
          muted: '#566582',
          border: '#D5E3FA',
        },
        primary: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
          DEFAULT: '#6366F1',
        },
        accent: {
          purple: '#8B5CF6',
          blue: '#06B6D4',
          orange: '#F97316',
          gold: '#F59E0B',
          pink: '#EC4899',
        },
        game: {
          pole: '#A16207',
          oil: '#1E293B',
          merah: '#DC2626',
          putih: '#FFFFFF',
        }
      },
      fontFamily: {
        display: ['var(--font-display)', 'Nunito', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-primary': '0 0 25px -5px rgba(99, 102, 241, 0.4)',
        'glow-accent': '0 0 25px -5px rgba(139, 92, 246, 0.5)',
        'glow-orange': '0 0 25px -5px rgba(249, 115, 22, 0.5)',
        'glow-cyan': '0 0 25px -5px rgba(6, 182, 212, 0.5)',
        'playful-sm': '0 4px 14px -2px rgba(38, 50, 74, 0.08)',
        'playful-md': '0 10px 28px -6px rgba(38, 50, 74, 0.12), 0 2px 6px -1px rgba(40, 123, 250, 0.08)',
        'playful-lg': '0 20px 44px -10px rgba(38, 50, 74, 0.16), 0 6px 14px -2px rgba(40, 123, 250, 0.10)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-subtle': 'bounceSubtle 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
      },
      keyframes: {
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(-3%)' },
          '50%': { transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        }
      }
    },
  },
  plugins: [],
};

export default config;
