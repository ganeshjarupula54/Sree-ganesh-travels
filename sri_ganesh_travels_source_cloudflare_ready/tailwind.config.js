/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.html',
    './src/js/**/*.js'
  ],
  safelist: [
    'hidden',
    'block',
    'flex',
    'inline-flex',
    'grid',
    'is-visible',
    'is-active',
    'is-selected',
    'is-outstation-active',
    'rental-pane-enter',
    'field-error',
    'grid-swap-in',
    'shadow-sm',
    'bg-navy-900',
    'text-white',
    'bg-ivory',
    'bg-white',
    'text-navy-900',
    'text-gold-600',
    'text-gold-500',
    'text-red-600',
    'text-muted',
    'text-ink',
    'border-slate-200',
    'border-navy-900',
    'hover:border-navy-900',
    'lg:sticky',
    'lg:top-24',
    'sm:col-span-2',
    'font-extrabold',
    'font-bold',
    'font-semibold',
    'rotate-180'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        editorial: ['Playfair Display', 'Georgia', 'Times New Roman', 'serif']
      },
      colors: {
        navy: {
          900: '#0B1424',
          800: '#111C2E',
          700: '#1B2A44'
        },
        gold: {
          500: '#D4A23C',
          600: '#B88728',
          100: '#FBF4E4'
        },
        ivory: '#FAF8F3',
        ink: '#111827',
        muted: '#64748B',
        whatsapp: '#25D366'
      }
    }
  },
  plugins: []
};
