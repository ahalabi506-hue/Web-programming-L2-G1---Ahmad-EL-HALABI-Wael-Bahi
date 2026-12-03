import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { databaseUrl } from './database-url.js';

export const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: databaseUrl }) });
