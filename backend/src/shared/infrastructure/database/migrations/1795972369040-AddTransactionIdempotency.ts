import type {
  MigrationInterface,
  QueryRunner,
} from 'typeorm';

export class AddTransactionIdempotency1795972369040 implements MigrationInterface {

public async up(
  queryRunner: QueryRunner,
): Promise<void> {
  // Agrega inicialmente la columna como nullable.
  await queryRunner.query(`
    ALTER TABLE "transactions"
    ADD COLUMN "idempotency_key" uuid
  `);

  // Asigna una clave a los movimientos históricos.
  await queryRunner.query(`
    UPDATE "transactions"
    SET "idempotency_key" = "id"
  `);

  // Convierte la columna en obligatoria.
  await queryRunner.query(`
    ALTER TABLE "transactions"
    ALTER COLUMN "idempotency_key" SET NOT NULL
  `);

  // Garantiza la unicidad de la clave por cuenta.
  await queryRunner.query(`
    CREATE UNIQUE INDEX "uq_transactions_account_idempotency"
    ON "transactions" ("account_id", "idempotency_key")
  `);
}

public async down(
  queryRunner: QueryRunner,
): Promise<void> {
  await queryRunner.query(`
    DROP INDEX "public"."uq_transactions_account_idempotency"
  `);

  await queryRunner.query(`
    ALTER TABLE "transactions"
    DROP COLUMN "idempotency_key"
  `);
}

}
