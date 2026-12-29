import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { databasePool } from "../db";

export async function usageDatabase() {
  const previous=process.env.DATABASE_URL, poolMax=process.env.DATABASE_POOL_MAX;
  const db=await PGlite.create();
  const socket=new PGLiteSocketServer({db,host:"127.0.0.1",port:55440});
  await db.exec('CREATE TABLE rate_limits (key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL)');
  await socket.start();
  process.env.DATABASE_URL="postgres://postgres:postgres@127.0.0.1:55440/postgres";
  process.env.DATABASE_POOL_MAX="1";
  return async ()=>{
    await databasePool().end();
    await socket.stop();
    await db.close();
    if(previous===undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL=previous;
    if(poolMax===undefined) delete process.env.DATABASE_POOL_MAX; else process.env.DATABASE_POOL_MAX=poolMax;
  };
}
