/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          orange: '#EA580C',
          orangeDark: '#C2410C',
          charcoal: '#1F2937',
          slate: '#374151',
          surface: '#F9FAFB',
        },
      },
    },
  },
  plugins: [],
};
