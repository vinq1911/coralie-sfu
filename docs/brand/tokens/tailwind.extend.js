// Coralie SFU Design Tokens - Tailwind CSS Extension
// Purpose: Tailwind theme.extend configuration mapping design tokens
// Scope: Colors, typography, spacing, borderRadius, boxShadow
// If you are an AI agent: Copy this into your tailwind.config.js theme.extend section.
//   All values come from tokens.json - do not modify without updating tokens.json first.

module.exports = {
  theme: {
    extend: {
      colors: {
        coral: {
          50: '#FFF5F3',
          100: '#FFE5DF',
          200: '#FFD4CA',
          300: '#FFB199',
          400: '#FF8F73',
          500: '#FF7A5C',
          600: '#E8654A',
          700: '#CC4F38',
          800: '#B03926',
          900: '#942314',
        },
        teal: {
          50: '#E6F7F8',
          100: '#CCEFF0',
          200: '#99DFE1',
          300: '#66CFD2',
          400: '#33BFC3',
          500: '#22C1C3',
          600: '#1A9A9C',
          700: '#0E8C8F',
          800: '#0A6D6F',
          900: '#064E50',
        },
        yellow: {
          500: '#FFC83D',
          600: '#FFB300',
          700: '#FFA000',
        },
        green: {
          500: '#4CAF50',
          600: '#43A047',
          700: '#388E3C',
        },
        blue: {
          500: '#4DA3FF',
          600: '#2196F3',
          700: '#1976D2',
        },
        neutral: {
          50: '#FAFAFA',
          100: '#F5F5F5',
          200: '#EDEDED',
          300: '#E0E0E0',
          400: '#BDBDBD',
          500: '#9E9E9E',
          600: '#757575',
          700: '#616161',
          800: '#3A3A3A',
          900: '#2C2C2C',
        },
        semantic: {
          success: '#4CAF50',
          warning: '#FFC83D',
          error: '#E8654A',
          info: '#4DA3FF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Nunito', 'Poppins', 'sans-serif'],
        playful: ['Baloo 2', 'Nunito', 'sans-serif'],
      },
      borderRadius: {
        'coralie-sm': '0.125rem',
        'coralie-base': '0.25rem',
        'coralie-md': '0.375rem',
        'coralie-lg': '0.5rem',
        'coralie-xl': '0.75rem',
        'coralie-2xl': '1rem',
        'coralie-3xl': '1.5rem',
      },
      boxShadow: {
        'coralie-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'coralie-base': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        'coralie-md': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        'coralie-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        'coralie-xl': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        'coralie-coral': '0 4px 14px 0 rgba(255, 122, 92, 0.3)',
        'coralie-teal': '0 4px 14px 0 rgba(34, 193, 195, 0.3)',
      },
    },
  },
};

// Usage examples:
// bg-coral-500, text-teal-600, border-coral-200
// bg-semantic-success, text-semantic-warning
// rounded-coralie-lg, shadow-coralie-coral
// font-display, font-playful
