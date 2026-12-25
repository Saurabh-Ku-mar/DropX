import {InMemoryUpiRepository} from './memoryRepo.ts';
import {PostgresUpiRepository} from './postgresRepo.ts';
import {ProviderRegistry} from './providers.ts';
import type {UpiRepository} from './repository.ts';

export interface UpiModuleContext {
  repo: UpiRepository;
  registry: ProviderRegistry;
}

export function createUpiModule(): UpiModuleContext {
  const dbUrl = (process.env.NEON_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  const registry = new ProviderRegistry();

  if (dbUrl) {
    console.log('[DropX UPI] Storage mode: Neon PostgreSQL (lazy pool, parameterized SQL)');
    return {
      repo: new PostgresUpiRepository(dbUrl),
      registry,
    };
  }

  console.log(
    '[DropX UPI] Storage mode: test_memory (NEON_DATABASE_URL not set — preview & test mode only)'
  );
  return {
    repo: new InMemoryUpiRepository(),
    registry,
  };
}

export {registerUpiRoutes} from './routes.ts';
