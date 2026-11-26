// Starts a self-contained PostgreSQL server for local development.
// Data is kept in ./.pgdata so it survives restarts. Stop with Ctrl+C.
//
// This is only a convenience for development. In production, point DATABASE_URL
// at a real PostgreSQL server instead.
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import path from "node:path";

const PORT = 54329;
const DB_NAME = "kamanzi_trade";
const dataDir = path.resolve(".pgdata");
const isFresh = !fs.existsSync(path.join(dataDir, "PG_VERSION"));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: true,
  onLog: () => {},
  onError: (e) => console.error(String(e)),
});

if (isFresh) {
  console.log("Creating a new development database in .pgdata ...");
  await pg.initialise();
}
await pg.start();
if (isFresh) await pg.createDatabase(DB_NAME);

console.log(`\nPostgreSQL is running on port ${PORT}`);
console.log(`DATABASE_URL="postgresql://postgres:postgres@localhost:${PORT}/${DB_NAME}?schema=public"`);
console.log("Leave this window open. Press Ctrl+C to stop the database.\n");

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  try {
    await pg.stop();
  } finally {
    process.exit(0);
  }
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("SIGBREAK", stop);
setInterval(() => {}, 1 << 30);
