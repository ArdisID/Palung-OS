import defaultTheme from 'tailwindcss/defaultTheme'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        canvas: '#FFFFFF',
        mist: '#F6F7F9',
        ink: {
          DEFAULT: '#0B1120',
          soft: '#0F172A',
          muted: '#475569',
        },
        lime: {
          DEFAULT: '#DDF756',
          hover: '#D2EE3E',
          border: '#C6E33D',
          soft: '#ECFCCB',
        },
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          600: '#0F766E',
          700: '#0F766E',
          800: '#0D5E58',
        },
        /* Dark sidebar / AI-finance dark surface tokens */
        nav: {
          bg: '#0B1120',
          surface: '#0F1A2E',
          border: 'rgba(255,255,255,0.07)',
          hover: 'rgba(255,255,255,0.06)',
          active: '#0F766E',
          text: '#94A3B8',
          'text-active': '#FFFFFF',
          'text-muted': '#475569',
        },
        status: {
          critical: '#B91C1C',
          'critical-accent': '#EF4444',
          'critical-bg': '#FEF2F2',
          'critical-border': '#FECACA',
          warning: '#B45309',
          'warning-accent': '#F59E0B',
          'warning-bg': '#FFFBEB',
          'warning-border': '#FDE68A',
          safe: '#047857',
          'safe-accent': '#10B981',
          'safe-bg': '#ECFDF5',
          'safe-border': '#A7F3D0',
          surplus: '#1D4ED8',
          'surplus-accent': '#3B82F6',
          'surplus-bg': '#EFF6FF',
          'surplus-border': '#BFDBFE',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', ...defaultTheme.fontFamily.sans],
        editorial: ['"Syne"', '"Bricolage Grotesque"', ...defaultTheme.fontFamily.sans],
        heading: ['"Plus Jakarta Sans"', ...defaultTheme.fontFamily.sans],
        sans: ['"Plus Jakarta Sans"', ...defaultTheme.fontFamily.sans],
        serif: ['"Instrument Serif"', ...defaultTheme.fontFamily.serif],
        mono: ['"JetBrains Mono"', ...defaultTheme.fontFamily.mono],
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
        xl: '12px',
      },
      boxShadow: {
        sm: '0 1px 3px rgba(15, 23, 42, 0.03)',
        md: '0 4px 12px rgba(15, 23, 42, 0.08)',
        'glass': '0 1px 1px rgba(255,255,255,0.03), 0 4px 24px rgba(0,0,0,0.25)',
        'card': '0 1px 3px rgba(15,23,42,0.04), 0 1px 2px rgba(15,23,42,0.03)',
        'card-hover': '0 4px 16px rgba(15,23,42,0.08)',
        'float-lg': '0 24px 60px rgba(11, 17, 32, 0.14)',
        'float-dark': '0 24px 60px rgba(11, 17, 32, 0.32)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'popover-in': {
          from: { opacity: '0', transform: 'translateY(-4px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'popover-out': {
          from: { opacity: '1', transform: 'translateY(0) scale(1)' },
          to: { opacity: '0', transform: 'translateY(-4px) scale(0.97)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'popover-in': 'popover-in 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        'popover-out': 'popover-out 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
