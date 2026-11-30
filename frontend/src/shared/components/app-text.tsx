import {
  Text,
  type TextProps,
} from 'react-native';

import {
  colors,
  typography,
  type TypographyVariant,
} from '@/shared/theme';

type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: keyof typeof colors;
};

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  children,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        typography[variant],
        { color: colors[color] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}