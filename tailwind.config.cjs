/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './*.js',
    './*.html',
    './docs/**/*.html',
    './assets/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        medical: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          dark: '#0f172a'
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif']
      }
    }
  },
  plugins: [],
  safelist: [
    'hidden', 'block', 'flex', 'inline-flex', 'grid',
    'items-center', 'justify-center', 'justify-between',
    'text-white', 'text-black'
  ]
};
