import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';

export default function HomeScreen() {
  return (
    <Screen>
      <AppCard>
        <AppText accessibilityRole="header" variant="heading">
          Qik Accounts & Ledger
        </AppText>
        <AppText color="textSecondary">Accounts and transaction history</AppText>
      </AppCard>
    </Screen>
  );
}
