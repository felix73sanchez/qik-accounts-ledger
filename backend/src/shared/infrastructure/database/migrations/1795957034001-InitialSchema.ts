import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1795957034001 implements MigrationInterface {
    name = 'InitialSchema1795957034001'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."account_type" AS ENUM('SAVINGS', 'CHECKING')`);
        await queryRunner.query(`CREATE TYPE "public"."account_status" AS ENUM('ACTIVE', 'BLOCKED', 'CLOSED')`);
        await queryRunner.query(`CREATE TYPE "public"."currency" AS ENUM('DOP', 'USD')`);
        await queryRunner.query(`CREATE TABLE "accounts" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "account_number" character varying(20) NOT NULL, "type" "public"."account_type" NOT NULL, "status" "public"."account_status" NOT NULL, "currency" "public"."currency" NOT NULL, "balance" bigint NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_ffd1ae96513bfb2c6eada0f7d31" UNIQUE ("account_number"), CONSTRAINT "chk_accounts_balance" CHECK ("balance" >= 0), CONSTRAINT "PK_5a7a02c20412299d198e097a8fe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_accounts_user_id" ON "accounts"  ("user_id") `);
        await queryRunner.query(`CREATE TYPE "public"."transaction_type" AS ENUM('CREDIT', 'DEBIT')`);
        await queryRunner.query(`CREATE TABLE "transactions" ("id" uuid NOT NULL, "account_id" uuid NOT NULL, "type" "public"."transaction_type" NOT NULL, "currency" "public"."currency" NOT NULL, "amount" bigint NOT NULL, "balance_before" bigint NOT NULL, "balance_after" bigint NOT NULL, "description" character varying(255) NOT NULL, "reference" character varying(100), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "chk_transactions_balance_consistency" CHECK ((
    ("type" = 'CREDIT' AND
      "balance_after" = "balance_before" + "amount")
    OR
    ("type" = 'DEBIT' AND
      "balance_after" = "balance_before" - "amount")
  )), CONSTRAINT "chk_transactions_balance_after" CHECK ("balance_after" >= 0), CONSTRAINT "chk_transactions_balance_before" CHECK ("balance_before" >= 0), CONSTRAINT "chk_transactions_amount" CHECK ("amount" > 0), CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_transactions_account_type_date" ON "transactions"  ("account_id", "type", "created_at") `);
        await queryRunner.query(`CREATE INDEX "idx_transactions_account_date" ON "transactions"  ("account_id", "created_at") `);
        await queryRunner.query(`ALTER TABLE "transactions" ADD CONSTRAINT "FK_49c0d6e8ba4bfb5582000d851f0" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_49c0d6e8ba4bfb5582000d851f0"`);
        await queryRunner.query(`DROP INDEX "public"."idx_transactions_account_date"`);
        await queryRunner.query(`DROP INDEX "public"."idx_transactions_account_type_date"`);
        await queryRunner.query(`DROP TABLE "transactions"`);
        await queryRunner.query(`DROP TYPE "public"."currency"`);
        await queryRunner.query(`DROP TYPE "public"."transaction_type"`);
        await queryRunner.query(`DROP INDEX "public"."idx_accounts_user_id"`);
        await queryRunner.query(`DROP TABLE "accounts"`);
        await queryRunner.query(`DROP TYPE "public"."currency"`);
        await queryRunner.query(`DROP TYPE "public"."account_status"`);
        await queryRunner.query(`DROP TYPE "public"."account_type"`);
    }

}
