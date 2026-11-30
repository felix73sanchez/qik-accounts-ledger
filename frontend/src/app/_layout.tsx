import { Stack } from 'expo-router';

import { graphqlEndpoint } from '@/core/config/graphql';
import { SessionProvider } from '@/features/auth/session-provider';

export default function RootLayout() {
  const routes = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'Home' }} />
      <Stack.Screen name="sign-in" options={{ title: 'Session' }} />
      <Stack.Screen name="accounts/index" options={{ title: 'Accounts' }} />
    </Stack>
  );

  return graphqlEndpoint
    ? <SessionProvider uri={graphqlEndpoint}>{routes}</SessionProvider>
    : routes;
}
