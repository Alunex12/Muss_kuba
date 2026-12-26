import { memo } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Image as SvgImage, Text as SvgText } from 'react-native-svg';
import type { ResolvedLine, Recipe } from '@musskuba/core';
import { iconOf, useApp } from '../data/store';
import { useColor } from './scheme';

/** Tiny drawing format on a 48 x 48 grid, so 128 ingredients cost a few KB and no image files. */
type Shape =
  | ['c', cx: number, cy: number, r: number, fill: string]
  | ['e', cx: number, cy: number, rx: number, ry: number, fill: string, rotate?: number]
  | ['p', d: string, fill: string]
  | ['s', d: string, stroke: string, width: number];

const jar = (spice: string, lid = '#1B3FAB'): Shape[] => [
  ['p', 'M14 16h20a3 3 0 0 1 3 3v20a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V19a3 3 0 0 1 3-3z', '#E3EAF6'],
  ['p', 'M11 24h26v15a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4z', spice],
  ['p', 'M14 7h20a2 2 0 0 1 2 2v7H12V9a2 2 0 0 1 2-2z', lid],
];
const can = (label: string, food: string): Shape[] => [
  ['p', 'M9 12v25c0 4 7 6 15 6s15-2 15-6V12z', '#C3CBDB'],
  ['p', 'M9 18v15c0 4 7 6 15 6s15-2 15-6V18c0 4-7 6-15 6S9 22 9 18z', label],
  ['e', 24, 12, 15, 6, '#E3E8F1'], ['e', 24, 12, 11.5, 4, food],
];
const bottle = (liquid: string, cap: string, label = '#FFFFFF'): Shape[] => [
  ['p', 'M20 5h8v11c0 3 6 5 6 10v14a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V26c0-5 6-7 6-10z', liquid],
  ['p', 'M19 3h10v6H19z', cap], ['p', 'M14 28h20v9H14z', label],
];
const bag = (body: string, inner: string): Shape[] => [
  ['p', 'M11 10h26l3 29a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z', body], ['p', 'M11 10l3-4 4 3 6-4 6 4 4-3 3 4z', body],
  ['e', 24, 27, 9, 9, inner],
];
const herb = (leaf: string, dark: string): Shape[] => [
  ['s', 'M24 44C24 32 23 24 24 12M24 34c-5-1-9-4-11-8M24 30c5-1 9-4 11-8', dark, 2.4],
  ['c', 24, 10, 6.5, leaf], ['c', 12, 23, 6.5, leaf], ['c', 36, 20, 6.5, leaf], ['c', 17, 14, 5.5, leaf], ['c', 31, 13, 5.5, leaf],
];
const citrus = (peel: string, flesh: string): Shape[] => [
  ['c', 24, 24, 18, peel], ['c', 24, 24, 15, '#FFFDF0'], ['c', 24, 24, 13, flesh],
  ['s', 'M24 11v26M12.7 17.5l22.6 13M12.7 30.500l22.6-13', '#FFFDF0', 2],
];

const art: Record<string, Shape[]> = {
  onion: [['p', 'M24 6c1 7 17 10 17 22 0 9-8 14-17 14S7 37 7 28C7 16 23 13 24 6z', '#B4567E'], ['s', 'M24 13c-7 6-9 18-3 28M24 13c7 6 9 18 3 28', '#DDA0BA', 2]],
  garlic: [['p', 'M24 5c0 8 16 12 16 24 0 8-6 13-16 13S8 37 8 29C8 17 24 13 24 5z', '#EFE6EE'], ['s', 'M24 14c-6 7-7 18-3 27M24 14c6 7 7 18 3 27', '#C9B3C8', 2]],
  tomato: [['c', 24, 27, 17, '#E23D28'], ['e', 17, 21, 4, 2.500, '#F58A74', -35], ['p', 'M24 14l-9-3 6-2 3-5 3 5 6 2-9 3 1 6z', '#2E8B4A']],
  potato: [['e', 24, 25, 19, 14, '#C99A5B', -18], ['c', 17, 24, 1.500, '#8E6535'], ['c', 28, 30, 1.500, '#8E6535'], ['c', 31, 19, 1.500, '#8E6535']],
  carrot: [['p', 'M14 13c5-5 13-3 16 2s-1 10-6 14L7 44c-2 1-3 0-2-2z', '#F07F23'], ['s', 'M14 26l5 4M19 19l5 4', '#C75E0E', 2], ['p', 'M27 15c0-6 4-11 9-12-1 5-2 7-5 10 4-3 8-4 13-2-4 5-10 7-15 6z', '#2E8B4A']],
  bell_pepper: [['p', 'M24 13c6-5 17-2 17 9 0 10-6 21-11 21-3 0-4-2-6-2s-3 2-6 2C13 43 7 32 7 22c0-11 11-14 17-9z', '#E0352B'], ['s', 'M18 19c-2 6-1 14 2 19M30 19c2 6 1 14-2 19', '#B3221B', 2], ['p', 'M22 14c-1-5 0-8 4-11l3 2c-3 3-3 5-2 9z', '#2E8B4A']],
  mushroom: [['p', 'M18 25h12l2 14c0 3-3 5-8 5s-8-2-8-5z', '#F3E7D6'], ['p', 'M4 25C4 12 13 5 24 5s20 7 20 20c0 3-9 4-20 4S4 28 4 25z', '#A9744C'], ['c', 17, 15, 3, '#CDA07C'], ['c', 30, 13, 2.500, '#CDA07C']],
  spinach: [['p', 'M24 3c11 6 15 18 9 27-3 4-6 5-9 5s-6-1-9-5C9 21 13 9 24 3z', '#2C8C49'], ['s', 'M24 12v33M24 22l-7-5M24 22l7-5M24 30l-7-4M24 30l7-4', '#9AD3A5', 2]],
  zucchini: [['e', 23, 25, 21, 7.500, '#3F8F45', -38], ['s', 'M10 36L34 17M13 39L38 20', '#8CC484', 1.800], ['p', 'M36 9l6-5 3 4-5 6z', '#7FA85B']],
  broccoli: [['p', 'M19 26h10l-1 16c0 2-8 2-8 0z', '#9CC977'], ['s', 'M20 32l-7-6M28 32l7-6', '#9CC977', 5], ['c', 12, 20, 8, '#2F8D46'], ['c', 36, 20, 8, '#2F8D46'], ['c', 24, 13, 10, '#38A054'], ['c', 24, 23, 7, '#2F8D46']],
  eggplant: [['p', 'M29 13c8 3 10 13 5 21S17 46 10 41 5 27 13 22s9-12 16-9z', '#5B2F82'], ['e', 15, 30, 2.500, 6, '#8F64B5', 35], ['p', 'M24 15c0-6 5-11 10-11l4-3 3 3-4 4c2 5 0 10-3 13-2-4-6-6-10-6z', '#3E9150']],
  leek: [['p', 'M18 22h12l-1 20c0 3-10 3-10 0z', '#F3F6E4'], ['p', 'M18 26C17 16 10 10 8 3c8 3 13 9 16 16C27 12 32 6 40 3c-2 7-9 13-10 23z', '#4E9E52'], ['p', 'M20 27c0-9 1-17 4-25 3 8 4 16 4 25z', '#86C07A']],
  cucumber: [['c', 24, 24, 18, '#2F8D46'], ['c', 24, 24, 15, '#D8EDBE'], ['e', 24, 16, 1.500, 3.500, '#8FBF6A'], ['e', 24, 32, 1.500, 3.500, '#8FBF6A'], ['e', 16, 24, 3.500, 1.500, '#8FBF6A'], ['e', 32, 24, 3.500, 1.500, '#8FBF6A']],
  ginger: [['p', 'M6 27c0-6 7-9 12-6 0-7 3-14 9-13 5 1 5 8 3 12 6-2 14 0 14 7s-8 8-14 6c0 6-4 10-9 9s-5-6-4-10C11 34 6 33 6 27z', '#D3A563'], ['s', 'M14 24c2 2 2 5 0 7M24 13c2 1 4 1 6 0M35 22c-1 3-1 6 1 9', '#A27736', 1.800]],
  lemon: citrus('#F6C21C', '#FCE16B'),
  lime: citrus('#5BA532', '#BFE27C'),
  banana: [['p', 'M9 8c2 16 13 25 32 23 2 0 3 3 1 5C26 48 5 36 5 10c0-2 4-4 4-2z', '#F8CF35'], ['s', 'M9 14c4 15 15 23 31 21', '#D9A81B', 1.800], ['p', 'M4 6l5-2 1 6-5 1z', '#6B4B1C']],
  apple: [['p', 'M24 14c5-4 18-3 18 11 0 9-7 19-12 19-3 0-4-1-6-1s-3 1-6 1C13 44 6 34 6 25c0-14 13-15 18-11z', '#D8322E'], ['s', 'M24 14c0-4 1-7 4-10', '#6B4B1C', 2.500], ['p', 'M27 9c2-5 7-7 12-6-1 5-6 8-12 6z', '#3E9150']],
  parsley: herb('#3FA34D', '#23703A'),
  cilantro: herb('#6CB944', '#3C7D2A'),
  basil: [['s', 'M24 45V20', '#23703A', 2.500], ['e', 24, 13, 7, 11, '#2E9A4B'], ['e', 13, 27, 6, 10, '#43B05C', -55], ['e', 35, 27, 6, 10, '#43B05C', 55], ['s', 'M24 5v16M7 24l14 6M41 24l-14 6', '#1E7237', 1.500]],
  chicken: [['p', 'M31 5c9 1 14 9 12 17-2 9-12 12-19 13l-4 4-7-7 4-4C18 20 22 4 31 5z', '#D98A3D'], ['e', 34, 14, 3, 6, '#F0B673', -30], ['s', 'M17 35l-7 7', '#F6EEDF', 5], ['c', 8, 40, 3.500, '#F6EEDF'], ['c', 12, 44, 3.500, '#F6EEDF']],
  beef: [['p', 'M6 26C5 14 16 7 27 8s17 8 15 18-10 15-20 15S7 36 6 26z', '#C23B3B'], ['s', 'M13 24c3-7 8-3 11-7s7-4 10-1M14 32c4-5 8-1 12-5s7-2 10-3', '#EFA49B', 3]],
  turkey_bacon: [['p', 'M4 14c7-6 12 4 20-1s12-5 20-1v9c-8-4-12-4-20 1S11 17 4 23z', '#B86A4B'], ['s', 'M4 18c7-5 12 4 20 0s12-5 20-2', '#E7B798', 2], ['p', 'M4 29c7-6 12 4 20-1s12-5 20-1v9c-8-4-12-4-20 1S11 32 4 38z', '#B86A4B'], ['s', 'M4 33c7-5 12 4 20 0s12-5 20-2', '#E7B798', 2]],
  smoked_salmon: [['p', 'M5 17c10-7 27-9 38-5 2 5 0 9-4 10C28 20 16 22 8 26c-4-2-5-6-3-9z', '#F0744A'], ['p', 'M7 29c10-6 25-7 35-3 2 5-1 9-5 10-9-2-18-1-26 4-4-2-6-7-4-11z', '#F58B62'], ['s', 'M12 20c8-4 19-5 27-3M13 34c8-4 17-5 25-3', '#FFD3BE', 2.200]],
  salmon: [['p', 'M4 30c2-12 16-19 34-17 5 1 7 5 6 9-3 9-15 14-31 14-6 0-10-2-9-6z', '#F58B62'], ['s', 'M14 33c1-7 6-13 12-17M24 33c1-6 5-12 10-17M34 30c1-4 3-8 6-12', '#FFD3BE', 2.200], ['s', 'M5 34c8 4 28 3 37-9', '#8391A8', 3]],
  tuna: can('#2F6FC1', '#D9A28C'),
  shrimp: [['p', 'M38 9C22 4 7 13 7 26c0 10 8 17 18 16 5 0 8-4 6-7s-6-1-9-2c-5-1-7-5-5-9 3-6 11-6 20-6 5 0 6-7 1-9z', '#F4886B'], ['s', 'M27 7l-1 11M16 12l5 8M8 24l9 2M12 37l7-6', '#FFC9B5', 2.200], ['c', 36, 13, 1.500, '#101C44']],
  egg: [['p', 'M24 4c9 0 16 14 16 24 0 9-7 15-16 15S8 37 8 28C8 18 15 4 24 4z', '#E9B98B'], ['e', 18, 17, 3, 6, '#F7DDC2', 25]],
  tofu: [['p', 'M5 17l19-9 19 9-19 9z', '#FFFBEF'], ['p', 'M5 17l19 9v15L5 32z', '#EFE4C8'], ['p', 'M43 17l-19 9v15l19-9z', '#DFD0AC']],
  chickpeas: [['c', 15, 17, 9, '#E3B667'], ['c', 33, 16, 9, '#EBC47D'], ['c', 23, 32, 10, '#DDAA54'], ['c', 38, 33, 6.500, '#E3B667'], ['s', 'M15 12v5M33 11v5M23 26v5', '#B07F2E', 1.800]],
  lentils: [['e', 13, 16, 8, 5.500, '#E8743B', 20], ['e', 31, 13, 8, 5.500, '#F08A4E', -15], ['e', 22, 26, 8, 5.500, '#E8743B', -25], ['e', 38, 26, 7, 5, '#DC6228', 30], ['e', 12, 36, 8, 5.500, '#F08A4E'], ['e', 30, 38, 8, 5.500, '#E8743B', 15]],
  beans: [['p', 'M7 14c4-8 15-7 16 0 0 5-4 4-6 7s-7 4-10 0-1-5 0-7z', '#33283F'], ['p', 'M26 20c4-8 16-6 16 2 0 5-4 4-6 7s-8 4-10 0-1-7 0-9z', '#4A3A5B'], ['p', 'M11 32c4-8 16-6 16 2 0 5-4 4-6 6s-8 4-10 0-1-6 0-8z', '#33283F'], ['c', 14, 13, 1.800, '#8E7FA0'], ['c', 33, 20, 1.800, '#8E7FA0'], ['c', 18, 32, 1.800, '#8E7FA0']],
  milk: [['p', 'M12 17l5-10h14l5 10v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2z', '#FFFFFF'], ['p', 'M12 25h24v11H12z', '#3E78D6'], ['s', 'M12 17h24M12 17l5-10h14l5 10v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2z', '#AFC0E2', 1.800], ['p', 'M17 3h14v5H17z', '#3E78D6']],
  butter: [['p', 'M4 26l10-10h28v14L32 40H4z', '#FFD65A'], ['p', 'M4 26l10-10h28L32 26z', '#FFE796'], ['p', 'M32 26l10-10v14L32 40z', '#EDB92F']],
  cream: [['p', 'M12 12h24l-3 29a3 3 0 0 1-3 2H18a3 3 0 0 1-3-2z', '#FFF6DF'], ['s', 'M12 12h24l-3 29a3 3 0 0 1-3 2H18a3 3 0 0 1-3-2z', '#DCC58E', 1.800], ['p', 'M9 7h30v6H9z', '#D9534A'], ['p', 'M14 22h20l-1 10H15z', '#D9534A']],
  yogurt: [['p', 'M10 14h28l-4 27a3 3 0 0 1-3 2H17a3 3 0 0 1-3-2z', '#FFFFFF'], ['s', 'M10 14h28l-4 27a3 3 0 0 1-3 2H17a3 3 0 0 1-3-2z', '#B9C5DE', 1.800], ['p', 'M12 23h24l-2 11H14z', '#7FB7E8'], ['e', 24, 12, 16, 5, '#E3EAF6'], ['e', 24, 11, 12, 3.500, '#FFFFFF']],
  cheddar: [['p', 'M4 25L30 8c7 1 12 7 14 15v2z', '#FFC247'], ['p', 'M4 25h40v15H4z', '#F5A41D'], ['c', 15, 33, 3.500, '#D98709'], ['c', 31, 35, 3, '#D98709'], ['e', 29, 18, 4, 2.500, '#E9A72B']],
  parmesan: [['p', 'M5 30L31 9l12 11v8L12 41z', '#F2DA98'], ['p', 'M5 30L31 9l12 11-31 13z', '#FAEBBF'], ['p', 'M5 30l7 3v8l-7-4z', '#B98A3C']],
  feta: [['p', 'M6 18l15-8 14 6-15 9z', '#FFFFFF'], ['p', 'M6 18l14 7v14L6 32z', '#E7ECF5'], ['p', 'M35 16l-15 9v14l15-9z', '#D3DBEA'], ['p', 'M32 34l8-4 5 3v6l-8 4-5-3z', '#EEF2F9'], ['c', 13, 27, 1.500, '#B7C2D8'], ['c', 28, 28, 1.500, '#B7C2D8']],
  rice: [['p', 'M8 23c2-11 8-15 16-15s14 4 16 15z', '#FFFEF8'], ['s', 'M15 17l3 2M22 12l3 2M29 17l-3 2M20 20l3-1M33 20l-2-1', '#CFC9B4', 1.800], ['p', 'M5 23h38c0 11-7 19-14 19H19C12 42 5 34 5 23z', '#1B3FAB']],
  pasta: [['s', 'M8 16c8-9 24-9 32 0M7 24c9-10 25-10 34 0M8 32c8-9 24-9 32 0M13 39c6-6 16-6 22 0', '#EFC04D', 3.600], ['s', 'M16 10c-9 9-9 22 0 30M32 10c9 9 9 22 0 30', '#D9A02B', 3]],
  noodles: [['s', 'M10 23c0-14 7-14 7-3M17 23c0-18 7-18 7-3M24 23c0-18 7-18 7-3M31 23c0-14 7-12 7-1', '#F0C868', 3], ['p', 'M5 23h38c0 11-7 19-14 19H19C12 42 5 34 5 23z', '#C62F1C'], ['s', 'M30 20L42 4M35 21L46 7', '#8A5A2B', 2]],
  bread: [['p', 'M10 21C4 18 5 8 15 8h18c10 0 11 10 5 13v18a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z', '#BE7C36'], ['p', 'M13 20c-6-3-4-9 3-9h16c7 0 9 6 3 9v17a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2z', '#F6DDB0']],
  tortillas: [['c', 24, 27, 17, '#D9A94E'], ['c', 24, 24, 17, '#F5D78E'], ['c', 17, 19, 2.500, '#D9A94E'], ['c', 30, 17, 2, '#D9A94E'], ['c', 27, 29, 3, '#D9A94E'], ['c', 16, 30, 1.800, '#D9A94E']],
  flour: bag('#E9DCC3', '#FFFFFF'),
  oats: bag('#D98B3A', '#F5E2BE'),
  sugar: bag('#F0A7B8', '#FFFFFF'),
  canned_tomatoes: can('#E23D28', '#E8604D'),
  tomato_paste: [['p', 'M10 8h28l-6 27H16z', '#E23D28'], ['p', 'M8 4h32v5H8z', '#B7C0D2'], ['p', 'M18 35h12v8H18z', '#FFFFFF'], ['s', 'M18 35h12v8H18z', '#B7C0D2', 1.500], ['c', 24, 19, 5, '#FFFFFF']],
  coconut_milk: [['c', 24, 25, 18, '#7A4B2A'], ['c', 24, 23, 15, '#FFFFFF'], ['c', 24, 23, 10, '#E8EEF7'], ['e', 21, 21, 4, 2, '#FFFFFF']],
  stock: [['p', 'M6 18h36v17a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z', '#1B3FAB'], ['e', 24, 18, 18, 6, '#F3F6FC'], ['e', 24, 18, 14, 4, '#DFA53D'], ['s', 'M17 10c-2-3 2-4 0-7M27 10c-2-3 2-4 0-7', '#AFC0E2', 2.200]],
  soy_sauce: bottle('#3B1F17', '#C62F1C'),
  vinegar: bottle('#D9B24A', '#5B2F82'),
  sesame_oil: bottle('#B9772A', '#8A4B22', '#F1E2BC'),
  chili_oil: bottle('#C4281B', '#7A1F14', '#FFD9B0'),
  bagel_seasoning: jar('#E3D2A6', '#2B2B33'),
  oil: bottle('#C9C043', '#2E6B34'),
  peanut_butter: jar('#B9772F', '#C62F1C'),
  honey: jar('#F0A51E', '#FFD65A'),
  cornstarch: jar('#FBFBFB', '#F0A51E'),
  baking_powder: jar('#FBFBFB', '#C62F1C'),
  salt: jar('#FBFBFB'),
  pepper: jar('#3A3A40'),
  cumin: jar('#A9743A'),
  paprika: jar('#CC3E1F'),
  curry_powder: jar('#E0A21B'),
  cinnamon: [['s', 'M8 34L36 8', '#8A4B22', 8], ['s', 'M12 41L42 15', '#A9622F', 8], ['s', 'M10 32L35 9M14 39L41 16', '#D39460', 1.500]],
  oregano: jar('#5E8A3C'),
  cherry_tomatoes: [['s', 'M24 6c-3 6-9 9-11 14M24 6c3 5 8 8 11 13M24 6v18', '#2E8B4A', 2.2], ['c', 13, 26, 8.5, '#E23D28'], ['c', 35, 25, 8.5, '#EE5136'], ['c', 24, 35, 9, '#D9341F'], ['e', 10, 23, 2, 1.3, '#F9A08C', -35], ['e', 32, 22, 2, 1.3, '#F9A08C', -35], ['e', 21, 32, 2, 1.3, '#F9A08C', -35]],
  spring_onion: [['s', 'M20 38C19 26 14 14 9 5M24 38C24 24 24 14 25 4M28 38c1-12 6-22 12-31', '#4E9E52', 4], ['p', 'M17 30h14c0 8-2 13-7 13s-7-5-7-13z', '#F7F9EE'], ['s', 'M21 43l-2 4M24 43v4M27 43l2 4', '#CFC9B4', 1.6]],
  chili: [['p', 'M34 12c7 6 5 20-6 27-7 5-16 6-22 4 9-2 15-7 17-15 2-9 3-16 11-16z', '#D8261C'], ['s', 'M31 19c-1 8-4 14-10 18', '#F2796B', 2], ['p', 'M28 13c2-4 7-5 11-1l-3 5c-3-2-6-2-8-4z', '#2E8B4A'], ['s', 'M36 11c0-4 2-6 6-7', '#2E8B4A', 2.6]],
  cabbage: [['c', 24, 25, 19, '#8CC06A'], ['p', 'M24 8c10 2 15 10 13 20-3 8-8 12-13 12s-10-4-13-12C9 18 14 10 24 8z', '#B9DD93'], ['s', 'M24 40V14M24 32c-5-1-9-5-10-10M24 32c5-1 9-5 10-10M24 22c-3-1-5-3-6-6M24 22c3-1 5-3 6-6', '#F3FAE6', 2]],
  lettuce: [['p', 'M24 4c5 0 6 4 10 5s3 6 6 9-1 6 0 10-6 5-8 9-5 5-8 7c-3-2-6-3-8-7s-9-5-8-9-3-7 0-10 2-8 6-9 5-5 10-5z', '#6CB944'], ['p', 'M24 11c5 2 9 8 8 16-2 6-5 10-8 13-3-3-6-7-8-13-1-8 3-14 8-16z', '#A5DA78'], ['s', 'M24 41V16M24 32l-5-5M24 32l5-5M24 25l-4-4M24 25l4-4', '#EEF9DD', 2]],
  cauliflower: [['p', 'M6 26c4-3 9 0 12 6l6 12C12 44 5 38 6 26zM42 26c-4-3-9 0-12 6l-6 12c12 0 19-6 18-18z', '#5FA84C'], ['c', 14, 22, 8, '#F6EFDB'], ['c', 34, 22, 8, '#F6EFDB'], ['c', 24, 15, 9.5, '#FFFBEF'], ['c', 24, 28, 9, '#F1E7CC'], ['c', 19, 18, 1.4, '#DCCFA9'], ['c', 29, 20, 1.4, '#DCCFA9'], ['c', 24, 27, 1.4, '#DCCFA9']],
  green_beans: [['s', 'M6 34C18 34 32 26 41 10', '#3F8F45', 6], ['s', 'M8 43c13-1 26-8 35-22', '#5FA84C', 6], ['s', 'M7 24c9 0 18-5 25-16', '#5FA84C', 6], ['s', 'M41 10l3-4M43 21l3-3M32 8l2-4', '#2C6B33', 2.4]],
  peas: [['p', 'M3 20c8 20 30 26 42 10C36 34 15 32 3 20z', '#3F8F45'], ['c', 14, 25, 5, '#8CCB5E'], ['c', 23, 28.5, 5.5, '#9AD66B'], ['c', 32.500, 28.500, 5, '#8CCB5E'], ['p', 'M3 20c12 12 33 14 42 10-9 9-32 8-42-10z', '#5FB04C'], ['s', 'M3 20l-1-5', '#3F8F45', 2.600]],
  sweetcorn: [['p', 'M24 3c8 4 11 14 9 26-1 6-5 10-9 10s-8-4-9-10C13 17 16 7 24 3z', '#F7C52F'], ['s', 'M20 9v24M24 6v29M28 9v24M16 15h16M15 21h18M15 27h18', '#D99E17', 1.300], ['p', 'M12 18c-2 12 2 22 12 27-3-8-4-18-12-27zM36 18c2 12-2 22-12 27 3-8 4-18 12-27z', '#4E9E52']],
  sweet_potato: [['p', 'M4 31C6 20 18 9 32 9c7 0 11 4 12 8-3 11-17 22-30 22-6 0-10-3-10-8z', '#C4603C'], ['e', 35, 17, 7.500, 5.500, '#F5A25A', 28], ['s', 'M12 28l5 2M19 21l4 3M20 33l4-2', '#9A4527', 1.800]],
  pumpkin: [['e', 14, 28, 10, 14, '#E87A1E'], ['e', 34, 28, 10, 14, '#E87A1E'], ['e', 24, 28, 10, 15.500, '#F59331'], ['s', 'M24 14v29M15 17c-4 6-4 17 0 23M33 17c4 6 4 17 0 23', '#C9610F', 1.800], ['p', 'M21 15c0-5 2-9 7-11l2 3c-3 2-4 4-3 8z', '#5C7F35']],
  okra: [['p', 'M9 9l8-3c8 9 13 21 15 37C22 36 12 24 9 9z', '#5FA84C'], ['p', 'M27 5l8 1c4 11 5 21 1 34C30 29 27 17 27 5z', '#7ABF59'], ['s', 'M14 12c5 9 10 18 15 26M31 9c1 9 2 18 4 26', '#CBE8A8', 1.800], ['p', 'M7 5l10-1 1 4-9 3zM26 2h10v5h-9z', '#3E7D36']],
  celery: [['s', 'M17 44C16 32 16 26 14 16M24 44V14M31 44c1-12 1-18 3-28', '#A9D47C', 6.500], ['s', 'M17 42c0-10-1-16-2-24M24 42V18M31 42c0-10 1-16 2-24', '#E2F4C8', 1.500], ['c', 12, 11, 6, '#4E9E52'], ['c', 24, 8, 6.500, '#5FB04C'], ['c', 36, 11, 6, '#4E9E52'], ['c', 18, 6, 4, '#4E9E52'], ['c', 30, 6, 4, '#4E9E52']],
  beetroot: [['s', 'M22 18C20 12 16 8 11 5M24 18V4M26 18c2-6 6-10 11-13', '#B3315F', 2.600], ['e', 10, 7, 4, 6.500, '#4E9E52', -40], ['e', 24, 6, 4, 6, '#5FB04C'], ['e', 38, 7, 4, 6.500, '#4E9E52', 40], ['p', 'M24 16c11 0 16 6 16 13S32 41 26 42l-2 5-2-5C16 41 8 36 8 29s5-13 16-13z', '#8E1F4B'], ['s', 'M14 28c0-4 3-7 7-8', '#C65A85', 2.200]],
  avocado: [['p', 'M24 3c8 0 9 8 12 15 6 12 1 27-12 27S6 30 12 18C15 11 16 3 24 3z', '#3F6B2E'], ['p', 'M24 7c6 0 7 7 9 13 5 11 1 21-9 21s-14-10-9-21c2-6 3-13 9-13z', '#DDE78F'], ['c', 24, 29, 7.500, '#8A5A2E'], ['c', 21.500, 26.500, 2, '#B98350']],
  arugula: [['p', 'M24 3c4 3 3 7 7 8s1 6 6 8-2 6 2 10-6 4-8 7-4 2-7 4c-3-2-5-1-7-4s-12-3-8-7-3-8 2-10 2-7 6-8 3-5 7-8z', '#4C9A3F'], ['s', 'M24 46V10M24 32l-9-5M24 32l9-5M24 23l-6-5M24 23l6-5', '#BFE3A4', 2]],
  orange: citrus('#F28A1C', '#FBB552'),
  strawberry: [['p', 'M24 45C14 41 6 28 8 19c2-7 10-8 16-5 6-3 14-2 16 5 2 9-6 22-16 26z', '#E02F3C'], ['p', 'M24 16l-10 1 5-5-4-5 7 2 2-6 2 6 7-2-4 5 5 5z', '#3F9A48'], ['c', 16, 24, 1.200, '#FFE08A'], ['c', 24, 22, 1.200, '#FFE08A'], ['c', 32, 24, 1.200, '#FFE08A'], ['c', 20, 30, 1.200, '#FFE08A'], ['c', 28, 30, 1.200, '#FFE08A'], ['c', 24, 37, 1.200, '#FFE08A']],
  mango: [['p', 'M30 7c11 3 16 14 10 25-5 9-17 13-27 9C4 37 3 26 10 18 15 11 21 5 30 7z', '#F7A928'], ['p', 'M30 7c11 3 16 14 10 25-2 4-6 7-10 9 5-10 6-23 0-34z', '#EE6B3B'], ['s', 'M14 24c2-4 5-8 9-10', '#FFDF9B', 2.600], ['s', 'M30 7l3-5', '#6B4B1C', 2.600]],
  dates: [['e', 17, 20, 9, 13, '#7A3E1D', -28], ['e', 32, 28, 9, 13, '#955027', 24], ['s', 'M13 13c-1 5 0 10 3 14M35 20c2 5 1 10-2 15', '#C48A5A', 1.800], ['s', 'M12 9l-3-4M38 17l4-4', '#B98A3C', 2.600]],
  mint: [['s', 'M24 45V14', '#23703A', 2.400], ['e', 14, 30, 6.500, 10, '#49B86B', -62], ['e', 34, 30, 6.500, 10, '#49B86B', 62], ['e', 16, 16, 5.500, 9, '#5FCB80', -50], ['e', 32, 16, 5.500, 9, '#5FCB80', 50], ['e', 24, 9, 5, 7.500, '#7ADB97'], ['s', 'M7 33l14-6M41 33l-14-6M10 11l9 8M38 11l-9 8', '#2C8C49', 1.400]],
  dill: [['s', 'M24 45V8M24 36L9 24M24 36l15-12M24 27L11 13M24 27l13-14M24 18l-7-12M24 18l7-12', '#4C9A3F', 2], ['s', 'M9 24l-5-1M9 24l0-5M39 24l5-1M39 24v-5M11 13l-5 0M11 13l1-5M37 13h5M37 13l-1-5M17 6l-3-3M31 6l3-3M24 8V2M15 29l-6 1M33 29l6 1', '#6CB944', 1.800]],
  thyme: [['s', 'M12 45C18 32 26 18 38 5M20 31c6 0 11-2 15-6', '#7B6A45', 2], ['c', 14, 33, 3.200, '#5E8A3C'], ['c', 21, 36, 3.200, '#6F9E49'], ['c', 19, 24, 3.200, '#6F9E49'], ['c', 27, 27, 3.200, '#5E8A3C'], ['c', 25, 15, 3.200, '#5E8A3C'], ['c', 33, 18, 3.200, '#6F9E49'], ['c', 32, 7, 3, '#6F9E49'], ['c', 40, 10, 3, '#5E8A3C'], ['c', 36, 25, 3, '#6F9E49']],
  rosemary: [['s', 'M24 46V6', '#7B6A45', 2.400], ['s', 'M24 40l-9-7M24 40l9-7M24 33l-10-8M24 33l10-8M24 26l-9-8M24 26l9-8M24 19l-8-8M24 19l8-8M24 12l-5-7M24 12l5-7', '#3F7D4A', 3]],
  lamb: [['p', 'M6 26C5 14 16 7 27 8s17 8 15 18-10 15-20 15S7 36 6 26z', '#B04A55'], ['s', 'M13 24c3-7 8-3 11-7s7-4 10-1M14 32c4-5 8-1 12-5s7-2 10-3', '#F2BFC0', 3], ['p', 'M31 33l3-6 4 5 6-1-4 5 2 6-6-2-5 4v-6l-5-3z', '#4C9A3F']],
  steak: [['p', 'M5 24C4 13 14 6 26 7s19 9 17 18-9 17-20 16S6 35 5 24z', '#F6E3DA'], ['p', 'M9 24c0-8 8-13 17-13s14 7 13 14-7 12-16 12S9 32 9 24z', '#B3323A'], ['e', 30, 20, 5, 3.500, '#F6E3DA', 25], ['s', 'M15 25c4-2 7 1 10 4M17 31c3-1 5 0 8 1', '#E5989A', 2]],
  white_fish: [['p', 'M3 24c6-10 19-14 30-7l11-7c-2 9-2 19 0 28l-11-7C22 38 9 34 3 24z', '#A9BFD6'], ['p', 'M3 24c8 6 20 8 30 7-11 7-24 3-30-7z', '#DCE7F2'], ['c', 12, 21, 2, '#26346B'], ['s', 'M19 17c3 4 3 10 0 14M26 18c2 3 2 7 0 11', '#7F9AB8', 1.800]],
  white_beans: [['p', 'M7 14c4-8 15-7 16 0 0 5-4 4-6 7s-7 4-10 0-1-5 0-7z', '#F7F0DC'], ['p', 'M26 20c4-8 16-6 16 2 0 5-4 4-6 7s-8 4-10 0-1-7 0-9z', '#EBDFC0'], ['p', 'M11 32c4-8 16-6 16 2 0 5-4 4-6 6s-8 4-10 0-1-6 0-8z', '#F2E8CE'], ['s', 'M12 13c3-2 5-1 7 1M31 19c3-2 5-1 7 1M16 31c3-2 5-1 7 1', '#C9B88C', 1.800]],
  brown_lentils: [['e', 13, 16, 8, 5.500, '#8A6A3A', 20], ['e', 31, 13, 8, 5.500, '#A07F49', -15], ['e', 22, 26, 8, 5.500, '#77592E', -25], ['e', 38, 26, 7, 5, '#8A6A3A', 30], ['e', 12, 36, 8, 5.500, '#A07F49'], ['e', 31, 37, 8, 5.500, '#77592E', 15]],
  fava_beans: can('#5E8A3C', '#A9744C'),
  mozzarella: [['c', 24, 25, 17, '#FFFFFF'], ['c', 24, 25, 17, '#F4F6FB'], ['p', 'M10 16C18 8 32 8 39 17c-9-3-20-3-29-1z', '#FFFFFF'], ['s', 'M41 25a17 17 0 0 1-34 0 17 17 0 0 1 34 0z', '#C7D2E6', 1.800], ['e', 32, 34, 5, 9, '#43B05C', 55], ['s', 'M25 39l13-9', '#1E7237', 1.500]],
  ricotta: [['p', 'M7 22h34l-4 19a3 3 0 0 1-3 2H14a3 3 0 0 1-3-2z', '#C9955C'], ['s', 'M9 28h30M10 34h28M16 23l2 19M24 23v19M32 23l-2 19', '#8E6535', 1.500], ['p', 'M6 22c0-6 6-7 8-9 3-4 8-5 12-3s8 0 11 4c4 1 5 5 5 8z', '#FFFFFF'], ['s', 'M14 16c3-2 6-2 8 0M27 14c3 0 5 1 7 3', '#D3DBEA', 1.800]],
  cream_cheese: [['p', 'M5 20h38v17a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', '#DCE7F7'], ['p', 'M5 26h38v9H5z', '#3E78D6'], ['e', 24, 20, 19, 7, '#FFFFFF'], ['s', 'M14 19c3-3 6 2 9-1s6 2 11-1', '#C7D2E6', 2.200]],
  halloumi: [['p', 'M6 17l19-7 18 7-18 8z', '#FFF6DC'], ['p', 'M6 17l19 8v13L6 30z', '#F1E0B0'], ['p', 'M43 17l-18 8v13l18-8z', '#E3CD93'], ['s', 'M14 14.500l17 7M20 12.500l17 7M10 22l12 5M10 27l12 5', '#A9682F', 1.800]],
  couscous: [['p', 'M8 23c2-10 8-14 16-14s14 4 16 14z', '#F3CF78'], ['c', 16, 18, 1.300, '#C99A3B'], ['c', 22, 13, 1.300, '#C99A3B'], ['c', 28, 17, 1.300, '#C99A3B'], ['c', 33, 20, 1.300, '#C99A3B'], ['c', 21, 20, 1.300, '#C99A3B'], ['p', 'M5 23h38c0 11-7 19-14 19H19C12 42 5 34 5 23z', '#C75E0E']],
  bulgur: bag('#C08A4E', '#E6C48E'),
  quinoa: bag('#7FA85B', '#F4E8C8'),
  pita: [['e', 24, 28, 20, 12, '#C98F4B'], ['e', 24, 24, 20, 12, '#F0CF97'], ['e', 17, 21, 3, 1.800, '#C98F4B', -10], ['e', 29, 19, 2.500, 1.500, '#C98F4B', 15], ['e', 31, 27, 3, 1.800, '#C98F4B'], ['e', 20, 29, 2.500, 1.500, '#C98F4B']],
  tahini: jar('#D9B87C', '#8A5A2E'),
  harissa: jar('#C4281B', '#2E8B4A'),
  mustard: jar('#E3AE1E', '#5B2F82'),
  mayonnaise: jar('#FFF6D6', '#2F6FC1'),
  olives: [['e', 16, 20, 9, 11, '#6B7F2C', -20], ['e', 33, 18, 9, 11, '#3E2F4F', 20], ['e', 25, 33, 9, 10, '#8AA13A'], ['c', 13, 14, 2.500, '#C62F1C'], ['c', 37, 12, 2.500, '#F0E7D2'], ['c', 27, 27, 2.500, '#C62F1C']],
  almonds: [['p', 'M16 4c7 5 10 13 7 21-2 5-10 5-13 0C6 17 9 9 16 4z', '#B8763B'], ['p', 'M34 13c6 6 8 14 4 21-3 5-10 4-12-1-3-8 1-16 8-20z', '#C98A4C'], ['p', 'M17 28c5 3 8 8 6 13-2 4-8 4-10 0-2-5 0-10 4-13z', '#D9A269'], ['s', 'M16 9c-1 6-1 11 0 16M33 18c-1 6-1 10 0 15M17 32c-1 3-1 6 0 9', '#8A5426', 1.500]],
  walnuts: [['c', 24, 25, 18, '#A9744C'], ['p', 'M24 9c5-3 13 2 14 9s0 20-14 23C10 38 9 25 10 18S19 6 24 9z', '#D9B07C'], ['s', 'M24 10v30M19 14c-6 2-3 6-6 9s2 6 0 9 4 4 6 5M29 14c6 2 3 6 6 9s-2 6 0 9-4 4-6 5', '#9A6A3A', 2.200]],
  sesame_seeds: jar('#F1E2BC', '#E0A21B'),
  chocolate: [['p', 'M8 5h32v38H8z', '#5A3018'], ['p', 'M11 8h11v10H11zM26 8h11v10H26zM11 21h11v10H11zM26 21h11v10H26z', '#7A4526'], ['p', 'M8 34h32v9H8z', '#C62F1C'], ['p', 'M8 34l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3z', '#C3CBDB']],
  cocoa: can('#7A4526', '#4A2614'),
  vanilla_sugar: bag('#F6E3A1', '#FFFFFF'),
  brown_sugar: bag('#B8763B', '#D9A269'),
  raisins: [['e', 14, 17, 7.500, 6, '#4A2A4F', 20], ['e', 31, 14, 7.500, 6, '#5F3A5E', -20], ['e', 23, 27, 7.500, 6, '#3B2140', 10], ['e', 37, 28, 7, 5.500, '#4A2A4F', 35], ['e', 13, 35, 7, 5.500, '#5F3A5E', -15], ['e', 30, 38, 7, 5.500, '#4A2A4F'], ['s', 'M11 16l5 2M28 14l5-1M20 27l6 1M35 27l4 3M10 36l5-2M27 38h6', '#8F6A92', 1.400]],
  yeast: bag('#F0C54A', '#E3D3AF'),
  baking_soda: jar('#FBFBFB', '#E8743B'),
  turmeric: jar('#EBA212'),
  ground_coriander: jar('#C9A56A'),
  garam_masala: jar('#8A4B22'),
  chili_flakes: jar('#D8321C', '#C62F1C'),
  zaatar: jar('#7F8F3E', '#2E8B4A'),
  cardamom: [['e', 16, 19, 7, 11, '#8FB573', -30], ['e', 32, 20, 7, 11, '#A5C98A', 25], ['e', 24, 34, 6.500, 10, '#7FA85B', 80], ['s', 'M12 12c2 5 4 9 8 14M35 13c-1 5-3 10-6 14M16 35c5-1 11-1 16-1', '#4E7A3A', 1.600]],
};

const draw = (shapes: Shape[]) =>
  shapes.map((s, i) => {
    switch (s[0]) {
      case 'c': return <Circle key={i} cx={s[1]} cy={s[2]} r={s[3]} fill={s[4]} />;
      case 'e': return <G key={i} rotation={s[6] ?? 0} origin={`${s[1]}, ${s[2]}`}><Ellipse cx={s[1]} cy={s[2]} rx={s[3]} ry={s[4]} fill={s[5]} /></G>;
      case 'p': return <Path key={i} d={s[1]} fill={s[2]} />;
      case 's': return <Path key={i} d={s[1]} stroke={s[2]} strokeWidth={s[3]} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
    }
  });

/** Ingredients people add themselves have no drawing, so they get a plain jar. */
const fallback = jar('#1B3FAB', '#FFD65A');

/** Drawings someone can pick for an ingredient of their own. */
export const drawings = Object.keys(art).filter((id) => art[id]!.length);
/** An icon is `art:onion`, `jar:#C62F1C`, `emoji:🌶️` or a small picture as a data: address. */
const shapesOf = (icon: string): Shape[] => {
  if (icon.startsWith('art:')) return art[icon.slice(4)] ?? fallback;
  return /^jar:#[0-9a-f]{6}$/i.test(icon) ? jar(icon.slice(4), '#FFD65A') : fallback;
};
const picture = (icon: string) => /^data:image\/(?:jpeg|png|webp);base64,/.test(icon);

export const FoodIcon = memo(function FoodIcon({ icon, size = 40 }: { icon: string; size?: number }) {
  if (picture(icon)) return <Image source={{ uri: icon }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  if (icon.startsWith('emoji:')) return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ fontSize: size * 0.76, lineHeight: size }}>{icon.slice(6)}</Text></View>;
  return <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>{draw(shapesOf(icon))}</Svg>;
});

export const Food = memo(function Food({ id, size = 40 }: { id: string; size?: number }) {
  const icon = useApp((x) => iconOf(x.engine, id));
  return <FoodIcon icon={icon ?? `art:${id}`} size={size} />;
});

const RIM = '#1B3FAB';

/** Where ingredients sit on the plate, largest first: x, y, scale, tilt. */
const SPOTS = [[50, 47, 0.76, -6], [30, 62, 0.58, 14], [70, 63, 0.58, -18], [31, 36, 0.54, -20], [69, 35, 0.54, 16], [50, 75, 0.46, 8]] as const;
const hidden = new Set(['oil', 'sesame_oil', 'chili_oil', 'bagel_seasoning', 'salt', 'pepper', 'stock', 'sugar', 'flour', 'baking_powder', 'cornstarch', 'soy_sauce', 'vinegar', 'tomato_paste', 'canned_tomatoes', 'coconut_milk', 'cumin', 'paprika', 'curry_powder', 'oregano', 'milk', 'peanut_butter', 'couscous', 'bulgur', 'quinoa', 'tahini', 'mustard', 'mayonnaise', 'sesame_seeds', 'cocoa', 'vanilla_sugar', 'brown_sugar', 'yeast', 'baking_soda', 'turmeric', 'ground_coriander', 'garam_masala', 'chili_flakes', 'zaatar', 'cardamom', 'thyme']);
const rank = { core: 0, support: 1, optional: 2 } as const;

/** The dish, drawn from what is really going into it. Swap an ingredient and the plate changes. */
const onPlate = (icon: string, id: string) => {
  if (picture(icon)) return <><Defs><ClipPath id={`cut_${id}`}><Circle cx={24} cy={24} r={21} /></ClipPath></Defs><SvgImage href={{ uri: icon }} x={3} y={3} width={42} height={42} preserveAspectRatio="xMidYMid slice" clipPath={`url(#cut_${id})`} /></>;
  if (icon.startsWith('emoji:')) return <SvgText x={24} y={36} fontSize={34} textAnchor="middle">{icon.slice(6)}</SvgText>;
  return draw(shapesOf(icon));
};

export const Plate = memo(function Plate({ recipe, lines, size }: { recipe: Recipe; lines: ResolvedLine[]; size: number }) {
  const engine = useApp((x) => x.engine);
  const foods = [...lines]
    .sort((a, b) => rank[a.line.role] - rank[b.line.role])
    .flatMap((l) => l.amounts.map((a) => a.id))
    .filter((id, i, all) => !hidden.has(id) && all.indexOf(id) === i)
    .slice(0, SPOTS.length);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Circle cx={50} cy={50} r={49} fill={RIM} />
      <Circle cx={50} cy={50} r={46.5} fill="#FFFFFF" />
      <Circle cx={50} cy={50} r={36} fill="#E4E9F4" />
      <Circle cx={50} cy={50} r={34.5} fill={recipe.base} />
      {foods.map((id, i) => {
        const [x, y, s, r] = SPOTS[i]!;
        const k = foods.length === 1 ? 1 : s;
        return <G key={id} transform={`translate(${x - 24 * k} ${y - 24 * k}) scale(${k}) rotate(${r} 24 24)`}>{onPlate(iconOf(engine, id) ?? `art:${id}`, id)}</G>;
      }).reverse()}
    </Svg>
  );
});

const glyphs = {
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  check: 'M5 12.500l4.500 4.500L19 7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  heart: 'M12 20C5 15 3.500 11.500 3.500 8.700A4.600 4.600 0 0 1 12 6.300a4.600 4.600 0 0 1 8.500 2.400C20.500 11.500 19 15 12 20z',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  kitchen: 'M5 3h14v18H5zM5 10h14M9 6v1.500M9 13v3',
  dishes: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  prefs: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z',
  camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.01',
  film: 'M4 5h16v14H4zM10 9l5 3-5 3z',
  link: 'M10 14l4-4M9 8l2-2a4 4 0 0 1 6 6l-2 2M15 16l-2 2a4 4 0 0 1-6-6l2-2',
  chat: 'M4 5h16v11h-8l-5 4v-4H4zM8 9.500h8M8 12.500h5',
  send: 'M4 12l16-7-6 15-3-6.500zM11 13.500L20 5',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.500 2M9.500 2.500h5',
} as const;
export type GlyphName = keyof typeof glyphs;

export function Glyph({ name, size = 24, tint, filled = false }: { name: GlyphName; size?: number; tint?: string; filled?: boolean }) {
  const color = useColor();
  const ink = tint ?? color.ink;
  return (
  <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <Path d={glyphs[name]} stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill={filled ? ink : 'none'} />
  </Svg>
);
}
