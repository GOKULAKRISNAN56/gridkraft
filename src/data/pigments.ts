import { hexToRgb, LabColor, rgbToLab } from '../utils/colorMath';

export interface PigmentEntry {
  code: string;
  lightfastness: string;
  name: string;
  hex: string;
  lab: LabColor;
}

export interface PigmentPalette {
  id: string;
  brand: string;
  setLabel: string;
  colors: PigmentEntry[];
}

function entry(code: string, lightfastness: string, name: string, hex: string): PigmentEntry {
  return {
    code,
    lightfastness,
    name,
    hex,
    lab: rgbToLab(hexToRgb(hex))
  };
}

export const PIGMENT_PALETTES: PigmentPalette[] = [
  {
    id: 'polychromos_60',
    brand: 'Polychromos',
    setLabel: '60 color set',
    colors: [
      entry('101', '***', 'White', '#f6f6f2'),
      entry('102', '***', 'Cream', '#f4ebd0'),
      entry('104', '***', 'Light Yellow Glaze', '#f9e85c'),
      entry('107', '***', 'Cadmium Yellow', '#f7cf22'),
      entry('109', '***', 'Dark Chrome Yellow', '#f0a51a'),
      entry('111', '***', 'Cadmium Orange', '#ee7820'),
      entry('115', '***', 'Dark Cadmium Orange', '#e4581e'),
      entry('118', '***', 'Scarlet Red', '#d63426'),
      entry('121', '***', 'Pale Geranium Lake', '#c92d2c'),
      entry('124', '**', 'Rose Carmine', '#c84a70'),
      entry('125', '**', 'Middle Purple Pink', '#c3628b'),
      entry('127', '**', 'Pink Carmine', '#b83c63'),
      entry('131', '***', 'Coral', '#e18276'),
      entry('132', '***', 'Light Flesh', '#efc1ad'),
      entry('133', '**', 'Magenta', '#8f2957'),
      entry('136', '**', 'Purple Violet', '#683b7a'),
      entry('138', '**', 'Violet', '#4c3e7e'),
      entry('140', '***', 'Light Ultramarine', '#5473b8'),
      entry('143', '***', 'Cobalt Blue', '#2b559e'),
      entry('146', '***', 'Sky Blue', '#5ba2cf'),
      entry('149', '***', 'Bluish Turquoise', '#288ca6'),
      entry('151', '***', 'Helioblue-Reddish', '#1d4d8f'),
      entry('153', '***', 'Cobalt Turquoise', '#20959a'),
      entry('156', '***', 'Cobalt Green', '#26947c'),
      entry('157', '***', 'Dark Indigo', '#26344f'),
      entry('161', '***', 'Phthalo Green', '#1a7048'),
      entry('163', '***', 'Emerald Green', '#2b9358'),
      entry('165', '***', 'Juniper Green', '#2f5c41'),
      entry('168', '***', 'Earth Green Yellowish', '#7c8b43'),
      entry('171', '***', 'Light Green', '#90c25c'),
      entry('174', '***', 'Chromium Green Opaque', '#50643d'),
      entry('177', '***', 'Walnut Brown', '#533d2e'),
      entry('178', '***', 'Nougat', '#8c6950'),
      entry('180', '***', 'Raw Umber', '#7a6346'),
      entry('183', '***', 'Light Yellow Ochre', '#d4a652'),
      entry('184', '***', 'Dark Naples Ochre', '#c9933c'),
      entry('187', '***', 'Burnt Ochre', '#c98552'),
      entry('188', '***', 'Sanguine', '#a94832'),
      entry('189', '***', 'Cinnamon', '#d8a684'),
      entry('190', '***', 'Venetian Red', '#9c3e2e'),
      entry('192', '***', 'Indian Red', '#8c3b34'),
      entry('199', '***', 'Black', '#1b1b1c'),
      entry('217', '***', 'Middle Cadmium Red', '#c62828'),
      entry('219', '***', 'Deep Scarlet Red', '#9e2127'),
      entry('225', '***', 'Dark Red', '#7d242a'),
      entry('226', '***', 'Alizarin Crimson', '#8a2335'),
      entry('230', '***', 'Cold Grey I', '#dedfd9'),
      entry('231', '***', 'Cold Grey II', '#c4c6c0'),
      entry('232', '***', 'Cold Grey III', '#a2a59f'),
      entry('233', '***', 'Cold Grey IV', '#7e817d'),
      entry('235', '***', 'Cold Grey VI', '#494c4a'),
      entry('247', '***', 'Indanthrene Blue', '#293e6b'),
      entry('249', '***', 'Mauve', '#5e4369'),
      entry('263', '***', 'Caput Mortuum Violet', '#68383f'),
      entry('266', '***', 'Permanent Green', '#3d8f44'),
      entry('267', '***', 'Pine Green', '#27573c'),
      entry('270', '***', 'Warm Grey I', '#dbd6cc'),
      entry('271', '***', 'Warm Grey II', '#beb8ad'),
      entry('274', '***', 'Warm Grey V', '#69645c'),
      entry('283', '***', 'Burnt Sienna', '#7c422c')
    ]
  },
  {
    id: 'prismacolor_24',
    brand: 'Prismacolor',
    setLabel: '24 color set',
    colors: [
      entry('PC938', 'V', 'White', '#f7f7f3'),
      entry('PC914', 'V', 'Cream', '#f3e5c0'),
      entry('PC916', 'III', 'Canary Yellow', '#f7d530'),
      entry('PC918', 'III', 'Orange', '#ed7a21'),
      entry('PC922', 'III', 'Poppy Red', '#d63727'),
      entry('PC924', 'II', 'Crimson Red', '#a8222a'),
      entry('PC929', 'II', 'Pink', '#e68ea6'),
      entry('PC932', 'I', 'Violet', '#5a3b82'),
      entry('PC901', 'I', 'Indigo Blue', '#223357'),
      entry('PC903', 'I', 'True Blue', '#2669b0'),
      entry('PC904', 'II', 'Light Cerulean Blue', '#69a7d6'),
      entry('PC905', 'II', 'Aquamarine', '#43a098'),
      entry('PC908', 'I', 'Dark Green', '#24593d'),
      entry('PC909', 'I', 'Grass Green', '#409142'),
      entry('PC912', 'I', 'Apple Green', '#82bf56'),
      entry('PC942', 'I', 'Yellow Ochre', '#c9933c'),
      entry('PC927', 'I', 'Light Peach', '#efc5ae'),
      entry('PC945', 'I', 'Sienna Brown', '#8c4c2f'),
      entry('PC946', 'I', 'Dark Brown', '#523426'),
      entry('PC948', 'I', 'Sepia', '#4b3b30'),
      entry('PC1052', 'I', 'French Grey 20%', '#d4d0c7'),
      entry('PC1056', 'I', 'French Grey 60%', '#7c7870'),
      entry('PC935', 'I', 'Black', '#1c1c1e'),
      entry('PC943', 'I', 'Burnt Ochre', '#b8683a')
    ]
  }
];
