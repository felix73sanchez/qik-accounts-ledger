import { ApolloClient, gql, HttpLink, InMemoryCache, type TypedDocumentNode } from '@apollo/client';

interface BackendHealthData {
  health: string;
}

const document: TypedDocumentNode<BackendHealthData, Record<string, never>> = gql`
  query BackendHealth {
    health
  }
`;

export const healthQuery = { query: document, fetchPolicy: 'no-cache' } as const;

export function createGraphqlClient(uri: string, fetcher?: typeof fetch) {
  return new ApolloClient({
    cache: new InMemoryCache(),
    link: new HttpLink({ uri, credentials: 'omit', fetch: fetcher }),
  });
}
