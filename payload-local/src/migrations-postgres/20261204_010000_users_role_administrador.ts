import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Migración para Postgres (Neon) escrita a mano, siguiendo el patrón de las
// migraciones anteriores (20261119_190020_initial y
// 20261204_000000_account_requests_app_config).
// Agrega el valor 'Administrador' al ENUM existente `enum_users_role` de la
// tabla `users`. El código de la colección Users
// (payload-local/src/collections.ts) ya lista 6 roles, incluido
// 'Administrador', pero la migración inicial creó el ENUM solo con los 5
// valores originales ('Paciente', 'Recepción', 'Profesional', 'Coordinación',
// 'TI'); sin este ALTER, Postgres rechaza insertar un usuario con rol
// 'Administrador' y Payload devuelve un error genérico ("Something went
// wrong"), como se verificó en vivo: crear un usuario Paciente funciona y
// crear uno Administrador falla.
// El CLI `payload migrate:create` no corre en Node 24 (bug de undici /
// CacheStorage), por eso se escribe a mano.
// Nota: ALTER TYPE ... ADD VALUE no permite usar el valor nuevo dentro de la
// misma transacción (Postgres 12+); esta migración solo agrega el valor y no
// inserta ningún usuario, así que es segura dentro de la transacción de
// migración de Payload.
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TYPE "public"."enum_users_role" ADD VALUE 'Administrador';
  `);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // No-op intencional: Postgres no permite eliminar un solo valor de un ENUM
  // (habría que recrear el tipo y reescribir la columna `role` de `users`).
  // El valor 'Administrador' queda en el ENUM aunque se revierta esta
  // migración; no afecta a los 5 roles originales.
}
