import { useQuery } from '@apollo/client/react';

import { graphqlEndpoint } from '@/core/config/graphql';
import { healthQuery } from '@/core/graphql/client';
import { SignInPanel } from '@/features/auth/sign-in-panel';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';

function BackendHealth() {
  const { loading, error, data } = useQuery(healthQuery.query, {
    fetchPolicy: healthQuery.fetchPolicy,
    context: healthQuery.context,
  });

  const status = loading
    ? 'Checking backend connection…'
    : error || data?.health !== 'OK'
      ? 'Backend unavailable'
      : 'Backend connected';

  return <AppText accessibilityLiveRegion="polite" color="textSecondary">{status}</AppText>;
}

export default function HomeScreen() {
  return (
    <Screen>
      <AppCard>
        <AppText accessibilityRole="header" variant="heading">
          Qik Accounts & Ledger
        </AppText>
        <AppText color="textSecondary">Accounts and transaction history</AppText>
        {graphqlEndpoint ? (
          <BackendHealth />
        ) : (
          <AppText color="textSecondary">Backend URL not configured</AppText>
        )}
        <SignInPanel />
      </AppCard>
    </Screen>
  );
}
