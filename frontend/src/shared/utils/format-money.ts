import type { Currency } from '@/shared/types/currency.js';

const currencySymbols: Record<Currency, string> = {
  DOP: 'RD$',
  USD: 'US$',
};

export function formatMoney(
  amount: string | bigint,
  currency: Currency,
): string {
  if (
    typeof amount === 'string' &&
    !/^-?\d+$/.test(amount)
  ) {
    throw new Error(
      'El importe monetario no es válido',
    );
  }

  const value =
    typeof amount === 'bigint'
      ? amount
      : BigInt(amount);

  const isNegative = value < 0n;

  const absoluteValue =
    isNegative ? -value : value;

  // Separa las unidades mayores y los centavos.
  const whole = absoluteValue / 100n;

  const fraction = absoluteValue % 100n;

  // Agrupa los miles sin convertir a number.
  const formattedWhole = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const formattedFraction = fraction
    .toString()
    .padStart(2, '0');

  const sign = isNegative ? '-' : '';

  return (
    `${sign}${currencySymbols[currency]} ` +
    `${formattedWhole}.${formattedFraction}`
  );
}