import type { TextStyle } from 'react-native';

export const typography = {
  display: {
    fontSize: 36,
    fontWeight: '700',
    lineHeight: 44,
  },

  heading: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 36,
  },

  title: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
  },

  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },

  body: {
    fontSize: 15,
    fontWeight: '400',
    lineHeight: 23,
  },

  label: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },

  caption: {
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 18,
  },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant =
  keyof typeof typography;