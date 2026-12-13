/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        trust: {
          50: '#f0f4f8',
          100: '#d9e4ef',
          200: '#b6cbe0',
          300: '#85a9cc',
          400: '#4f82b3',
          500: '#2f659b',
          600: '#204f80',
          700: '#1a3f68',
          800: '#163656',
          900: '#142e49',
          950: '#0e1e32',
        },
        medical: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
          950: '#042f2e',
        }
      }
    },
  },
  plugins: [],
}