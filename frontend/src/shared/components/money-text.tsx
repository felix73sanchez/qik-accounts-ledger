import type { ComponentProps } from 'react';

import { AppText } from '@/shared/components/app-text';
import type { Currency } from '@/shared/types/currency.js';
import { formatMoney } from '@/shared/utils/format-money';

type MoneyTextProps = Omit<ComponentProps<typeof AppText>, 'children'> & {
  amount: string | bigint;
  currency: Currency;
};

export function MoneyText({ amount, currency, ...props }: MoneyTextProps) {
  return <AppText {...props}>{formatMoney(amount, currency)}</AppText>;
}
