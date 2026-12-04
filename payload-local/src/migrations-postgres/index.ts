import * as migration_20261119_190020_initial from './20261119_190020_initial';
import * as migration_20261203_010000_data_requests_catalog_items from './20261203_010000_data_requests_catalog_items';
import * as migration_20261204_000000_account_requests_app_config from './20261204_000000_account_requests_app_config';
import * as migration_20261204_010000_users_role_administrador from './20261204_010000_users_role_administrador';

export const migrations = [
  {
    up: migration_20261119_190020_initial.up,
    down: migration_20261119_190020_initial.down,
    name: '20261119_190020_initial'
  },
  {
    up: migration_20261203_010000_data_requests_catalog_items.up,
    down: migration_20261203_010000_data_requests_catalog_items.down,
    name: '20261203_010000_data_requests_catalog_items'
  },
  {
    up: migration_20261204_000000_account_requests_app_config.up,
    down: migration_20261204_000000_account_requests_app_config.down,
    name: '20261204_000000_account_requests_app_config'
  },
  {
    up: migration_20261204_010000_users_role_administrador.up,
    down: migration_20261204_010000_users_role_administrador.down,
    name: '20261204_010000_users_role_administrador'
  },
];
