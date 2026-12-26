import type { drizzle } from 'drizzle-orm/expo-sqlite';
import type * as schema from './schema';

/**
 * Web stub for database.ts.
 * On Web, all persistence is routed through `webCryptoStorage` (Encrypted IndexedDB),
 * avoiding `expo-sqlite` synchronous native calls at module load time.
 */
export const db = null as unknown as ReturnType<typeof drizzle<typeof schema>>;
