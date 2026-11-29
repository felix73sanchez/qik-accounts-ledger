import { Query, Resolver } from '@nestjs/graphql';

@Resolver()
export class HealthResolver {
  @Query(() => String, {
    name: 'health',
    description: 'Retorna el estado de salud del servicio',
  })
  health(): string {
    return 'OK';
  }
}