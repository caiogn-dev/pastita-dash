/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  // `overline` é a NOSSA classe de rótulo de seção (src/index.css). O Tailwind
  // tem um utilitário com o mesmo nome (text-decoration: overline), e os dois
  // se somavam: todo rótulo do painel saía com um traço em cima.
  blocklist: ['overline'],
  theme: {
    extend: {
      // A cor padrão de borda do Tailwind é um cinza claro (#e5e7eb). Toda
      // classe `border` sem cor caía nele — 91 elementos com borda clara no
      // tema escuro, medidos em 21/09. A padrão passa a ser a nossa.
      borderColor: {
        DEFAULT: 'var(--border)',
      },
      fontSize: {
        // Papel, não pixel. Ver a escala em src/styles/tokens.css.
        overline: ['var(--text-overline)', { letterSpacing: 'var(--tracking-overline)' }],
        badge: ['var(--text-badge)', { lineHeight: '1' }],
        caption: ['var(--text-caption)', { lineHeight: '1.4' }],
        body: ['var(--text-body)', { lineHeight: '1.5' }],
        lead: ['var(--text-lead)', { lineHeight: '1.5' }],
        // 30 (padrão do Tailwind) não está na escala de fonte: 28 está.
        '3xl': ['1.75rem', { lineHeight: '2.25rem' }],
      },
      colors: {
        // Cromo do app (navbar + coluna lateral). Segue o tema: marfim no
        // claro, carvão no escuro. Antes a navbar era carvão nos dois, o que
        // deixava faixa preta colada em coluna branca no tema claro.
        chrome: {
          DEFAULT: 'var(--chrome-bg)',
          to: 'var(--chrome-bg-to)',
          fg: 'var(--chrome-fg)',
          muted: 'var(--chrome-fg-muted)',
          border: 'var(--chrome-border)',
          hover: 'var(--chrome-hover)',
        },
        // ============================================
        // BRAND COLORS - Dinâmico via CSS Variables (muda por loja)
        // ============================================
        primary: {
          50:  'var(--primary-50)',
          100: 'var(--primary-100)',
          200: 'var(--primary-200)',
          300: 'var(--primary-300)',
          400: 'var(--primary-400)',
          500: 'var(--primary-500)',
          600: 'var(--primary-600)',
          700: 'var(--primary-700)',
          800: 'var(--primary-800)',
          900: 'var(--primary-900)',
          950: 'var(--primary-950)',
        },
        // ============================================
        // SEMANTIC COLOR TOKENS (used via CSS variables)
        // ============================================
        fg: {
          primary: 'var(--fg-primary)',
          secondary: 'var(--fg-secondary)',
          muted: 'var(--fg-muted)',
        },
        bg: {
          primary: 'var(--bg-primary)',
          secondary: 'var(--bg-secondary)',
          card: 'var(--bg-card)',
          hover: 'var(--bg-hover)',
          active: 'var(--bg-active)',
        },
        'on-brand': 'var(--on-brand)',
        'brand-ink': 'var(--brand-ink)',
        'border-input': 'var(--border-input)',
        brand: {
          DEFAULT: 'var(--brand)',
          hover: 'var(--brand-hover)',
          strong: 'var(--brand-strong)',
          soft: 'var(--brand-soft)',
          400: 'var(--brand-primary-light)',
          500: 'var(--brand-primary)',
          600: 'var(--brand-primary-dark)',
        },
        // Token aliases (redesign painel) - novas chaves, não sobrescrevem existentes
        canvas: 'var(--canvas)',
        'fg-token': 'var(--fg)',
        'fg-muted-token': 'var(--fg-muted)',
        'border-token': 'var(--border)',
        // Borda que precisa se notar mais que a padrão (hover de card
        // selecionável, por exemplo) — `--border-strong` já existia em
        // tokens.css sem nenhuma classe usando; sem isso, todo hover de
        // borda "mais forte" virava `zinc-300` cru.
        'border-strong-token': 'var(--border-strong)',
        'primary-token': 'var(--brand)',
        'bg-token': 'var(--surface-2)',
        'surface-token': 'var(--surface)',
        'surface-muted-token': 'var(--surface-2)',
        'success-token': 'var(--success)',
        'danger-token': 'var(--danger)',
        'warning-token': 'var(--warning)',
        'info-token': 'var(--info)',
        // Chip/badge de status (fundo claro, texto na cor forte por cima).
        // `--success-soft`/`--danger-soft`/`--warning-soft`/`--info-soft` já
        // existiam em tokens.css desde sempre, mas NENHUMA classe do
        // Tailwind os usava — todo card "R$ 12,90 pago" ou "3 pendentes"
        // continuava escrito em zinc/red/green/blue crus (que não viram de
        // tom no escuro), porque não havia `bg-success-soft` para trocar.
        'success-soft': 'var(--success-soft)',
        'danger-soft': 'var(--danger-soft)',
        'warning-soft': 'var(--warning-soft)',
        'info-soft': 'var(--info-soft)',
        border: {
          primary: 'var(--border-default)',
          subtle: 'var(--border-subtle)',
          focus: 'var(--brand-primary)',
        },
        danger: {
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
        },
        background: {
          DEFAULT: '#ffffff',
          light: '#ffffff',
          dark: '#000000', // PRETO PURO, não slate
        },
        surface: {
          DEFAULT: 'var(--surface)',
          2: 'var(--surface-2)',
          light: '#f8fafc',
          dark: '#0a0a0a', // Preto suave, não slate
        },
        foreground: {
          DEFAULT: '#111827',
          light: '#111827',
          dark: '#fafafa', // Branco suave, não slate
        },
        // ============================================
        // DARK MODE COLORS - Preto Puro
        // ============================================
        dark: {
          bg: {
            primary: '#0D0907',
            secondary: '#141009',
            tertiary: '#1C1510',
            elevated: '#251C14',
            hover: '#2E2219',
          },
          border: {
            DEFAULT: '#2C2218',
            light: '#3D2E20',
            focus: '#F59342',
          },
          text: {
            primary: '#FAF9F7',
            secondary: '#A8998F',
            tertiary: '#7A6D64',
            muted: '#6E6058',
          },
        },
        // ============================================
        // AGRIÃO BRAND - Verde Agrião (Secondary)
        // ============================================
        agriao: {
          DEFAULT: '#4A5D23',
          50: '#F4F7EF',
          100: '#E8EFDE',
          200: '#D1DFBD',
          300: '#B5C896',
          400: '#8FB06B',
          500: '#6B8E23', // Olive Drab
          600: '#4A5D23', // Verde Agrião escuro
          700: '#3D4D1D',
          800: '#2F3B16',
          900: '#1F2710',
          950: '#141A0A',
        },
        // ============================================
        // NEUTRAL COLORS
        // ============================================
        cream: {
          DEFAULT: '#FDFBF7',
          50: '#FFFFFF',
          100: '#FDFBF7',
          200: '#F5EFE6',
          300: '#EDE3D5',
          400: '#E5D7C4',
        },
        gold: {
          DEFAULT: '#D4AF37',
          50: '#FCF9EE',
          100: '#F8F0D4',
          200: '#F1E1A9',
          300: '#EAD27E',
          400: '#E3C353',
          500: '#D4AF37',
          600: '#B8942A',
          700: '#8C7120',
          800: '#604E16',
          900: '#342B0C',
        },
        // ============================================
        // STATUS COLORS
        // ============================================
        success: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        warning: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          200: '#FDE68A',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
          800: '#92400E',
          900: '#78350F',
        },
        error: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          200: '#FECACA',
          300: '#FCA5A5',
          400: '#F87171',
          500: '#EF4444',
          600: '#DC2626',
          700: '#B91C1C',
          800: '#991B1B',
          900: '#7F1D1D',
        },
        info: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
        },
      },
      // ============================================
      // TYPOGRAPHY
      // ============================================
      fontFamily: {
        // 15/12 "Comanda": Sofia Sans Condensed é a letra da comanda (número, título), Instrument
        // Sans é a interface. Cinzel fica só no logotipo (`font-brand`).
        display: ['Sofia Sans Condensed', 'Instrument Sans', 'system-ui', 'sans-serif'],
        brand: ['Cinzel', 'Georgia', 'serif'],
        sans: ['Instrument Sans', 'system-ui', 'sans-serif'],
      },
      // ============================================
      // SHADOWS
      // ============================================
      // ATENÇÃO: este é o ÚNICO bloco boxShadow. Havia dois no arquivo, e o
      // segundo apagava o primeiro em silêncio — chave repetida em objeto JS
      // é a última que vale, sem aviso de ninguém.
      boxShadow: {
        // Elevação por PAPEL, não por aparência. Ver tokens.css.
        'repouso': 'var(--elev-repouso)',
        'hover': 'var(--elev-hover)',
        'flutuante': 'var(--elev-flutuante)',
        // A escala da biblioteca aponta para os MESMOS três degraus. As 103
        // sombras já escritas no painel (`shadow-sm`, `shadow-lg`…) usavam a
        // receita do Tailwind — cinza-azulado a 5%, que no fundo escuro não
        // aparece. Agora enxergam o tema sem editar call site nenhum.
        'sm': 'var(--elev-repouso)',
        'md': 'var(--elev-hover)',
        'lg': 'var(--elev-hover)',
        'xl': 'var(--elev-flutuante)',
        '2xl': 'var(--elev-flutuante)',
        'soft': '0 10px 30px rgba(0, 0, 0, 0.25)',
        'soft-lg': '0 20px 40px rgba(0, 0, 0, 0.30)',
        'card': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        'card-hover': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.15)',
        'inner-primary': 'inset 0 -3px 0 0 var(--brand)',
        'inner-secondary': 'inset 0 -3px 0 0 #22C55E',
        'glow-primary': '0 0 20px rgba(222, 190, 121, 0.30)',
        'glow-secondary': '0 0 20px rgba(34, 197, 94, 0.4)',
      },
      // ============================================
      // ANIMATIONS
      // ============================================
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'fade-up': 'fadeUp 0.4s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'slide-in-left': 'slideInLeft 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'pulse-soft': 'pulseSoft 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2s infinite',
        'bounce-soft': 'bounceSoft 0.5s ease-out',
        'wiggle': 'wiggle 0.5s ease-in-out',
        // Campo que recusou o que foi digitado (meta do grupo, 17/12).
        'tremer': 'tremer 0.32s ease-in-out',
        'spin-slow': 'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        bounceSoft: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-3deg)' },
          '50%': { transform: 'rotate(3deg)' },
        },
        tremer: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-4px)' },
          '40%, 80%': { transform: 'translateX(4px)' },
        },
      },
      // ============================================
      // BORDER RADIUS
      // ============================================
      // Os nomes do Tailwind apontam para a ESCALA (tokens.css), não para
      // pixels soltos. É o que faz os 2.128 `rounded-*` já escritos herdarem
      // o sistema sem edição em massa — e o que impede o próximo `rounded-2xl`
      // avulso de reabrir o descompasso.
      borderRadius: {
        'none': '0',
        'sm': 'var(--radius-xs)',
        DEFAULT: 'var(--radius)',
        'md': 'var(--radius-sm)',
        'lg': 'var(--radius-lg)',
        'xl': 'var(--radius-xl)',
        // Não há degrau de 20: o que pedia 2xl/3xl é destaque/gaveta (22/12).
        '2xl': 'var(--radius-xl)',
        '3xl': 'var(--radius-xl)',
        'pill': 'var(--radius-pill)',
        'full': 'var(--radius-pill)',
      },
      // ============================================
      // BACKDROP BLUR
      // ============================================
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
}

/**
 * Cor de tema com opacidade (`bg-brand/15`, `border-danger-token/30`) NÃO
 * gerava CSS nenhum: no Tailwind 3 uma cor `var(--x)` não aceita o
 * modificador `/NN`, e a classe some calada do build. Medido em 19/09/2026:
 * ~60 usos em 30 arquivos — bordas de alerta, fundos suaves e anéis de foco
 * que foram desenhados e nunca apareceram.
 *
 * `color-mix` com `<alpha-value>` faz a opacidade funcionar sem trocar a
 * forma como as cores são declaradas. Sem modificador, o Tailwind usa 1 e a
 * mistura devolve a própria cor.
 */
const comOpacidade = (valor) =>
  typeof valor === 'string' && valor.startsWith('var(')
    ? `color-mix(in srgb, ${valor} calc(<alpha-value> * 100%), transparent)`
    : valor;

const aplicarOpacidade = (cores) => {
  for (const [nome, valor] of Object.entries(cores)) {
    cores[nome] = valor && typeof valor === 'object' ? aplicarOpacidade(valor) : comOpacidade(valor);
  }
  return cores;
};

aplicarOpacidade(config.theme.extend.colors);

export default config
