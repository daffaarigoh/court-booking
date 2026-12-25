import { config } from "../config.js";
import { connect, migrate } from "./client.js";

const { db, pool } = connect(config.databaseUrl);
await migrate(db);
await pool.end();
console.log("Database is up to date.");
