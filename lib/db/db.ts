import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres/neon-http';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    'DATABASE_URL is not set. Add a Neon Postgres connection string to your .env file.'
  );
}

export const db = drizzle(connectionString);
