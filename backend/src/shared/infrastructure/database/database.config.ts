import type { DataSourceOptions } from 'typeorm';

interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}

// Construye las opciones comunes de conexión a PostgreSQL.
export function createDatabaseOptions(
  config: DatabaseConfig,
): DataSourceOptions {
  return {
    type: 'postgres',
    host: config.host,
    port: config.port,
    database: config.database,
    username: config.username,
    password: config.password,

    synchronize: false,
    logging: false,

    migrationsTableName: 'migrations',
    migrationsRun: false,
  };
}