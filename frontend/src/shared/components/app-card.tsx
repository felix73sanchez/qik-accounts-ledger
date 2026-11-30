import {
  View,
  StyleSheet,
  type ViewProps,
} from 'react-native';

import {
  colors,
  radius,
  spacing,
} from '@/shared/theme';

export function AppCard({
  children,
  style,
  ...props
}: ViewProps) {
  return (
    <View
      {...props}
      style={[styles.container, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
});