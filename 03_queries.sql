-- ============================================================================
-- Employee & Department Management SQL Project - Queries & Reports
-- ============================================================================

-- 1. Basic SELECT with filtering and sorting:
--    List employees hired from 2024 onward, newest hire first.
SELECT
    employee_id,
    first_name || ' ' || last_name AS full_name,
    job_title,
    hire_date
FROM employees
WHERE hire_date >= '2024-01-01'
ORDER BY hire_date DESC;

-- 2. INNER JOIN:
--    Show each employee's department name and office location.
SELECT
    e.employee_id,
    e.first_name || ' ' || e.last_name AS employee_name,
    e.job_title,
    d.department_name,
    d.location
FROM employees e
INNER JOIN departments d ON e.department_id = d.department_id
ORDER BY d.department_name, e.last_name;

-- 3. Self LEFT JOIN:
--    Show each employee alongside their manager (or 'No Manager' for leads).
SELECT
    e.first_name || ' ' || e.last_name AS employee_name,
    e.job_title,
    COALESCE(m.first_name || ' ' || m.last_name, 'No Manager') AS manager_name
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.employee_id
ORDER BY e.employee_id;

-- 4. Current Salary Lookup:
--    Combine employees with their active salary record (effective_to IS NULL).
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

-- 5. Aggregation (GROUP BY + HAVING):
--    Department headcount, average base salary, and total current payroll.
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

-- 6. CTE + Window Function:
--    Find the highest-paid employee in each department.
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

-- 7. Reusable VIEW:
--    Active employee directory with department, manager, and current salary.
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

-- 8. Example UPDATE:
--    Increase Sneha Kulkarni's active bonus by 2,000 and verify.
UPDATE salaries
SET bonus = bonus + 2000.00
WHERE employee_id = (
    SELECT employee_id FROM employees WHERE email = 'sneha.k@company.com'
)
AND effective_to IS NULL;

SELECT employee_name, base_salary, bonus, total_compensation
FROM current_employee_directory
WHERE employee_name = 'Sneha Kulkarni';
