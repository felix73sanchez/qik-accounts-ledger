import { useQuery } from '@apollo/client/react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { accountsQuery } from '@/features/accounts/accounts-query';
import { accountStatusLabel, accountTypeLabel } from '@/features/accounts/account-labels';
import { useSession } from '@/features/auth/session-provider';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { MoneyText } from '@/shared/components/money-text';
import { Screen } from '@/shared/components/screen';
import { spacing } from '@/shared/theme';

function AccountList() {
  const { data, loading, error, refetch } = useQuery(accountsQuery, {
    fetchPolicy: 'network-only',
  });

  if (loading) return <AppText accessibilityLiveRegion="polite">Cargando cuentas…</AppText>;
  if (error) {
    return (
      <View style={styles.content}>
        <AppText accessibilityLiveRegion="polite" color="danger">No se pudieron cargar tus cuentas.</AppText>
        <AppButton title="Reintentar" onPress={() => { void refetch().catch(() => undefined); }} />
      </View>
    );
  }
  if (!data?.accounts.length) return <AppText>Todavía no tienes cuentas. Crea una para empezar.</AppText>;

  return data.accounts.map((account) => (
    <AppCard key={account.id} style={styles.content}>
      <AppText variant="title">Cuenta {account.accountNumber}</AppText>
      <AppText color="textSecondary">{accountTypeLabel(account.type)} · {accountStatusLabel(account.status)}</AppText>
      <MoneyText amount={account.balance} currency={account.currency} variant="heading" />
      <Link href={{ pathname: '/accounts/[id]', params: { id: account.id } }} asChild>
        <AppButton title="Ver detalle" variant="outline" />
      </Link>
    </AppCard>
  ));
}

export default function AccountsScreen() {
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <Link href="/" dismissTo asChild>
          <AppButton title="Volver al inicio" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Mis cuentas</AppText>
        {session && !session.ready ? (
          <AppText>Restaurando sesión…</AppText>
        ) : session?.signedIn ? (
          <>
            <Link href="/accounts/create" asChild>
              <AppButton title="Crear cuenta" />
            </Link>
            <AccountList />
          </>
        ) : (
          <>
            <AppText>Inicia sesión para ver tus cuentas.</AppText>
            <Link href="/sign-in" asChild>
              <AppButton title="Iniciar sesión" />
            </Link>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
});
