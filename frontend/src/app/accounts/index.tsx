import { useQuery } from '@apollo/client/react';
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { accountsQuery } from '@/features/accounts/accounts-query';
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

  if (loading) return <AppText accessibilityLiveRegion="polite">Loading accounts…</AppText>;
  if (error) {
    return (
      <View style={styles.content}>
        <AppText accessibilityLiveRegion="polite" color="danger">Could not load your accounts.</AppText>
        <AppButton title="Try again" onPress={() => { void refetch().catch(() => undefined); }} />
      </View>
    );
  }
  if (!data?.accounts.length) return <AppText>No accounts yet.</AppText>;

  return data.accounts.map((account) => (
    <AppCard key={account.id} style={styles.content}>
      <AppText variant="title">Account {account.accountNumber}</AppText>
      <AppText color="textSecondary">{account.type} · {account.status}</AppText>
      <MoneyText amount={account.balance} currency={account.currency} variant="heading" />
      <Link href={{ pathname: '/accounts/[id]', params: { id: account.id } }} asChild>
        <AppButton title="View details" variant="outline" />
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
          <AppButton title="Back to home" variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Accounts</AppText>
        {session && !session.ready ? (
          <AppText>Restoring session…</AppText>
        ) : session?.signedIn ? (
          <>
            <Link href="/accounts/create" asChild>
              <AppButton title="Create account" />
            </Link>
            <AccountList />
          </>
        ) : (
          <>
            <AppText>Sign in to view your accounts.</AppText>
            <Link href="/sign-in" asChild>
              <AppButton title="Open session" />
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
