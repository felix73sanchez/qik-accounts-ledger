import { Link } from 'expo-router';

import { graphqlEndpoint } from '@/core/config/graphql';
import { SignInPanel } from '@/features/auth/sign-in-panel';
import { AppButton } from '@/shared/components/app-button';
import { AppCard } from '@/shared/components/app-card';
import { AppText } from '@/shared/components/app-text';
import { Screen } from '@/shared/components/screen';

export default function SignInScreen() {
  return (
    <Screen>
      <AppCard>
        <Link href="/" dismissTo asChild>
          <AppButton title="Back to home" variant="outline" />
        </Link>
        {graphqlEndpoint ? (
          <SignInPanel />
        ) : (
          <AppText color="textSecondary">Backend URL not configured</AppText>
        )}
      </AppCard>
    </Screen>
  );
}
