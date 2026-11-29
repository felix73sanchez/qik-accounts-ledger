import { Module } from '@nestjs/common';
import {
  ConfigModule,
  ConfigService,
} from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import {
  ApolloDriver,
  type ApolloDriverConfig,
} from '@nestjs/apollo';
import { join } from 'node:path';
import type { GraphQLContext } from './types/graphql-context.type.js';
import { HealthResolver } from '../../presentation/graphql/health.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,

      imports: [ConfigModule],

      inject: [ConfigService],

      useFactory: (
        configService: ConfigService,
      ): ApolloDriverConfig => {
        const isDevelopment =
          configService.get<string>('NODE_ENV') ===
          'development';

        return {
          driver: ApolloDriver,

          path: '/graphql',

          autoSchemaFile: join(
            process.cwd(),
            'schema.gql',
          ),

          sortSchema: true,

          graphiql: isDevelopment,

          introspection: isDevelopment,

          includeStacktraceInErrorResponses:
            isDevelopment,

          context: ({
            req,
            res,
          }: GraphQLContext): GraphQLContext => ({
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