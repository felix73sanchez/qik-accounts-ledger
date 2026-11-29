import type { ApolloServerPlugin } from '@apollo/server';
import {
  GraphQLError,
  Kind,
  type DocumentNode,
  type OperationDefinitionNode,
  type SelectionNode,
  type FragmentDefinitionNode,
} from 'graphql';

import type { GraphQLContext } from './types/graphql-context.type.js';

const fieldCosts = new Map([
  ['accounts', 25],
  ['transactions', 20],
  ['balanceSummary', 15],
  ['registerTransaction', 20],
  ['login', 20],
]);
const maxComplexity = 200;
const maxDepth = 8;
const maxOrigins = 10_000;

function complexityError(): GraphQLError {
  return new GraphQLError('La consulta GraphQL excede el límite permitido', {
    extensions: { code: 'QUERY_TOO_COMPLEX', http: { status: 400 } },
  });
}

export function analyzeOperation(
  document: DocumentNode,
  operation: OperationDefinitionNode,
  development = false,
): { logins: number } {
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const definition of document.definitions) {
    if (definition.kind === Kind.FRAGMENT_DEFINITION)
      fragments.set(definition.name.value, definition);
  }
  const pending: { selection: SelectionNode; depth: number }[] =
    operation.selectionSet.selections.map((selection) => ({
      selection,
      depth: 1,
    }));
  // La consulta estándar de GraphiQL necesita más profundidad que una consulta de negocio.
  const introspection =
    development &&
    operation.operation === 'query' &&
    operation.selectionSet.selections.every(
      (node) =>
        node.kind === Kind.FIELD &&
        ['__schema', '__type'].includes(node.name.value),
    );
  const complexityLimit = introspection ? 1000 : maxComplexity;
  const depthLimit = introspection ? 16 : maxDepth;
  let work = 0;
  let logins = 0;
  while (pending.length) {
    const node = pending.pop();
    if (!node) break;
    const { selection, depth } = node;
    work +=
      selection.kind === Kind.FIELD
        ? (fieldCosts.get(selection.name.value) ?? 1)
        : 1;
    if (work > complexityLimit || depth > depthLimit) throw complexityError();

    if (selection.kind === Kind.FIELD) {
      if (
        depth === 1 &&
        operation.operation === 'mutation' &&
        selection.name.value === 'login'
      )
        logins++;
      for (const child of selection.selectionSet?.selections ?? [])
        pending.push({ selection: child, depth: depth + 1 });
    } else {
      const set =
        selection.kind === Kind.INLINE_FRAGMENT
          ? selection.selectionSet
          : fragments.get(selection.name.value)?.selectionSet;
      for (const child of set?.selections ?? [])
        pending.push({ selection: child, depth });
    }
  }
  return { logins };
}

export class LoginRateLimit {
  private readonly buckets = new Map<
    string,
    { attempts: number; expiresAt: number }
  >();
  private nextSweep = 0;

  constructor(
    private readonly maxAttempts = 10,
    private readonly windowMs = 60_000,
  ) {}

  allow(origin: string, attempts: number, now = Date.now()): boolean {
    if (now >= this.nextSweep) {
      for (const [key, data] of this.buckets) {
        if (data.expiresAt <= now) this.buckets.delete(key);
      }
      this.nextSweep = now + this.windowMs;
    }
    if (attempts > this.maxAttempts) return false;
    const prior = this.buckets.get(origin);
    const current = prior && prior.expiresAt > now ? prior : undefined;
    if (!prior && this.buckets.size >= maxOrigins) return false;
    if ((current?.attempts ?? 0) + attempts > this.maxAttempts) return false;
    this.buckets.set(origin, {
      attempts: (current?.attempts ?? 0) + attempts,
      expiresAt: current?.expiresAt ?? now + this.windowMs,
    });
    return true;
  }
}

export function graphqlOperationPolicy(
  development: boolean,
): ApolloServerPlugin<GraphQLContext> {
  const loginLimit = new LoginRateLimit();
  return {
    async requestDidStart() {
      return {
        async didResolveOperation({ document, operation, contextValue }) {
          if (!operation) return;
          const { logins } = analyzeOperation(document, operation, development);
          // No se confía en X-Forwarded-For sin un proxy configurado explícitamente.
          const origin =
            contextValue.req?.ip ??
            contextValue.req?.socket.remoteAddress ??
            'unknown';
          if (logins && !loginLimit.allow(origin, logins)) {
            throw new GraphQLError('Demasiados intentos de inicio de sesión', {
              extensions: { code: 'RATE_LIMITED', http: { status: 429 } },
            });
          }
        },
      };
    },
  };
}
