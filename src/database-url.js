import { fileURLToPath } from 'node:url';

// The CLI, adapter and seed resolve the same absolute SQLite file from any directory.
export const databaseUrl = process.env.DATABASE_URL ??
  'file:' + fileURLToPath(new URL('../prisma/switchyard.db', import.meta.url));
