-- ============================================================================
-- Employee & Department Management SQL Project - Schema Definition
-- Compatible with SQLite (standard SQL)
-- ============================================================================

DROP VIEW IF EXISTS current_employee_directory;
DROP TABLE IF EXISTS salaries;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;

-- 1. Departments table
CREATE TABLE departments (
    department_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    department_name TEXT    NOT NULL UNIQUE,
    location        TEXT    NOT NULL,
    annual_budget   REAL    NOT NULL CHECK (annual_budget >= 0)
);

-- 2. Employees table (includes self-referencing manager_id)
CREATE TABLE employees (
    employee_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name    TEXT    NOT NULL,
    last_name     TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    job_title     TEXT    NOT NULL,
    hire_date     DATE    NOT NULL,
    department_id INTEGER NOT NULL,
    manager_id    INTEGER,
    FOREIGN KEY (department_id) REFERENCES departments (department_id),
    FOREIGN KEY (manager_id)    REFERENCES employees (employee_id)
);

-- 3. Salaries table (tracks current and historical compensation)
--    effective_to IS NULL indicates the employee's active salary record.
CREATE TABLE salaries (
    salary_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id    INTEGER NOT NULL,
    base_salary    REAL    NOT NULL CHECK (base_salary > 0),
    bonus          REAL    NOT NULL DEFAULT 0 CHECK (bonus >= 0),
    effective_from DATE    NOT NULL,
    effective_to   DATE,
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
    FOREIGN KEY (employee_id) REFERENCES employees (employee_id) ON DELETE CASCADE
);

-- Indexes for frequent joins and filters
CREATE INDEX idx_employees_department_id ON employees (department_id);
CREATE INDEX idx_employees_manager_id    ON employees (manager_id);
CREATE INDEX idx_salaries_employee_id    ON salaries (employee_id);
