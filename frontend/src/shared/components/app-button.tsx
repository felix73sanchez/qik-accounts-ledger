import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
} from 'react-native';

import {
  colors,
  radius,
  spacing,
} from '@/shared/theme';

import { AppText } from './app-text';

type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'outline';

type AppButtonProps = Omit<
  PressableProps,
  'children' | 'style'
> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
};

export function AppButton({
  title,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityState,
  accessibilityLabel,
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  const textColor =
    variant === 'outline'
      ? 'primary'
      : 'textInverse';

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: loading,
      }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={colors[textColor]}
          accessibilityLabel="Cargando"
        />
      ) : (
        <AppText
          variant="subtitle"
          color={textColor}
        >
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },

  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  secondary: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },

  danger: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },

  outline: {
    backgroundColor: colors.transparent,
    borderColor: colors.primary,
  },

  pressed: {
    opacity: 0.8,
  },

  disabled: {
    opacity: 0.5,
  },
});