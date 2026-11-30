import { Slot } from 'expo-router';

import { graphqlEndpoint } from '@/core/config/graphql';
import { SessionProvider } from '@/features/auth/session-provider';

export default function RootLayout() {
  if (!graphqlEndpoint) return <Slot />;

  return (
    <SessionProvider uri={graphqlEndpoint}>
      <Slot />
    </SessionProvider>
  );
}
