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
  { value: 'SAVINGS', label: 'Ahorros' },
  { value: 'CHECKING', label: 'Corriente' },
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
      <AppText variant="subtitle">Tipo de cuenta</AppText>
      <View style={styles.options}>
        {accountTypes.map(({ value, label }) => (
          <AppButton key={value} title={label} variant={type === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: type === value }} disabled={loading}
            onPress={() => setType(value)} />
        ))}
      </View>
      <AppText variant="subtitle">Moneda</AppText>
      <View style={styles.options}>
        {currencies.map((value) => (
          <AppButton key={value} title={value} variant={currency === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: currency === value }} disabled={loading}
            onPress={() => setCurrency(value)} />
        ))}
      </View>
      {failed && (
        <AppText accessibilityLiveRegion="polite" color="danger">
          No se pudo confirmar la creación. Revisa tus cuentas antes de volver a intentar.
        </AppText>
      )}
      <AppButton title="Crear cuenta" loading={loading} onPress={submit} />
    </AppCard>
  );
}

export default function CreateAccountScreen() {
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <Link href="/accounts" dismissTo asChild>
          <AppButton title="Volver a cuentas" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Crear cuenta</AppText>
        {session && !session.ready ? (
          <AppText>Restaurando sesión…</AppText>
        ) : session?.signedIn ? (
          <CreateAccountForm />
        ) : (
          <>
            <AppText>Inicia sesión para crear una cuenta.</AppText>
            <Link href="/sign-in" asChild><AppButton title="Iniciar sesión" /></Link>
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
