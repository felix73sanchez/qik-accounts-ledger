import { useQuery } from '@apollo/client/react';
import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { historyFilters, historyQuery, type HistoryType } from '@/features/ledger/history';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { MoneyText } from '@/shared/components/money-text';
import { Screen } from '@/shared/components/screen';
import { colors, radius, spacing } from '@/shared/theme';

const types = [
  { value: 'ALL', label: 'All' },
  { value: 'CREDIT', label: 'Credits' },
  { value: 'DEBIT', label: 'Debits' },
] as const;

function TransactionHistory({ accountId }: { accountId: string }) {
  const [type, setType] = useState<HistoryType>('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [badDates, setBadDates] = useState(false);
  const [selection, setSelection] = useState<{
    page: number; filters: NonNullable<ReturnType<typeof historyFilters>>;
  }>({ page: 1, filters: {} });
  const { data, loading, error, refetch } = useQuery(historyQuery, {
    variables: { input: { accountId, page: selection.page, limit: 20, ...selection.filters } },
    fetchPolicy: 'network-only',
  });

  function applyFilters() {
    const filters = historyFilters(type, from, to);
    setBadDates(filters === null);
    if (filters) setSelection({ page: 1, filters });
  }

  const result = data?.transactions;

  return (
    <>
      <AppCard style={styles.content}>
        <AppText variant="title">Filters</AppText>
        <View style={styles.row}>
          {types.map(({ value, label }) => (
            <AppButton key={value} title={label} variant={type === value ? 'primary' : 'outline'}
              accessibilityState={{ selected: type === value }} onPress={() => setType(value)} />
          ))}
        </View>
        <AppText>Dates in UTC (YYYY-MM-DD)</AppText>
        <TextInput accessibilityLabel="From date" placeholder="From date (optional)"
          placeholderTextColor={colors.textSecondary} value={from} onChangeText={setFrom}
          autoCorrect={false} maxLength={10} style={styles.input} />
        <TextInput accessibilityLabel="To date" placeholder="To date (optional)"
          placeholderTextColor={colors.textSecondary} value={to} onChangeText={setTo}
          autoCorrect={false} maxLength={10} style={styles.input} />
        {badDates && <AppText accessibilityLiveRegion="polite" color="danger">
          Enter valid dates with the start on or before the end.
        </AppText>}
        <AppButton title="Apply filters" onPress={applyFilters} />
      </AppCard>
      {loading ? (
        <AppText accessibilityLiveRegion="polite">Loading transactions…</AppText>
      ) : error || !result ? (
        <>
          <AppText accessibilityLiveRegion="polite" color="danger">Could not load transactions.</AppText>
          <AppButton title="Try again" onPress={() => { void refetch().catch(() => undefined); }} />
        </>
      ) : result.items.length === 0 ? (
        <AppText>No matching transactions.</AppText>
      ) : (
        <>
          {result.items.map((item) => (
            <AppCard key={item.id} style={styles.content}>
              <AppText variant="title">{item.type === 'CREDIT' ? 'Credit' : 'Debit'}</AppText>
              <MoneyText amount={item.amount} currency={item.currency} variant="subtitle" />
              <AppText>{item.description}</AppText>
              <AppText color="textSecondary">{item.createdAt.slice(0, 19).replace('T', ' ')} UTC</AppText>
            </AppCard>
          ))}
          <AppText>Page {result.page} of {result.totalPages} · {result.total} transactions</AppText>
          <View style={styles.row}>
            <AppButton title="Previous" variant="outline" disabled={result.page <= 1}
              onPress={() => setSelection({ ...selection, page: result.page - 1 })} />
            <AppButton title="Next" variant="outline" disabled={result.page >= result.totalPages}
              onPress={() => setSelection({ ...selection, page: result.page + 1 })} />
          </View>
        </>
      )}
    </>
  );
}

export default function TransactionsScreen() {
  const { accountId: rawId } = useLocalSearchParams<{ accountId?: string | string[] }>();
  const accountId = typeof rawId === 'string' && rawId.length > 0 ? rawId : undefined;
  const session = useSession();

  return (
    <Screen>
      <View style={styles.content}>
        <Link href={accountId ? { pathname: '/accounts/[id]', params: { id: accountId } } : '/accounts'}
          dismissTo asChild>
          <AppButton title={accountId ? 'Back to account' : 'Back to accounts'} variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Transactions</AppText>
        {session && !session.ready ? (
          <AppText>Restoring session…</AppText>
        ) : !session?.signedIn ? (
          <>
            <AppText>Sign in to view transactions.</AppText>
            <Link href="/sign-in" asChild><AppButton title="Open session" /></Link>
          </>
        ) : accountId ? (
          <TransactionHistory key={accountId} accountId={accountId} />
        ) : (
          <AppText color="danger">Invalid account link.</AppText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  input: {
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    padding: spacing.md,
  },
});
