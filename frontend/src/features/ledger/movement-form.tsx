import { useMutation } from '@apollo/client/react';
import { uuid } from 'expo';
import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import {
  createMovementAttempt, registerMovement, startingRejection, type MovementAttempt, type MovementType,
} from '@/features/ledger/movements';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { MoneyText } from '@/shared/components/money-text';
import { colors, radius, spacing } from '@/shared/theme';
import type { Currency } from '@/shared/types/currency.js';

const types = [
  { value: 'CREDIT', title: 'Credit' },
  { value: 'DEBIT', title: 'Debit' },
] as const;

export function MovementForm({ accountId, currency, refreshBalance }: {
  accountId: string;
  currency: Currency;
  refreshBalance(): Promise<unknown>;
}) {
  const [type, setType] = useState<MovementType>('CREDIT');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [attempt, setAttempt] = useState<MovementAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ balanceAfter: string; refreshed: boolean } | null>(null);
  const pending = useRef(false);
  const [send] = useMutation(registerMovement.mutation, { fetchPolicy: registerMovement.fetchPolicy });
  const locked = busy || attempt !== null;

  async function submit() {
    if (pending.current) return;

    let input: MovementAttempt | null;
    try {
      input = attempt ?? createMovementAttempt({ accountId, currency, type, amount, description }, uuid.v4);
    } catch {
      setError('Could not generate a secure transaction identifier. Use localhost or HTTPS on web.');
      return;
    }
    if (!input) {
      setError('Enter a positive amount (up to two decimal places) and a description.');
      return;
    }

    pending.current = true;
    setBusy(true);
    setAttempt(input);
    setError(null);
    setResult(null);
    try {
      const response = await send({ variables: { input } });
      const movement = response.data?.registerTransaction;
      if (!movement) throw new Error('No se recibió el movimiento confirmado.');

      setAttempt(null);
      setAmount('');
      setDescription('');
      const refreshed = await refreshBalance().then(() => true, () => false);
      setResult({ balanceAfter: movement.balanceAfter, refreshed });
    } catch (failure) {
      const rejected = attempt ? undefined : startingRejection(failure);
      if (rejected) setAttempt(null);
      setError(rejected ?? 'Outcome not confirmed. Retry this same movement before leaving this screen.');
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  return (
    <AppCard style={styles.content}>
      <AppText variant="title">Credit or debit</AppText>
      <View style={styles.options}>
        {types.map(({ value, title }) => (
          <AppButton key={value} title={title} variant={type === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: type === value }} disabled={locked}
            onPress={() => setType(value)} />
        ))}
      </View>
      <AppText>Amount ({currency})</AppText>
      <TextInput
        accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0.00"
        placeholderTextColor={colors.textSecondary} value={amount} onChangeText={setAmount}
        editable={!locked} maxLength={20} style={styles.input}
      />
      <AppText>Description</AppText>
      <TextInput
        accessibilityLabel="Description" placeholder="Movement description"
        placeholderTextColor={colors.textSecondary} value={description} onChangeText={setDescription}
        editable={!locked} maxLength={255} style={styles.input}
      />
      {error && <AppText accessibilityLiveRegion="polite" color="danger">{error}</AppText>}
      {result && (
        <View>
          <AppText accessibilityLiveRegion="polite" color="success">
            Movement confirmed. Balance after this movement:
          </AppText>
          <MoneyText amount={result.balanceAfter} currency={currency} />
          {!result.refreshed && <AppText>Could not refresh the current balance.</AppText>}
        </View>
      )}
      <AppButton title={attempt ? 'Retry same movement' : 'Register movement'}
        loading={busy} onPress={submit} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  input: {
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    padding: spacing.md,
  },
});
