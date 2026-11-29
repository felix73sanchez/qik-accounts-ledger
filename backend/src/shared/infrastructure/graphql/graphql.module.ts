import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { join } from 'node:path';
import { graphqlOperationPolicy } from './graphql-operation-policy.js';
import { formatGraphqlError } from './graphql-error-format.js';
import type { GraphQLContext } from './types/graphql-context.type.js';
import { HealthResolver } from '../../presentation/graphql/health.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,

      imports: [ConfigModule],

      inject: [ConfigService],

      useFactory: (configService: ConfigService): ApolloDriverConfig => {
        const environment = configService.get<string>('NODE_ENV');
        const isDevelopment = environment === 'development';

        return {
          driver: ApolloDriver,

          path: '/graphql',

          autoSchemaFile:
            environment === 'test' ? true : join(process.cwd(), 'schema.gql'),

          sortSchema: true,
          autoTransformHttpErrors: false,
          csrfPrevention: true,
          parseOptions: { maxTokens: 1000 },
          maxRecursiveSelections: isDevelopment ? 1000 : 250,
          plugins: [graphqlOperationPolicy(isDevelopment)],
          formatError: formatGraphqlError,

          graphiql: isDevelopment,

          introspection: isDevelopment,

          includeStacktraceInErrorResponses: false,

          context: ({ req, res }: GraphQLContext): GraphQLContext => ({
            req,
            res,
          }),
        };
      },
    }),
  ],

  providers: [HealthResolver],
})
export class GraphqlApiModule {}
