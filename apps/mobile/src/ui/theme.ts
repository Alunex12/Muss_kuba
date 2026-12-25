/** White enamel with a cobalt rim by day, a dim kitchen by night. Names say what a color is for, not what it looks like. */
const light = {
  /** Pages, cards and fields. */
  surface: '#FFFFFF',
  /** Quiet blocks on a page. */
  panel: '#F1F3F9',
  ink: '#101C44',
  muted: '#545F85',
  line: '#DCE1EF',
  /** The bar at the top of each screen. */
  header: '#1B3FAB',
  onHeader: '#FFFFFF',
  /** Links, icons and outlines on a surface. */
  accent: '#1B3FAB',
  button: '#1B3FAB',
  onButton: '#FFFFFF',
  /** Chosen chips and the brightest buttons. */
  butter: '#FFD65A',
  onButter: '#101C44',
  /** Wide colored areas that carry normal text. */
  band: '#FFD65A',
  /** A light wash behind notes and choices. */
  tint: '#FFF3CC',
  /** Plates stay light in both themes, so the food drawings keep their colors. */
  dish: '#F1F3F9',
  dishOn: '#FFF3CC',
  tomato: '#C62F1C',
  leaf: '#1F7A45',
  danger: '#FDE9E5',
};

export type Palette = typeof light;

const dark: Palette = {
  surface: '#0F1630',
  panel: '#1C2648',
  ink: '#EEF1FB',
  muted: '#A9B3D3',
  line: '#33406F',
  header: '#17307F',
  onHeader: '#FFFFFF',
  accent: '#A3B8FF',
  button: '#3558D4',
  onButton: '#FFFFFF',
  butter: '#FFD65A',
  onButter: '#101C44',
  band: '#26346B',
  tint: '#22305F',
  dish: '#D6DDED',
  dishOn: '#FFE9A3',
  tomato: '#FF9B8A',
  leaf: '#7FD6A0',
  danger: '#47221F',
};

export const palettes = { light, dark };

export const font = {
  regular: 'Gabarito_400Regular',
  medium: 'Gabarito_500Medium',
  bold: 'Gabarito_700Bold',
  heavy: 'Gabarito_800ExtraBold',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 20, xl: 32 } as const;
