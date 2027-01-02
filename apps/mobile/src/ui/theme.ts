/** White enamel with a cobalt rim by day, a dim kitchen by night. Names say what a color is for, not what it looks like. */
const light = {
  /** Pages, cards and fields. */
  surface: '#FFFFFF',
  /** Quiet blocks on a page. */
  panel: '#F1F3F9',
  ink: '#101C44',
  muted: '#545F85',
  /** Dividers only. Too faint for the edge of something to tap or type in. */
  line: '#DCE1EF',
  /** Edges of fields and chips. */
  outline: '#7F89AC',
  /** The bar at the top of each screen. */
  header: '#1B3FAB',
  onHeader: '#FFFFFF',
  /** Links, icons and outlines on a surface. */
  accent: '#1B3FAB',
  button: '#1B3FAB',
  onButton: '#FFFFFF',
  /** Edges of chips on the header. */
  onHeaderLine: '#8FA5E6',
  /** Only for what is selected and for the one main action on a screen. */
  butter: '#FFD65A',
  onButter: '#101C44',
  /** Behind the featured dish and the plate, and a timer that has ended. */
  band: '#FFD65A',
  /** A light wash behind notes and choices. */
  tint: '#FFF3CC',
  /** Plates stay light in both themes, so the food drawings keep their colors. */
  dish: '#F1F3F9',
  dishOn: '#FFF3CC',
  /** The round behind a food on a panel. */
  food: '#DDE4F6',
  /** Diet conflicts, deleting, and errors. */
  tomato: '#C62F1C',
  /** Something is missing or needs a look. Nothing is wrong. */
  amber: '#8A5A00',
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
  outline: '#5F6FA8',
  header: '#17307F',
  onHeader: '#FFFFFF',
  accent: '#A3B8FF',
  button: '#3558D4',
  onButton: '#FFFFFF',
  onHeaderLine: '#7C93DC',
  butter: '#FFD65A',
  onButter: '#101C44',
  band: '#26346B',
  tint: '#22305F',
  dish: '#D6DDED',
  dishOn: '#FFE9A3',
  food: '#D6DDED',
  tomato: '#FF9B8A',
  amber: '#F2BE5C',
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

/** The same weights for Arabic. */
export const arabic: Record<string, string> = { [font.regular]: 'Tajawal_400Regular', [font.medium]: 'Tajawal_500Medium', [font.bold]: 'Tajawal_700Bold', [font.heavy]: 'Tajawal_800ExtraBold' };

export const space = { xs: 4, s: 8, m: 12, l: 20, xl: 32 } as const;

/** Long text is hard to follow across a tablet, so pages stop at this width and sit in the middle. */
export const page = { width: '100%', maxWidth: 640, alignSelf: 'center' } as const;
