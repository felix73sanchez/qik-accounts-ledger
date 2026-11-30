import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { AppButton } from '@/shared/components/app-button';
import { AppText } from '@/shared/components/app-text';
import { colors, radius, spacing } from '@/shared/theme';

export function SignInPanel() {
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!session) return null;
  if (!session.ready) return <AppText>Restoring session…</AppText>;

  async function submit() {
    const input = { email: email.trim(), password };
    setPassword('');
    await session?.signIn(input);
  }

  return (
    <View style={styles.form}>
      {session.signedIn ? (
        <>
          <AppText>Signed in</AppText>
          <AppButton title="Sign out" loading={session.busy} onPress={session.signOut} />
        </>
      ) : (
        <>
          <AppText variant="title">Sign in</AppText>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="Email"
            placeholderTextColor={colors.textSecondary}
            value={email}
            onChangeText={setEmail}
            style={styles.input}
          />
          <TextInput
            accessibilityLabel="Password"
            autoComplete="current-password"
            placeholder="Password"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
          <AppButton
            title="Sign in"
            disabled={!email.trim() || !password}
            loading={session.busy}
            onPress={submit}
          />
        </>
      )}
      {session.error && (
        <AppText accessibilityLiveRegion="polite" color="danger">{session.error}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, marginTop: spacing.lg },
  input: {
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    padding: spacing.md,
  },
});
