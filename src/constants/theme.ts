/**
 * FixMo Design System Theme Tokens (V3 — Expressive Atmospheric Bento Utility)
 *
 * Additive-only evolution preserving 100% backward compatibility with
 * protected Auth & Admin consumers and V2 Civic Precision tokens while
 * introducing V3 atmospheric header layers, soft glow orbs, bento surfaces,
 * and trade category accent tokens.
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

  // V3 Atmospheric Header Layers (Navy / Indigo Depth)
  heroNavy: '#0B1528', // Primary deep atmospheric header base
  heroIndigo: '#132342', // Mid-layer atmospheric indigo wash
  heroSlate: '#1B2F59', // Upper highlight / card-on-dark surface
  heroSurface: 'rgba(255, 255, 255, 0.08)', // Translucent glass chip/stat surface on dark
  heroSurfaceHover: 'rgba(255, 255, 255, 0.14)', // Pressed state on dark surfaces
  heroBorder: 'rgba(255, 255, 255, 0.14)', // Crisp 1px glass edge on dark headers
  heroTextMuted: '#94A3B8', // High-contrast secondary text on dark navy
  heroTextSubtle: '#CBD5E1', // Readable body/meta text on dark navy

  // V3 Atmospheric Soft Glow Orbs (pure RN layered views, zero native gradient deps)
  orbCobalt: 'rgba(37, 99, 235, 0.24)', // Primary top-right cobalt radial glow
  orbSky: 'rgba(14, 165, 233, 0.16)', // Secondary cyan/sky ambient orb
  orbIndigo: 'rgba(99, 102, 241, 0.2)', // Deep indigo depth orb
  orbEmerald: 'rgba(18, 183, 106, 0.18)', // Online / verified ambient orb

  // V3 Bento Surface Hierarchy (Light Mode Elevation)
  bentoBase: '#FFFFFF', // Primary bento tile surface
  bentoSubtle: '#F8FAFC', // Secondary nested/inset bento tile
  bentoTinted: '#F1F5FE', // Highlighted cobalt-tinted bento card
  bentoBorder: '#E6EAF2', // Soft crisp bento hairline border
  bentoBorderActive: '#BFDBFE', // Active/featured bento border

  // V3 Trade Category Accent Tints & Borders
  categoryPlumbingBg: '#EFF6FF',
  categoryPlumbingBorder: '#BFDBFE',
  categoryPlumbingText: '#1D4ED8',

  categoryElectricalBg: '#FFFBEB',
  categoryElectricalBorder: '#FDE68A',
  categoryElectricalText: '#B45309',

  categoryCarpentryBg: '#FEF3C7',
  categoryCarpentryBorder: '#FCD34D',
  categoryCarpentryText: '#92400E',

  categoryApplianceBg: '#F0FDF4',
  categoryApplianceBorder: '#BBF7D0',
  categoryApplianceText: '#15803D',

  categoryGeneralBg: '#F5F3FF',
  categoryGeneralBorder: '#DDD6FE',
  categoryGeneralText: '#6D28D9',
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
  bento: 20, // Standard V3 bento tile corner radius
  xxl: 24,
  sheet: 24, // Standard bottom sheet top corner radius (V2)
  hero: 28, // Atmospheric header bottom curve radius (V3)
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
  glowAccent: {
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 6,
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

/**
 * FixMo V3.5 — Worker Field Dispatch Console Theme Tokens
 *
 * Distinct Carbon-Slate + Emerald + Amber palette for Skilled Workers,
 * intentionally separated from the Seeker Cobalt Marketplace identity.
 */
export const WorkerTheme = {
  headerBg: '#0B1220',
  headerLayer: '#111C30',
  canvas: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8FAFC',
  border: '#DCE3EE',
  borderStrong: '#CBD5E1',
  dockBg: '#0F172A',
  dockBorder: 'rgba(255,255,255,0.10)',
  dockActiveBg: 'rgba(16,185,129,0.18)',
  dockActiveBorder: 'rgba(16,185,129,0.40)',
  dockActiveTint: '#34D399',
  dockInactiveTint: '#94A3B8',
  accent: '#059669',
  accentBright: '#10B981',
  accentLight: '#ECFDF5',
  accentBorder: '#A7F3D0',
  leadAccent: '#D97706',
  leadLight: '#FFFBEB',
  leadBorder: '#FDE68A',
  radiusCard: 14,
  radiusTile: 12,
  radiusPill: 10,
} as const;
