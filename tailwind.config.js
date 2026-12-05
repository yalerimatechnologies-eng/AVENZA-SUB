/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        avenza: {
          navy: {
            950: '#030712',
            900: '#060D1D',
            850: '#0A1428',
            800: '#0F1E3D',
            700: '#172B53',
          },
          blue: {
            DEFAULT: '#0066FF',
            glow: '#1A75FF',
            dark: '#0047B3',
            deep: '#003380',
          },
          cyan: {
            DEFAULT: '#00F0FF',
            glow: '#33F3FF',
            dim: '#00B8C4',
          },
          silver: {
            light: '#F1F5F9',
            DEFAULT: '#E2E8F0',
            dim: '#94A3B8',
            dark: '#64748B',
            metallic: '#CBD5E1',
          }
        }
      },
      boxShadow: {
        'glow-cyan': '0 0 25px -5px rgba(0, 240, 255, 0.45)',
        'glow-blue': '0 0 30px -5px rgba(0, 102, 255, 0.5)',
        '3d-card': '0 10px 30px -10px rgba(0, 0, 0, 0.6), inset 0 1px 0 0 rgba(255, 255, 255, 0.1)',
        '3d-btn': '0 4px 14px 0 rgba(0, 102, 255, 0.39), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
      }
    },
  },
  plugins: [],
}
