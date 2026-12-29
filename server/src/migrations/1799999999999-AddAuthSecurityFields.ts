import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAuthSecurityFields1799999999999 implements MigrationInterface {
  name = "AddAuthSecurityFields1799999999999";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "emailVerified" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "tokenVersion" integer NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "passwordResetTokenHash" character varying,
      ADD COLUMN IF NOT EXISTS "passwordResetExpiresAt" TIMESTAMP
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "passwordResetExpiresAt",
      DROP COLUMN IF EXISTS "passwordResetTokenHash",
      DROP COLUMN IF EXISTS "tokenVersion",
      DROP COLUMN IF EXISTS "emailVerified"
    `);
  }
}