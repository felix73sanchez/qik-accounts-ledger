import { skipToken, useQuery } from '@apollo/client/react';
import { Link, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { accountDetailsQuery } from '@/features/accounts/accounts-query';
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

  if (loading && !data?.account) return <AppText accessibilityLiveRegion="polite">Loading account…</AppText>;
  if (!data?.account) {
    return (
      <View style={styles.content}>
        <AppText accessibilityLiveRegion="polite" color="danger">Could not load this account.</AppText>
        <AppButton title="Try again" onPress={() => { void refetch().catch(() => undefined); }} />
      </View>
    );
  }

  const { account } = data;
  const totals = summary.data?.balanceSummary;
  const amounts = totals ? [
    ['Current balance', totals.balance],
    ['Total credits', totals.totalCredits],
    ['Total debits', totals.totalDebits],
  ] as const : [];

  async function refreshBalance() {
    await Promise.all([refetch(), summary.refetch()]);
  }

  return (
    <>
      <AppCard style={styles.content}>
        <AppText variant="title">Account {account.accountNumber}</AppText>
        <AppText color="textSecondary">{account.type} · {account.status}</AppText>
        <AppText>Currency: {account.currency}</AppText>
        <AppText>Opened: {account.createdAt.slice(0, 10)}</AppText>
        <Link href={{ pathname: '/accounts/transactions', params: { accountId: account.id } }} asChild>
          <AppButton title="View transactions" variant="outline" />
        </Link>
        {error && <AppText color="danger">Account details could not be refreshed.</AppText>}
      </AppCard>
      <AppCard style={styles.content}>
        <AppText accessibilityRole="header" variant="title">Financial summary</AppText>
        {summary.loading && !totals && (
          <AppText accessibilityLiveRegion="polite">Loading financial summary…</AppText>
        )}
        {summary.error && (
          <>
            <AppText accessibilityLiveRegion="polite" color="danger">Could not refresh the financial summary.</AppText>
            <AppButton title="Retry summary" variant="outline"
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
            <AppText color="textSecondary">Account balance from details</AppText>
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
          <AppButton title="Back to accounts" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Account details</AppText>
        {session && !session.ready ? (
          <AppText>Restoring session…</AppText>
        ) : !session?.signedIn ? (
          <>
            <AppText>Sign in to view account details.</AppText>
            <Link href="/sign-in" asChild>
              <AppButton title="Open session" />
            </Link>
          </>
        ) : typeof id === 'string' && id.length > 0 ? (
          <AccountDetails key={id} id={id} />
        ) : (
          <AppText color="danger">Invalid account link.</AppText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
});
