-- ============================================================================
-- Employee & Department Management SQL Project (All-in-One File)
-- Compatible with SQLite (standard SQL)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SCHEMA
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS current_employee_directory;
DROP TABLE IF EXISTS salaries;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;

CREATE TABLE departments (
    department_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    department_name TEXT    NOT NULL UNIQUE,
    location        TEXT    NOT NULL,
    annual_budget   REAL    NOT NULL CHECK (annual_budget >= 0)
);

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

CREATE INDEX idx_employees_department_id ON employees (department_id);
CREATE INDEX idx_employees_manager_id    ON employees (manager_id);
CREATE INDEX idx_salaries_employee_id    ON salaries (employee_id);

-- ----------------------------------------------------------------------------
-- 2. SEED DATA
-- ----------------------------------------------------------------------------
INSERT INTO departments (department_name, location, annual_budget) VALUES
    ('Engineering', 'Bengaluru', 850000.00),
    ('Product',     'Mumbai',    420000.00),
    ('Sales',       'Delhi',     500000.00),
    ('HR',          'Pune',      250000.00);

INSERT INTO employees (first_name, last_name, email, job_title, hire_date, department_id, manager_id) VALUES
    ('Ananya',  'Rao',       'ananya.rao@company.com',   'VP of Engineering',     '2022-03-01', 1, NULL),
    ('Vikram',  'Desai',     'vikram.desai@company.com', 'Senior Backend Eng',    '2023-06-15', 1, 1),
    ('Sneha',   'Kulkarni',  'sneha.k@company.com',      'Frontend Engineer',     '2025-01-10', 1, 1),
    ('Arjun',   'Menon',     'arjun.menon@company.com',  'Product Manager',       '2023-09-04', 2, NULL),
    ('Divya',   'Kapoor',    'divya.kapoor@company.com', 'Product Analyst',       '2025-04-20', 2, 4),
    ('Karan',   'Bhatia',    'karan.bhatia@company.com', 'Sales Lead',            '2022-11-12', 3, NULL),
    ('Neha',    'Joshi',     'neha.joshi@company.com',   'Account Executive',     '2024-08-01', 3, 6),
    ('Ritu',    'Sen',       'ritu.sen@company.com',     'HR Business Partner',   '2024-02-19', 4, NULL);

INSERT INTO salaries (employee_id, base_salary, bonus, effective_from, effective_to) VALUES
    (1, 150000.00, 20000.00, '2022-03-01', '2024-12-31'),
    (1, 175000.00, 25000.00, '2025-01-01', NULL),
    (2, 115000.00, 10000.00, '2023-06-15', '2025-05-31'),
    (2, 130000.00, 15000.00, '2025-06-01', NULL),
    (3,  92000.00,  8000.00, '2025-01-10', NULL),
    (4, 125000.00, 15000.00, '2023-09-04', NULL),
    (5,  80000.00,  5000.00, '2025-04-20', NULL),
    (6, 110000.00, 30000.00, '2022-11-12', NULL),
    (7,  78000.00, 22000.00, '2024-08-01', NULL),
    (8,  85000.00,  7000.00, '2024-02-19', NULL);

-- ----------------------------------------------------------------------------
-- 3. QUERIES & REPORTS
-- ----------------------------------------------------------------------------

-- 1. Employees hired from 2024 onward
SELECT
    employee_id,
    first_name || ' ' || last_name AS full_name,
    job_title,
    hire_date
FROM employees
WHERE hire_date >= '2024-01-01'
ORDER BY hire_date DESC;

-- 2. Employees with department name and office location
SELECT
    e.employee_id,
    e.first_name || ' ' || e.last_name AS employee_name,
    e.job_title,
    d.department_name,
    d.location
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
ORDER BY d.department_name, e.last_name;

-- 3. Employees alongside their manager (self LEFT JOIN)
SELECT
    e.first_name || ' ' || e.last_name AS employee_name,
    e.job_title,
    COALESCE(m.first_name || ' ' || m.last_name, 'No Manager') AS manager_name
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.employee_id
ORDER BY e.employee_id;

-- 4. Active salaries and total compensation
SELECT
    e.first_name || ' ' || e.last_name AS employee_name,
    d.department_name,
    s.base_salary,
    s.bonus,
    (s.base_salary + s.bonus) AS total_compensation
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
INNER JOIN salaries s    ON e.employee_id = s.employee_id
WHERE s.effective_to IS NULL
ORDER BY total_compensation DESC;

-- 5. Department headcount, average base salary, and total payroll
SELECT
    d.department_name,
    COUNT(e.employee_id)                      AS headcount,
    ROUND(AVG(s.base_salary), 2)              AS avg_base_salary,
    ROUND(SUM(s.base_salary + s.bonus), 2)    AS total_payroll,
    d.annual_budget
FROM departments d
INNER JOIN employees e ON d.department_id = e.department_id
INNER JOIN salaries s  ON e.employee_id = s.employee_id
WHERE s.effective_to IS NULL
GROUP BY d.department_id, d.department_name, d.annual_budget
HAVING COUNT(e.employee_id) >= 1
ORDER BY total_payroll DESC;

-- 6. Highest-paid employee per department (CTE + Window Function)
WITH ranked_salaries AS (
    SELECT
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
SELECT department_name, employee_name, total_compensation
FROM ranked_salaries
WHERE dept_rank = 1
ORDER BY total_compensation DESC;

-- 7. Reusable view for the active employee directory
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

SELECT * FROM current_employee_directory ORDER BY department_name, employee_id;

-- 8. Example UPDATE + verification
UPDATE salaries
SET bonus = bonus + 2000.00
WHERE employee_id = (
    SELECT employee_id FROM employees WHERE email = 'sneha.k@company.com'
)
AND effective_to IS NULL;

SELECT employee_name, base_salary, bonus, total_compensation
FROM current_employee_directory
WHERE employee_name = 'Sneha Kulkarni';
