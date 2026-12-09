import http from "node:http";
import { readFileSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = join(__dirname, "employees.db");
const PUBLIC_DIR = join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA foreign_keys = ON;");

/** Load schema and seed data if tables do not exist yet, or when reset is requested. */
function seedDatabase() {
  db.exec(readFileSync(join(__dirname, "01_schema.sql"), "utf8"));
  db.exec(readFileSync(join(__dirname, "02_seed_data.sql"), "utf8"));
  // Ensure the directory view exists immediately
  db.exec(`
    CREATE VIEW IF NOT EXISTS current_employee_directory AS
    SELECT
        e.employee_id,
        e.first_name || ' ' || e.last_name AS employee_name,
        e.email,
        e.job_title,
        d.department_name,
        COALESCE(m.first_name || ' ' || m.last_name, 'None') AS manager_name,
        s.base_salary,
        s.bonus,
        (s.base_salary + s.bonus) AS total_compensation
    FROM employees e
    INNER JOIN departments d ON e.department_id = d.department_id
    LEFT  JOIN employees m   ON e.manager_id = m.employee_id
    INNER JOIN salaries s    ON e.employee_id = s.employee_id
    WHERE s.effective_to IS NULL;
  `);
}

function ensureInitialized() {
  const table = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'employees'")
    .get();
  if (!table) {
    seedDatabase();
  }
}

ensureInitialized();

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function getOverviewData() {
  const kpis = db
    .prepare(
      `
      SELECT
          COUNT(e.employee_id)                         AS total_employees,
          (SELECT COUNT(*) FROM departments)           AS total_departments,
          ROUND(COALESCE(SUM(s.base_salary + s.bonus), 0), 2) AS total_payroll,
          ROUND(COALESCE(AVG(s.base_salary), 0), 2)    AS avg_base_salary
      FROM employees e
      INNER JOIN salaries s ON e.employee_id = s.employee_id
      WHERE s.effective_to IS NULL
      `
    )
    .get();

  const departments = db
    .prepare(
      `
      SELECT
          d.department_id,
          d.department_name,
          d.location,
          d.annual_budget,
          COUNT(e.employee_id)                                  AS headcount,
          ROUND(COALESCE(AVG(s.base_salary), 0), 2)             AS avg_base_salary,
          ROUND(COALESCE(SUM(s.base_salary + s.bonus), 0), 2)   AS total_payroll
      FROM departments d
      LEFT JOIN employees e ON d.department_id = e.department_id
      LEFT JOIN salaries s  ON e.employee_id = s.employee_id AND s.effective_to IS NULL
      GROUP BY d.department_id, d.department_name, d.location, d.annual_budget
      ORDER BY total_payroll DESC, d.department_name ASC
      `
    )
    .all();

  const topEarners = db
    .prepare(
      `
      WITH ranked_salaries AS (
          SELECT
              d.department_id,
              d.department_name,
              e.first_name || ' ' || e.last_name AS employee_name,
              (s.base_salary + s.bonus)          AS total_compensation,
              RANK() OVER (
                  PARTITION BY d.department_id
                  ORDER BY (s.base_salary + s.bonus) DESC
              ) AS dept_rank
          FROM employees e
          INNER JOIN departments d ON e.department_id = d.department_id
          INNER JOIN salaries s    ON e.employee_id = s.employee_id
          WHERE s.effective_to IS NULL
      )
      SELECT department_id, department_name, employee_name, total_compensation
      FROM ranked_salaries
      WHERE dept_rank = 1
      ORDER BY total_compensation DESC
      `
    )
    .all();

  return { kpis, departments, topEarners };
}

function getEmployees(searchParams) {
  const search = (searchParams.get("search") || "").trim();
  const deptId = Number(searchParams.get("departmentId") || 0);

  const conditions = ["s.effective_to IS NULL"];
  const params = [];

  if (search) {
    conditions.push(
      "(e.first_name || ' ' || e.last_name LIKE ? OR e.email LIKE ? OR e.job_title LIKE ?)"
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  if (deptId > 0) {
    conditions.push("e.department_id = ?");
    params.push(deptId);
  }

  return db
    .prepare(
      `
      SELECT
          e.employee_id,
          e.first_name,
          e.last_name,
          e.first_name || ' ' || e.last_name AS employee_name,
          e.email,
          e.job_title,
          e.hire_date,
          e.department_id,
          d.department_name,
          d.location,
          e.manager_id,
          COALESCE(m.first_name || ' ' || m.last_name, 'None') AS manager_name,
          s.base_salary,
          s.bonus,
          (s.base_salary + s.bonus) AS total_compensation
      FROM employees e
      INNER JOIN departments d ON e.department_id = d.department_id
      LEFT  JOIN employees m   ON e.manager_id = m.employee_id
      INNER JOIN salaries s    ON e.employee_id = s.employee_id
      WHERE ${conditions.join(" AND ")}
      ORDER BY d.department_name ASC, e.employee_id ASC
      `
    )
    .all(...params);
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  if (safePath.includes("..")) {
    sendError(res, 403, "Forbidden");
    return;
  }
  const filePath = join(PUBLIC_DIR, safePath);
  try {
    const content = readFileSync(filePath);
    const ext = extname(filePath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(content);
  } catch {
    sendError(res, 404, "Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const { pathname, searchParams } = url;

  try {
    if (req.method === "GET" && pathname === "/api/overview") {
      sendJson(res, 200, getOverviewData());
      return;
    }

    if (req.method === "GET" && pathname === "/api/employees") {
      sendJson(res, 200, { employees: getEmployees(searchParams) });
      return;
    }

    if (req.method === "POST" && pathname === "/api/employees") {
      const body = await readJsonBody(req);
      const firstName = String(body.first_name || "").trim();
      const lastName = String(body.last_name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const jobTitle = String(body.job_title || "").trim();
      const hireDate = String(body.hire_date || "").trim() || new Date().toISOString().slice(0, 10);
      const departmentId = Number(body.department_id);
      const managerId = body.manager_id ? Number(body.manager_id) : null;
      const baseSalary = Number(body.base_salary);
      const bonus = Number(body.bonus || 0);

      if (!firstName || !lastName || !email || !jobTitle || !departmentId || !(baseSalary > 0) || bonus < 0) {
        sendError(res, 400, "Please fill in all required fields with valid positive salary values.");
        return;
      }

      db.exec("BEGIN;");
      try {
        const result = db
          .prepare(
            `INSERT INTO employees (first_name, last_name, email, job_title, hire_date, department_id, manager_id)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(firstName, lastName, email, jobTitle, hireDate, departmentId, managerId);

        db.prepare(
          `INSERT INTO salaries (employee_id, base_salary, bonus, effective_from, effective_to)
           VALUES (?, ?, ?, ?, NULL)`
        ).run(result.lastInsertRowid, baseSalary, bonus, hireDate);

        db.exec("COMMIT;");
        sendJson(res, 201, { employee_id: Number(result.lastInsertRowid) });
      } catch (err) {
        db.exec("ROLLBACK;");
        if (String(err.message).includes("UNIQUE")) {
          sendError(res, 409, "An employee with that email already exists.");
          return;
        }
        throw err;
      }
      return;
    }

    const salaryHistoryMatch = pathname.match(/^\/api\/employees\/(\d+)\/salaries$/);
    if (req.method === "GET" && salaryHistoryMatch) {
      const employeeId = Number(salaryHistoryMatch[1]);
      const history = db
        .prepare(
          `SELECT salary_id, base_salary, bonus, (base_salary + bonus) AS total_compensation,
                  effective_from, effective_to
           FROM salaries
           WHERE employee_id = ?
           ORDER BY effective_from DESC, salary_id DESC`
        )
        .all(employeeId);
      sendJson(res, 200, { history });
      return;
    }

    if (req.method === "PATCH" && salaryHistoryMatch) {
      const employeeId = Number(salaryHistoryMatch[1]);
      const body = await readJsonBody(req);
      const baseSalary = Number(body.base_salary);
      const bonus = Number(body.bonus ?? 0);
      const effectiveDate = new Date().toISOString().slice(0, 10);

      if (!(baseSalary > 0) || bonus < 0) {
        sendError(res, 400, "Base salary must be > 0 and bonus must be >= 0.");
        return;
      }

      const exists = db.prepare("SELECT employee_id FROM employees WHERE employee_id = ?").get(employeeId);
      if (!exists) {
        sendError(res, 404, "Employee not found.");
        return;
      }

      db.exec("BEGIN;");
      try {
        db.prepare(
          `UPDATE salaries
           SET effective_to = CASE WHEN effective_from > ? THEN effective_from ELSE ? END
           WHERE employee_id = ? AND effective_to IS NULL`
        ).run(effectiveDate, effectiveDate, employeeId);

        db.prepare(
          `INSERT INTO salaries (employee_id, base_salary, bonus, effective_from, effective_to)
           VALUES (?, ?, ?, ?, NULL)`
        ).run(employeeId, baseSalary, bonus, effectiveDate);

        db.exec("COMMIT;");
        sendJson(res, 200, { updated: true });
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
      return;
    }

    const deleteEmployeeMatch = pathname.match(/^\/api\/employees\/(\d+)$/);
    if (req.method === "DELETE" && deleteEmployeeMatch) {
      const employeeId = Number(deleteEmployeeMatch[1]);
      db.exec("BEGIN;");
      try {
        db.prepare("UPDATE employees SET manager_id = NULL WHERE manager_id = ?").run(employeeId);
        const result = db.prepare("DELETE FROM employees WHERE employee_id = ?").run(employeeId);
        db.exec("COMMIT;");
        if (result.changes === 0) {
          sendError(res, 404, "Employee not found.");
          return;
        }
        sendJson(res, 200, { deleted: true });
      } catch (err) {
        db.exec("ROLLBACK;");
        throw err;
      }
      return;
    }

    if (req.method === "POST" && pathname === "/api/departments") {
      const body = await readJsonBody(req);
      const name = String(body.department_name || "").trim();
      const location = String(body.location || "").trim();
      const budget = Number(body.annual_budget);

      if (!name || !location || Number.isNaN(budget) || budget < 0) {
        sendError(res, 400, "Department name, location, and non-negative budget are required.");
        return;
      }

      try {
        const result = db
          .prepare(
            "INSERT INTO departments (department_name, location, annual_budget) VALUES (?, ?, ?)"
          )
          .run(name, location, budget);
        sendJson(res, 201, { department_id: Number(result.lastInsertRowid) });
      } catch (err) {
        if (String(err.message).includes("UNIQUE")) {
          sendError(res, 409, "A department with that name already exists.");
          return;
        }
        throw err;
      }
      return;
    }

    if (req.method === "POST" && pathname === "/api/reset") {
      seedDatabase();
      sendJson(res, 200, { reset: true });
      return;
    }

    if (req.method === "GET" && pathname === "/api/download-zip") {
      const zipPath = join(__dirname, "..", "employee-management-sql.zip");
      const zipBuffer = readFileSync(zipPath);
      res.writeHead(200, {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="employee-management-sql.zip"',
        "Content-Length": zipBuffer.length,
      });
      res.end(zipBuffer);
      return;
    }

    if (req.method === "GET") {
      serveStatic(pathname, res);
      return;
    }

    sendError(res, 404, "Route not found");
  } catch (err) {
    sendError(res, 500, err.message || "Internal server error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Employee Management UI running at http://localhost:${PORT}`);
});
