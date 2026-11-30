import { ApolloClient, gql, HttpLink, InMemoryCache, type TypedDocumentNode } from '@apollo/client';

import { SetContextLink } from '@apollo/client/link/context';

interface BackendHealthData {
  health: string;
}

const document: TypedDocumentNode<BackendHealthData, Record<string, never>> = gql`
  query BackendHealth {
    health
  }
`;

export const healthQuery = {
  query: document,
  fetchPolicy: 'no-cache',
  context: { anonymous: true },
} as const;

export interface LoginInput {
  email: string;
  password: string;
}

interface LoginData {
  login: { accessToken: string; tokenType: string };
}

const loginDocument: TypedDocumentNode<LoginData, { input: LoginInput }> = gql`
  mutation SignIn($input: LoginInput!) {
    login(input: $input) {
      accessToken
      tokenType
    }
  }
`;

export const loginMutation = {
  mutation: loginDocument,
  fetchPolicy: 'no-cache',
  context: { anonymous: true },
} as const;

export function createGraphqlClient(uri: string, fetcher?: typeof fetch, accessToken?: string) {
  const httpLink = new HttpLink({ uri, credentials: 'omit', fetch: fetcher });
  const link = accessToken
    ? new SetContextLink(({ anonymous, headers }) => anonymous ? {} : {
        headers: { ...headers, authorization: `Bearer ${accessToken}` },
      }).concat(httpLink)
    : httpLink;

  return new ApolloClient({ cache: new InMemoryCache(), link });
}
