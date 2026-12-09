# Employee & Department Management SQL Project

A clean, beginner-friendly SQL project modeling an organization's **departments**, **employees** (including manager hierarchy), and **salary history**.

## Files

- [01_schema.sql](01_schema.sql) — Defines `departments`, `employees`, and `salaries` tables with primary keys, foreign keys, `CHECK` constraints, and indexes.
- [02_seed_data.sql](02_seed_data.sql) — Inserts sample departments, employees, managers, and historical/active salary records.
- [03_queries.sql](03_queries.sql) — Demonstrates `SELECT`, `WHERE`, `INNER JOIN`, self `LEFT JOIN`, `GROUP BY` / `HAVING`, `WITH` CTE + `RANK()` window function, a `VIEW`, and `UPDATE`.
- [run.mjs](run.mjs) — Zero-dependency Node.js script (using built-in `node:sqlite`) to build `employees.db` and run all queries.
- [server.mjs](server.mjs) + `public/` ([index.html](public/index.html), [styles.css](public/styles.css), [app.js](public/app.js)) — Web dashboard & REST API connected live to `employees.db`.

## Schema Overview

```text
departments (1) ────< (N) employees (1) ────< (N) salaries
                              │  ▲
                              └──┘ (manager_id self-reference)
```

## How to Run

### Option 1: Web UI Dashboard (Node.js v22.5+ / v24+, zero dependencies)
```powershell
node server.mjs
```
Then open `http://localhost:3000` in your browser.

### Option 2: CLI Query Runner (Node.js v22.5+ / v24+)
```powershell
node run.mjs
```

### Option 2: SQLite CLI
```powershell
sqlite3 employees.db ".read 01_schema.sql" ".read 02_seed_data.sql" ".read 03_queries.sql"
```
