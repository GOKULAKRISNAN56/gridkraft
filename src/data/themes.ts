import { ThemeId } from '../types/project';

export interface AppTheme {
  id: ThemeId;
  displayName: string;
  isDark: boolean;
  backgroundCss: string;
  previewSwatches: string[];
  stageBackground: string;
  panelBackground: string;
  panelBorder: string;
  navBarColor: string;
  navIconColor: string;
  primaryButtonBg: string;
  primaryButtonFg: string;
  textColor: string;
  mutedTextColor: string;
  crownColor: string;
  settingsIconColor: string;
  thumbnailBorder: string;
  inputBg: string;
  inputBorder: string;
}

export const APP_THEMES: AppTheme[] = [
  {
    id: 'deep_navy',
    displayName: 'Midnight Navy',
    isDark: true,
    backgroundCss: '#080F1C',
    previewSwatches: ['#080F1C', '#111C2E', '#2583F5'],
    stageBackground: '#080F1C',
    panelBackground: '#111C2E',
    panelBorder: '#263449',
    navBarColor: '#111C2E',
    navIconColor: '#FFFFFF',
    primaryButtonBg: '#2583F5',
    primaryButtonFg: '#FFFFFF',
    textColor: '#FFFFFF',
    mutedTextColor: '#AAB5C5',
    crownColor: '#FFC107',
    settingsIconColor: '#FFFFFF',
    thumbnailBorder: '#263449',
    inputBg: '#080F1C',
    inputBorder: '#263449'
  },
  {
    id: 'dark_charcoal',
    displayName: 'Dark Charcoal',
    isDark: true,
    backgroundCss: '#181A1F',
    previewSwatches: ['#181A1F', '#23262E', '#2583F5'],
    stageBackground: '#121418',
    panelBackground: '#23262E',
    panelBorder: '#353A46',
    navBarColor: '#1A1C22',
    navIconColor: '#FFFFFF',
    primaryButtonBg: '#2583F5',
    primaryButtonFg: '#FFFFFF',
    textColor: '#FFFFFF',
    mutedTextColor: '#AAB5C5',
    crownColor: '#FFC107',
    settingsIconColor: '#FFFFFF',
    thumbnailBorder: '#353A46',
    inputBg: '#121418',
    inputBorder: '#353A46'
  },
  {
    id: 'mauve_slate',
    displayName: 'Mauve Slate',
    isDark: true,
    backgroundCss: 'linear-gradient(180deg, #32243A 0%, #172B3C 60%, #080F1C 100%)',
    previewSwatches: ['#32243A', '#172B3C', '#2583F5'],
    stageBackground: '#141724',
    panelBackground: '#1D2233',
    panelBorder: '#353B52',
    navBarColor: '#1D2233',
    navIconColor: '#FFFFFF',
    primaryButtonBg: '#2583F5',
    primaryButtonFg: '#FFFFFF',
    textColor: '#FFFFFF',
    mutedTextColor: '#AAB5C5',
    crownColor: '#FFC107',
    settingsIconColor: '#FFFFFF',
    thumbnailBorder: '#353B52',
    inputBg: '#141724',
    inputBorder: '#353B52'
  },
  {
    id: 'classic_light',
    displayName: 'Classic Light',
    isDark: false,
    backgroundCss: '#F3F6FA',
    previewSwatches: ['#F3F6FA', '#2583F5'],
    stageBackground: '#E6ECF3',
    panelBackground: '#111C2E',
    panelBorder: '#263449',
    navBarColor: '#111C2E',
    navIconColor: '#FFFFFF',
    primaryButtonBg: '#2583F5',
    primaryButtonFg: '#FFFFFF',
    textColor: '#080F1C',
    mutedTextColor: '#536176',
    crownColor: '#F5B800',
    settingsIconColor: '#080F1C',
    thumbnailBorder: 'rgba(8,15,28,0.14)',
    inputBg: '#080F1C',
    inputBorder: '#263449'
  },
  {
    id: 'pastel_gradient',
    displayName: 'Pastel Gradient',
    isDark: false,
    backgroundCss: 'linear-gradient(180deg, #F8CFC7 0%, #EFE6C9 52%, #D5F6C4 100%)',
    previewSwatches: ['#F8CFC7', '#EFE6C9', '#D5F6C4'],
    stageBackground: '#EFE8DA',
    panelBackground: '#111C2E',
    panelBorder: '#263449',
    navBarColor: '#111C2E',
    navIconColor: '#FFFFFF',
    primaryButtonBg: '#2583F5',
    primaryButtonFg: '#FFFFFF',
    textColor: '#141A24',
    mutedTextColor: '#4A5568',
    crownColor: '#F2B705',
    settingsIconColor: '#141A24',
    thumbnailBorder: 'rgba(0,0,0,0.14)',
    inputBg: '#080F1C',
    inputBorder: '#263449'
  }
];

export function getThemeById(id: ThemeId): AppTheme {
  return APP_THEMES.find((t) => t.id === id) ?? APP_THEMES[0];
}
