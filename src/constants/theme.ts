/**
 * FixMo Design System Theme Tokens (V2 — Civic Precision)
 *
 * Additive-only evolution preserving 100% backward compatibility with
 * protected Auth & Admin consumers while introducing V2 contrast,
 * surface, geometry, elevation, and floating-tab layout tokens.
 */

export const Colors = {
  // Surfaces & Backgrounds
  background: '#F4F7FB', // Civic Precision cool off-white canvas
  surface: '#FFFFFF', // Pure white card & sheet surface
  surfaceSecondary: '#F1F3F5', // Soft gray utility surface
  surfaceMuted: '#EEF2F6', // Muted map/skeleton/subtle track surface (V2)
  surfaceHover: '#F8FAFC', // Subtle hover/press tint
  heroDark: '#0B1528', // Deep navy hero & dark auth backdrop
  scrim: 'rgba(11, 21, 40, 0.48)', // Standard sheet/dialog backdrop (V2)
  scrimHeavy: 'rgba(2, 6, 23, 0.88)', // Full-screen photo lightbox backdrop (V2)

  // Text Hierarchy (WCAG AA+ refined)
  textPrimary: '#101828', // High-contrast charcoal ink
  textSecondary: '#475467', // Crisp slate gray for descriptions & labels
  textTertiary: '#667085', // Accessible placeholder & caption gray
  textInverse: '#FFFFFF', // Inverted text on dark/accent surfaces

  // Borders & Dividers
  border: '#E4E7EC', // Crisp, refined hairline borders
  borderStrong: '#D0D5DD', // Focused or active border lines
  divider: '#F2F4F7', // In-card & inset list separators

  // Primary Accent (Modern Civic Cobalt)
  accent: '#2563EB',
  accentHover: '#1D4ED8',
  accentPressed: '#1E40AF',
  accentLight: '#EFF4FE',
  accentBorder: '#C6DCFD',
  sky: '#0284C7',
  skyLight: '#F0F9FF',

  // Status & Feedback Colors
  success: '#12B76A', // Verified / Available / Completed
  successDark: '#027A48',
  successLight: '#ECFDF3',
  successBorder: '#A6F4C5',

  warning: '#F79009', // In-progress / Pending / Caution
  warningDark: '#B54708',
  warningLight: '#FFFAEB',
  warningBorder: '#FEDF89',

  error: '#F04438', // Error / Cancelled / Failed
  errorDark: '#B42318',
  errorLight: '#FEF3F2',
  errorBorder: '#FECDCA',

  // Interactive Disabled State
  disabled: '#F2F4F7',
  disabledText: '#98A2B3',
  disabledBorder: '#EAECF0',
};

export const Spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
};

export const BorderRadius = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  xxl: 24,
  sheet: 24, // Standard bottom sheet top corner radius (V2)
  tabPill: 28, // Floating tab bar pill radius (V2)
  full: 9999,
};

export const Typography = {
  sizes: {
    xxs: 11,
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    display: 28,
  },
  lineHeights: {
    xxs: 14,
    xs: 16,
    sm: 20,
    md: 22,
    lg: 24,
    xl: 26,
    xxl: 30,
    display: 34,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

export const Shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  subtle: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  card: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  floating: {
    shadowColor: '#0B1528',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  sheet: {
    shadowColor: '#0B1528',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
};

export const Layout = {
  touchTargetMin: 48,
  buttonHeightSm: 36,
  buttonHeightMd: 44,
  buttonHeightLg: 50,
  inputHeight: 48,
  screenPadding: 16,
  floatingTabBarHeight: 62,
  floatingTabFabOverhang: 24,
};
