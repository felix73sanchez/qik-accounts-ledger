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
  { value: 'ALL', label: 'Todos' },
  { value: 'CREDIT', label: 'Créditos' },
  { value: 'DEBIT', label: 'Débitos' },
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
        <AppText variant="title">Filtros</AppText>
        <View style={styles.row}>
          {types.map(({ value, label }) => (
            <AppButton key={value} title={label} variant={type === value ? 'primary' : 'outline'}
              accessibilityState={{ selected: type === value }} onPress={() => setType(value)} />
          ))}
        </View>
        <AppText>Fechas en UTC (AAAA-MM-DD)</AppText>
        <TextInput accessibilityLabel="Fecha de inicio" placeholder="Desde (opcional)"
          placeholderTextColor={colors.textSecondary} value={from} onChangeText={setFrom}
          autoCorrect={false} maxLength={10} style={styles.input} />
        <TextInput accessibilityLabel="Fecha de fin" placeholder="Hasta (opcional)"
          placeholderTextColor={colors.textSecondary} value={to} onChangeText={setTo}
          autoCorrect={false} maxLength={10} style={styles.input} />
        {badDates && <AppText accessibilityLiveRegion="polite" color="danger">
          Ingresa fechas válidas. La fecha de inicio no puede ser posterior a la de fin.
        </AppText>}
        <AppButton title="Aplicar filtros" onPress={applyFilters} />
      </AppCard>
      {loading ? (
        <AppText accessibilityLiveRegion="polite">Cargando movimientos…</AppText>
      ) : error || !result ? (
        <>
          <AppText accessibilityLiveRegion="polite" color="danger">No se pudieron cargar los movimientos.</AppText>
          <AppButton title="Reintentar" onPress={() => { void refetch().catch(() => undefined); }} />
        </>
      ) : result.items.length === 0 ? (
        <AppText>No hay movimientos que coincidan con los filtros.</AppText>
      ) : (
        <>
          {result.items.map((item) => (
            <AppCard key={item.id} style={styles.content}>
              <AppText variant="title">{item.type === 'CREDIT' ? 'Crédito' : 'Débito'}</AppText>
              <MoneyText amount={item.amount} currency={item.currency} variant="subtitle" />
              <AppText>{item.description}</AppText>
              <AppText color="textSecondary">{item.createdAt.slice(0, 19).replace('T', ' ')} UTC</AppText>
            </AppCard>
          ))}
          <AppText>Página {result.page} de {result.totalPages} · {result.total} movimientos</AppText>
          <View style={styles.row}>
            <AppButton title="Anterior" variant="outline" disabled={result.page <= 1}
              onPress={() => setSelection({ ...selection, page: result.page - 1 })} />
            <AppButton title="Siguiente" variant="outline" disabled={result.page >= result.totalPages}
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
          <AppButton title={accountId ? 'Volver a la cuenta' : 'Volver a cuentas'} variant="outline" />
        </Link>
        <AppText accessibilityRole="header" variant="heading">Movimientos</AppText>
        {session && !session.ready ? (
          <AppText>Restaurando sesión…</AppText>
        ) : !session?.signedIn ? (
          <>
            <AppText>Inicia sesión para ver los movimientos.</AppText>
            <Link href="/sign-in" asChild><AppButton title="Iniciar sesión" /></Link>
          </>
        ) : accountId ? (
          <TransactionHistory key={accountId} accountId={accountId} />
        ) : (
          <AppText color="danger">El enlace de la cuenta no es válido.</AppText>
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
