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
  { value: 'CREDIT', title: 'Crédito' },
  { value: 'DEBIT', title: 'Débito' },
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
      setError('No se pudo generar el identificador. En web, usa localhost o HTTPS.');
      return;
    }
    if (!input) {
      setError('Ingresa un importe positivo de hasta dos decimales y una descripción.');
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
      setError(rejected ?? 'No se pudo confirmar el resultado. Reintenta el mismo movimiento antes de salir.');
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  return (
    <AppCard style={styles.content}>
      <AppText variant="title">Registrar un movimiento</AppText>
      <View style={styles.options}>
        {types.map(({ value, title }) => (
          <AppButton key={value} title={title} variant={type === value ? 'primary' : 'outline'}
            accessibilityState={{ selected: type === value }} disabled={locked}
            onPress={() => setType(value)} />
        ))}
      </View>
      <AppText>Importe ({currency})</AppText>
      <TextInput
        accessibilityLabel="Importe" keyboardType="decimal-pad" placeholder="0.00"
        placeholderTextColor={colors.textSecondary} value={amount} onChangeText={setAmount}
        editable={!locked} maxLength={20} style={styles.input}
      />
      <AppText>Descripción</AppText>
      <TextInput
        accessibilityLabel="Descripción" placeholder="Descripción del movimiento"
        placeholderTextColor={colors.textSecondary} value={description} onChangeText={setDescription}
        editable={!locked} maxLength={255} style={styles.input}
      />
      {error && <AppText accessibilityLiveRegion="polite" color="danger">{error}</AppText>}
      {result && (
        <View>
          <AppText accessibilityLiveRegion="polite" color="success">
            Movimiento confirmado. Saldo después de este movimiento:
          </AppText>
          <MoneyText amount={result.balanceAfter} currency={currency} />
          {!result.refreshed && <AppText>No se pudo actualizar el saldo actual.</AppText>}
        </View>
      )}
      <AppButton title={attempt ? 'Reintentar el mismo movimiento' : 'Registrar movimiento'}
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
