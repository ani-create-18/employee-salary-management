import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, "employees.db");

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");

// 1. Create schema & load seed data
db.exec(readFileSync(join(__dirname, "01_schema.sql"), "utf8"));
db.exec(readFileSync(join(__dirname, "02_seed_data.sql"), "utf8"));
console.log("Schema created and sample data loaded into employees.db\n");

// 2. Execute each statement in 03_queries.sql
const rawQueries = readFileSync(join(__dirname, "03_queries.sql"), "utf8");
const cleaned = rawQueries
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

const statements = cleaned
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);

statements.forEach((sql, idx) => {
  const upper = sql.toUpperCase();
  console.log(`--- Statement ${idx + 1} ---`);
  if (upper.startsWith("SELECT") || upper.startsWith("WITH")) {
    const rows = db.prepare(sql).all();
    console.table(rows);
  } else {
    db.exec(`${sql};`);
    console.log("Executed successfully.\n");
  }
});

db.close();
