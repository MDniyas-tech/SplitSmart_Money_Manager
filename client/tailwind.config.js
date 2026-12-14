/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#101B2D',
          sidebar: '#142236',
          card: '#192A3E',
          elevated: '#1F334B',
        },
        brand: {
          green: '#21C58E',
          blue: '#65A9FF',
          violet: '#A78BFA',
          red: '#F87171',
          amber: '#FBBF24',
        },
        text: {
          primary: '#F5F7FA',
          secondary: '#A9B7C7',
          muted: '#73859B',
        },
        border: {
          subtle: '#293B50',
          strong: '#354C67',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 8px 30px rgba(4, 10, 20, 0.28)',
        glowGreen: '0 0 24px rgba(33, 197, 142, 0.16)',
        glowViolet: '0 0 24px rgba(167, 139, 250, 0.16)',
      },
    },
  },
  plugins: [],
};
