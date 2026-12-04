import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Migración para Postgres (Neon) escrita a mano, siguiendo el patrón de la
// inicial (src/migrations-postgres/20261119_190020_initial.ts) y de la
// 20261203_010000_data_requests_catalog_items.ts: mismas colecciones y mismos
// índices, traducidos al DDL que genera el adaptador de Postgres de Payload
// 3.94 (ids `serial`, timestamps `timestamp(3) with time zone`, campos select
// como tipos ENUM `enum_<tabla>_<campo>`, campos únicos con UNIQUE INDEX).
// Agrega las dos colecciones nuevas de cuentas de equipo y aprobación:
// - AccountRequests: solicitudes de creación de cuentas de personal
//   (Recepción, Profesional, Coordinación, TI); el Paciente se crea directo.
//   P-12 "Solicitudes de cuentas" las aprueba o rechaza Coordinación.
// - AppConfig: configuración de la app (un solo documento); guarda el correo
//   del encargado de aprobar las solicitudes de cuentas.
// También agrega las columnas `account_requests_id` y `app_config_id` a
// `payload_locked_documents_rels` (Payload las usa para los documentos
// bloqueados de cada colección).
// El CLI `payload migrate:create` no corre en Node 24 (bug de undici /
// CacheStorage), por eso se escribe a mano.
// Verificado contra un Postgres 16 local: el esquema que crea esta migración
// coincide con el que empuja el servidor de Payload en modo desarrollo
// (mismos tipos ENUM, mismas columnas, mismos índices y FKs; solo cambia
// `text` por `character varying` en los campos de texto, que en Postgres es
// funcionalmente idéntico).
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_account_requests_rol" AS ENUM('Recepción', 'Profesional', 'Coordinación', 'TI');
  `);
  await db.execute(sql`
    CREATE TYPE "public"."enum_account_requests_estado" AS ENUM('pendiente', 'aprobada', 'rechazada');
  `);
  await db.execute(sql`
    CREATE TABLE "account_requests" (
    	"id" serial PRIMARY KEY NOT NULL,
    	"nombre" text NOT NULL,
    	"correo" text NOT NULL,
    	"telefono" text NOT NULL,
    	"usuario" text NOT NULL,
    	"rol" "public"."enum_account_requests_rol" NOT NULL,
    	"estado" "public"."enum_account_requests_estado" DEFAULT 'pendiente' NOT NULL,
    	"contrasena" text NOT NULL,
    	"matricula" text,
    	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE INDEX "account_requests_updated_at_idx" ON "account_requests" ("updated_at");
  `);
  await db.execute(sql`
    CREATE INDEX "account_requests_created_at_idx" ON "account_requests" ("created_at");
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX "account_requests_usuario_idx" ON "account_requests" ("usuario");
  `);
  await db.execute(sql`
    CREATE TABLE "app_config" (
    	"id" serial PRIMARY KEY NOT NULL,
    	"approver_email" text DEFAULT 'goldenfreddy349@gmail.com' NOT NULL,
    	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE INDEX "app_config_updated_at_idx" ON "app_config" ("updated_at");
  `);
  await db.execute(sql`
    CREATE INDEX "app_config_created_at_idx" ON "app_config" ("created_at");
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "account_requests_id" integer;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "app_config_id" integer;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_account_requests_fk" FOREIGN KEY ("account_requests_id") REFERENCES "account_requests"("id") ON UPDATE no action ON DELETE cascade;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_app_config_fk" FOREIGN KEY ("app_config_id") REFERENCES "app_config"("id") ON UPDATE no action ON DELETE cascade;
  `);
  await db.execute(sql`
    CREATE INDEX "payload_locked_documents_rels_account_requests_id_idx" ON "payload_locked_documents_rels" ("account_requests_id");
  `);
  await db.execute(sql`
    CREATE INDEX "payload_locked_documents_rels_app_config_id_idx" ON "payload_locked_documents_rels" ("app_config_id");
  `);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX "payload_locked_documents_rels_app_config_id_idx";
  `);
  await db.execute(sql`
    DROP INDEX "payload_locked_documents_rels_account_requests_id_idx";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_app_config_fk";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_account_requests_fk";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "app_config_id";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "account_requests_id";
  `);
  await db.execute(sql`
    DROP TABLE "app_config";
  `);
  await db.execute(sql`
    DROP TABLE "account_requests";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_account_requests_estado";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_account_requests_rol";
  `);
}
