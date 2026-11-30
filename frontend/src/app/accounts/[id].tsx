import { skipToken, useQuery } from '@apollo/client/react';
import { Link, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { accountDetailsQuery } from '@/features/accounts/accounts-query';
import { accountStatusLabel, accountTypeLabel } from '@/features/accounts/account-labels';
import { useSession } from '@/features/auth/session-provider';
import { balanceSummaryQuery } from '@/features/ledger/balance-summary';
import { MovementForm } from '@/features/ledger/movement-form';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { MoneyText } from '@/shared/components/money-text';
import { Screen } from '@/shared/components/screen';
import { spacing } from '@/shared/theme';

function AccountDetails({ id }: { id: string }) {
  const { data, loading, error, refetch } = useQuery(accountDetailsQuery, {
    variables: { id },
    fetchPolicy: 'network-only',
  });

  const summary = useQuery(balanceSummaryQuery, data?.account ? {
    variables: { accountId: id },
    fetchPolicy: 'network-only',
  } : skipToken);

  if (loading && !data?.account) return <AppText accessibilityLiveRegion="polite">Cargando cuenta…</AppText>;
  if (!data?.account) {
    return (
      <View style={styles.content}>
        <AppText accessibilityLiveRegion="polite" color="danger">No se pudo cargar esta cuenta.</AppText>
        <AppButton title="Reintentar" onPress={() => { void refetch().catch(() => undefined); }} />
      </View>
    );
  }

  const { account } = data;
  const totals = summary.data?.balanceSummary;
  const amounts = totals ? [
    ['Saldo actual', totals.balance],
    ['Total de créditos', totals.totalCredits],
    ['Total de débitos', totals.totalDebits],
  ] as const : [];

  async function refreshBalance() {
    await Promise.all([refetch(), summary.refetch()]);
  }

  return (
    <>
      <AppCard style={styles.content}>
        <AppText variant="title">Cuenta {account.accountNumber}</AppText>
        <AppText color="textSecondary">{accountTypeLabel(account.type)} · {accountStatusLabel(account.status)}</AppText>
        <AppText>Moneda: {account.currency}</AppText>
        <AppText>Apertura: {account.createdAt.slice(0, 10)}</AppText>
        <Link href={{ pathname: '/accounts/transactions', params: { accountId: account.id } }} asChild>
          <AppButton title="Ver movimientos" variant="outline" />
        </Link>
        {error && <AppText color="danger">No se pudo actualizar el detalle de la cuenta.</AppText>}
      </AppCard>
      <AppCard style={styles.content}>
        <AppText accessibilityRole="header" variant="title">Resumen financiero</AppText>
        {summary.loading && !totals && (
          <AppText accessibilityLiveRegion="polite">Cargando resumen financiero…</AppText>
        )}
        {summary.error && (
          <>
            <AppText accessibilityLiveRegion="polite" color="danger">No se pudo actualizar el resumen financiero.</AppText>
            <AppButton title="Reintentar" variant="outline"
              onPress={() => { void summary.refetch().catch(() => undefined); }} />
          </>
        )}
        {totals ? amounts.map(([label, amount]) => (
          <View key={label}>
            <AppText color="textSecondary">{label}</AppText>
            <MoneyText amount={amount} currency={totals.currency} variant="heading" />
          </View>
        )) : (
          <View>
            <AppText color="textSecondary">Último saldo consultado</AppText>
            <MoneyText amount={account.balance} currency={account.currency} variant="heading" />
          </View>
        )}
      </AppCard>
      {account.status === 'ACTIVE' && (
        <MovementForm accountId={account.id} currency={account.currency} refreshBalance={refreshBalance} />
      )}
    </>
  );
}

export default function AccountDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <Link href="/accounts" dismissTo asChild>
          <AppButton title="Volver a cuentas" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Detalle de la cuenta</AppText>
        {session && !session.ready ? (
          <AppText>Restaurando sesión…</AppText>
        ) : !session?.signedIn ? (
          <>
            <AppText>Inicia sesión para ver el detalle.</AppText>
            <Link href="/sign-in" asChild>
              <AppButton title="Iniciar sesión" />
            </Link>
          </>
        ) : typeof id === 'string' && id.length > 0 ? (
          <AccountDetails key={id} id={id} />
        ) : (
          <AppText color="danger">El enlace de la cuenta no es válido.</AppText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
});
