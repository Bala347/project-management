import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { pushSchema } from "drizzle-kit/api";
import { setDb, type Db } from "../src/db";
import * as schema from "../src/db/schema";

/** Point the data layer at a fresh in-memory Postgres with the current schema. */
export async function useTestDb() {
  const client = new PGlite();
  const instance = drizzle(client, { schema });
  const { apply } = await pushSchema(schema, instance as never);
  await apply();
  setDb(instance as unknown as Db);
  return {
    close: async () => {
      setDb(null);
      await client.close();
    },
  };
}
