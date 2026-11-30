import { useMutation } from '@apollo/client/react';
import { Link, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { addCreatedAccount, createAccountMutation, type AccountType } from '@/features/accounts/accounts-query';
import { useSession } from '@/features/auth/session-provider';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';
import { spacing } from '@/shared/theme';
import type { Currency } from '@/shared/types/currency.js';

const accountTypes = [
  { value: 'SAVINGS', label: 'Savings' },
  { value: 'CHECKING', label: 'Checking' },
] as const;
const currencies = ['DOP', 'USD'] as const;

function CreateAccountForm() {
  const router = useRouter();
  const [type, setType] = useState<AccountType>('SAVINGS');
  const [currency, setCurrency] = useState<Currency>('DOP');
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const [createAccount, { loading }] = useMutation(createAccountMutation, {
    update(cache, { data }) {
      if (data?.createAccount) addCreatedAccount(cache, data.createAccount);
    },
  });

  async function submit() {
    if (pending.current) return;
    pending.current = true;
    setFailed(false);

    let id: string;
    try {
      const { data } = await createAccount({ variables: { input: { type, currency } } });
      if (!data?.createAccount.id) throw new Error('No se recibió la cuenta creada.');
      id = data.createAccount.id;
    } catch {
      pending.current = false;
      setFailed(true);
      return;
    }

    router.replace({ pathname: '/accounts/[id]', params: { id } });
  }

  return (
    <AppCard style={styles.content}>
      <AppText variant="subtitle">Account type</AppText>
      <View style={styles.options}>
        {accountTypes.map(({ value, label }) => (
          <AppButton key={value} title={label} variant={type === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: type === value }} disabled={loading}
            onPress={() => setType(value)} />
        ))}
      </View>
      <AppText variant="subtitle">Currency</AppText>
      <View style={styles.options}>
        {currencies.map((value) => (
          <AppButton key={value} title={value} variant={currency === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: currency === value }} disabled={loading}
            onPress={() => setCurrency(value)} />
        ))}
      </View>
      {failed && (
        <AppText accessibilityLiveRegion="polite" color="danger">
          Could not confirm account creation. Check your accounts before trying again.
        </AppText>
      )}
      <AppButton title="Create account" loading={loading} onPress={submit} />
    </AppCard>
  );
}

export default function CreateAccountScreen() {
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <Link href="/accounts" dismissTo asChild>
          <AppButton title="Back to accounts" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Create account</AppText>
        {session && !session.ready ? (
          <AppText>Restoring session…</AppText>
        ) : session?.signedIn ? (
          <CreateAccountForm />
        ) : (
          <>
            <AppText>Sign in to create an account.</AppText>
            <Link href="/sign-in" asChild><AppButton title="Open session" /></Link>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
});
