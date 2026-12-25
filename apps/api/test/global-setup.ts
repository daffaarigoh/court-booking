import pg from "pg";
import { connect, migrate } from "../src/db/client.js";
import { adminUrl, databaseName, databaseUrl, WORKERS } from "./databases.js";

/** Starts every run from empty databases. It only touches the court_<number>_test databases. */
export default async function setup() {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  for (let worker = 1; worker <= WORKERS; worker++) {
    await admin.query(`drop database if exists ${databaseName(worker)} with (force)`);
    await admin.query(`create database ${databaseName(worker)}`);
    const { db, pool } = connect(databaseUrl(worker));
    await migrate(db);
    await pool.end();
  }
  await admin.end();
}
