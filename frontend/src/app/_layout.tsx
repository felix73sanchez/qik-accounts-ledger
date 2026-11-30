import { ApolloProvider } from '@apollo/client/react';
import { Slot } from 'expo-router';

import { graphqlEndpoint } from '@/core/config/graphql';
import { createGraphqlClient } from '@/core/graphql/client';

const client = graphqlEndpoint ? createGraphqlClient(graphqlEndpoint) : undefined;

export default function RootLayout() {
  if (!client) {
    return <Slot />;
  }

  return (
    <ApolloProvider client={client}>
      <Slot />
    </ApolloProvider>
  );
}
