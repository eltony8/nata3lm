/**
 * Nata3lm Nutrigo-inspired design tokens.
 * Matches the web Waha theme palette: Deep Forest, Lime, Cream, Warm Amber.
 */
export const colors = {
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surface2: '#F5F1EB',
  ink: '#1E201D',
  muted: '#72756E',
  line: '#ECE8E1',
  lineStrong: '#DCD6CC',

  primary: '#1F6F5B',
  primaryInk: '#FFFFFF',
  primarySoft: '#E6F3EE',

  deep: '#0A3A38',
  deepInk: '#FFFFFF',

  lime: '#B8E959',
  limeInk: '#1D2418',

  amber: '#FFD369',
  amberInk: '#5C3D00',
  amberSoft: '#FFF5D6',

  coral: '#FF9B52',
  coralSoft: '#FFEAD9',

  danger: '#C63D2F',
  dangerSoft: '#FDECEB',
  success: '#1F6F5B',
  successSoft: '#E6F3EE',
} as const;

export const radii = {
  card: 18,
  control: 12,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;
