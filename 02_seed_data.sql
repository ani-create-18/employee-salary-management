-- ============================================================================
-- Employee & Department Management SQL Project - Sample Data
-- ============================================================================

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

-- Salary history + current salaries (effective_to IS NULL = active salary)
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
