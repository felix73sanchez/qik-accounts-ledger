import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { submitSignIn } from '@/features/auth/submit-sign-in';
import { AppButton } from '@/shared/components/app-button';
import { AppText } from '@/shared/components/app-text';
import { colors, radius, spacing } from '@/shared/theme';

export function SignInPanel() {
  const router = useRouter();
  const session = useSession();
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!session) return null;
  if (!session.ready) return <AppText accessibilityLiveRegion="polite">Restaurando sesión…</AppText>;

  const canSubmit = Boolean(email.trim() && password) && !session.busy;

  function submit() {
    if (!session || !canSubmit) return;
    void submitSignIn({ email, password }, session.signIn, () => {
      setPassword('');
      router.dismissTo('/');
    });
  }

  return (
    <View style={styles.form}>
      {session.signedIn ? (
        <>
          <AppText variant="title" accessibilityRole="header">Tu sesión está activa</AppText>
          <AppText color="textSecondary">Puedes volver al inicio o cerrar sesión en este dispositivo.</AppText>
          <AppButton title="Cerrar sesión" variant="outline" loading={session.busy} onPress={session.signOut} />
        </>
      ) : (
        <>
          <View style={styles.field}>
            <AppText variant="label">Correo electrónico</AppText>
            <TextInput
              accessibilityLabel="Correo electrónico"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordField.current?.focus()}
              placeholder="tu@correo.com"
              placeholderTextColor={colors.textSecondary}
              editable={!session.busy}
              value={email}
              onChangeText={setEmail}
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <AppText variant="label">Contraseña</AppText>
            <TextInput
              ref={passwordField}
              accessibilityLabel="Contraseña"
              autoComplete="current-password"
              returnKeyType="go"
              onSubmitEditing={submit}
              placeholder="Ingresa tu contraseña"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              editable={!session.busy}
              value={password}
              onChangeText={setPassword}
              style={styles.input}
            />
          </View>
          <AppButton title="Iniciar sesión" disabled={!canSubmit} loading={session.busy} onPress={submit} />
        </>
      )}
      {session.error && (
        <View style={styles.error}>
          <AppText accessibilityLiveRegion="polite" color="danger">{session.error}</AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  field: { gap: spacing.sm },
  input: {
    minHeight: 52,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    padding: spacing.md,
  },
  error: { backgroundColor: colors.dangerLight, borderRadius: radius.md, padding: spacing.md },
});
