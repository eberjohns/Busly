import { colors, radii, shadows } from './src/theme/tokens';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: colors.bg,
        surface: colors.surface,
        tile: colors.tile,
        primary: colors.primary,
        'primary-contrast': colors.primaryContrast,
        'accent-blue': colors.accentBlue,
        'accent-purple': colors.accentPurple,
        'select-bg': colors.selectBg,
        cell: colors.cell,
        'soft-button': colors.softButton,
        success: colors.success,
        'success-text': colors.successText,
        'success-bg': colors.successBg,
        danger: colors.danger,
        'danger-bg': colors.dangerBg,
        text: colors.text,
        muted: colors.muted,
        'admin-navy': colors.adminNavy,
      },
      borderRadius: {
        card: radii.card,
        control: radii.control,
        pill: radii.pill,
      },
      boxShadow: {
        card: shadows.card,
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
