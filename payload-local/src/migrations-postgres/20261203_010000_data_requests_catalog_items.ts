import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Migración para Postgres (Neon) escrita a mano, siguiendo el patrón de la
// inicial (src/migrations-postgres/20261119_190020_initial.ts): mismas
// colecciones y mismos índices, traducidos al DDL que genera el adaptador de
// Postgres de Payload 3.94 (ids `serial`, timestamps `timestamp(3) with time
// zone`, campos select como tipos ENUM `enum_<tabla>_<campo>`).
// Agrega las dos colecciones nuevas de la Práctica 5:
// - DataRequests (RF-15): solicitudes de corrección/eliminación de datos
//   personales (P-10 "Mis datos", P-11 "Solicitudes de datos").
// - CatalogItems (P-07): catálogos editables (servicio, profesional,
//   consultorio, política).
// También agrega las columnas `data_requests_id` y `catalog_items_id` a
// `payload_locked_documents_rels` (Payload las usa para los documentos
// bloqueados de cada colección).
// El CLI `payload migrate:create` no corre en Node 24 (bug de undici /
// CacheStorage, igual que `generate:importmap`), por eso se escribe a mano.
// Verificado contra un Postgres 16 local: el esquema que crea esta migración
// coincide con el que empuja el servidor de Payload en modo desarrollo
// (mismos tipos ENUM, mismas columnas, mismos índices y FKs).
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_catalog_items_type" AS ENUM('servicio', 'profesional', 'consultorio', 'política');
  `);
  await db.execute(sql`
    CREATE TYPE "public"."enum_catalog_items_status" AS ENUM('activo', 'inactivo');
  `);
  await db.execute(sql`
    CREATE TYPE "public"."enum_data_requests_type" AS ENUM('corrección', 'eliminación');
  `);
  await db.execute(sql`
    CREATE TYPE "public"."enum_data_requests_status" AS ENUM('pendiente', 'en revisión', 'resuelta', 'rechazada');
  `);
  await db.execute(sql`
    CREATE TABLE "catalog_items" (
    	"id" serial PRIMARY KEY NOT NULL,
    	"type" "public"."enum_catalog_items_type" NOT NULL,
    	"name" text NOT NULL,
    	"detail1" text,
    	"detail2" text,
    	"status" "public"."enum_catalog_items_status" DEFAULT 'activo' NOT NULL,
    	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE INDEX "catalog_items_updated_at_idx" ON "catalog_items" ("updated_at");
  `);
  await db.execute(sql`
    CREATE INDEX "catalog_items_created_at_idx" ON "catalog_items" ("created_at");
  `);
  await db.execute(sql`
    CREATE TABLE "data_requests" (
    	"id" serial PRIMARY KEY NOT NULL,
    	"requester_name" text NOT NULL,
    	"requester_username" text NOT NULL,
    	"requester_id" text,
    	"type" "public"."enum_data_requests_type" NOT NULL,
    	"detail" text NOT NULL,
    	"status" "public"."enum_data_requests_status" DEFAULT 'pendiente' NOT NULL,
    	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE INDEX "data_requests_updated_at_idx" ON "data_requests" ("updated_at");
  `);
  await db.execute(sql`
    CREATE INDEX "data_requests_created_at_idx" ON "data_requests" ("created_at");
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "data_requests_id" integer;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "catalog_items_id" integer;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_data_requests_fk" FOREIGN KEY ("data_requests_id") REFERENCES "data_requests"("id") ON UPDATE no action ON DELETE cascade;
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_catalog_items_fk" FOREIGN KEY ("catalog_items_id") REFERENCES "catalog_items"("id") ON UPDATE no action ON DELETE cascade;
  `);
  await db.execute(sql`
    CREATE INDEX "payload_locked_documents_rels_data_requests_id_idx" ON "payload_locked_documents_rels" ("data_requests_id");
  `);
  await db.execute(sql`
    CREATE INDEX "payload_locked_documents_rels_catalog_items_id_idx" ON "payload_locked_documents_rels" ("catalog_items_id");
  `);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX "payload_locked_documents_rels_catalog_items_id_idx";
  `);
  await db.execute(sql`
    DROP INDEX "payload_locked_documents_rels_data_requests_id_idx";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_catalog_items_fk";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_data_requests_fk";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "catalog_items_id";
  `);
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "data_requests_id";
  `);
  await db.execute(sql`
    DROP TABLE "data_requests";
  `);
  await db.execute(sql`
    DROP TABLE "catalog_items";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_data_requests_status";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_data_requests_type";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_catalog_items_status";
  `);
  await db.execute(sql`
    DROP TYPE "public"."enum_catalog_items_type";
  `);
}
