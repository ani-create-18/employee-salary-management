const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const state = {
  departments: [],
  employees: [],
};

const els = {
  toast: document.getElementById("toast"),
  kpiEmployees: document.getElementById("kpi-employees"),
  kpiDepartments: document.getElementById("kpi-departments"),
  kpiPayroll: document.getElementById("kpi-payroll"),
  kpiAvgSalary: document.getElementById("kpi-avg-salary"),
  deptGrid: document.getElementById("dept-grid"),
  employeeTbody: document.getElementById("employee-tbody"),
  searchInput: document.getElementById("search-input"),
  deptFilter: document.getElementById("dept-filter"),
  empDeptSelect: document.getElementById("emp-dept-select"),
  empMgrSelect: document.getElementById("emp-mgr-select"),
  modalEmployee: document.getElementById("modal-employee"),
  modalDepartment: document.getElementById("modal-department"),
  modalSalary: document.getElementById("modal-salary"),
  formEmployee: document.getElementById("form-employee"),
  formDepartment: document.getElementById("form-department"),
  formSalary: document.getElementById("form-salary"),
  salaryModalTitle: document.getElementById("salary-modal-title"),
  salaryHistoryList: document.getElementById("salary-history-list"),
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

let toastTimer = null;
function showToast(message, isError = false) {
  els.toast.textContent = message;
  els.toast.className = isError ? "toast error" : "toast";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add("hidden");
  }, 3500);
}

async function apiFetch(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function renderOverview({ kpis, departments, topEarners }) {
  state.departments = departments;

  els.kpiEmployees.textContent = kpis.total_employees;
  els.kpiDepartments.textContent = kpis.total_departments;
  els.kpiPayroll.textContent = currency.format(kpis.total_payroll);
  els.kpiAvgSalary.textContent = currency.format(kpis.avg_base_salary);

  const topByDept = new Map(topEarners.map((t) => [t.department_id, t]));

  els.deptGrid.innerHTML = departments
    .map((dept) => {
      const pct = dept.annual_budget > 0 ? Math.min(100, Math.round((dept.total_payroll / dept.annual_budget) * 100)) : 0;
      const overBudget = dept.total_payroll > dept.annual_budget;
      const top = topByDept.get(dept.department_id);
      return `
        <article class="dept-card">
          <div class="dept-card-top">
            <h3>${escapeHtml(dept.department_name)}</h3>
            <span class="badge">${dept.headcount} ${dept.headcount === 1 ? "person" : "people"}</span>
          </div>
          <div class="dept-meta">${escapeHtml(dept.location)} &middot; Avg base ${currency.format(dept.avg_base_salary)}</div>
          <div class="progress-track">
            <div class="progress-fill ${overBudget ? "over" : ""}" style="width: ${pct}%"></div>
          </div>
          <div class="dept-stats">
            <span>Payroll: ${currency.format(dept.total_payroll)}</span>
            <span>Budget: ${currency.format(dept.annual_budget)}</span>
          </div>
          <div class="top-earner">
            Top earner: <strong>${top ? `${escapeHtml(top.employee_name)} (${currency.format(top.total_compensation)})` : "None"}</strong>
          </div>
        </article>
      `;
    })
    .join("");

  const currentFilter = els.deptFilter.value || "0";
  const deptOptions = departments
    .map((d) => `<option value="${d.department_id}">${escapeHtml(d.department_name)} (${escapeHtml(d.location)})</option>`)
    .join("");

  els.deptFilter.innerHTML = `<option value="0">All Departments</option>${deptOptions}`;
  els.deptFilter.value = currentFilter;
  els.empDeptSelect.innerHTML = deptOptions;
}

function renderEmployees(employees) {
  if (employees.length === 0) {
    els.employeeTbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; color:#64748b; padding:1.5rem;">
          No matching employees found.
        </td>
      </tr>
    `;
    return;
  }

  els.employeeTbody.innerHTML = employees
    .map(
      (emp) => `
      <tr>
        <td>
          <span class="emp-name">${escapeHtml(emp.employee_name)}</span>
          <span class="emp-email">${escapeHtml(emp.email)}</span>
        </td>
        <td>${escapeHtml(emp.job_title)}</td>
        <td>${escapeHtml(emp.department_name)}</td>
        <td>${escapeHtml(emp.manager_name)}</td>
        <td class="num">${currency.format(emp.base_salary)}</td>
        <td class="num">${currency.format(emp.bonus)}</td>
        <td class="num"><strong>${currency.format(emp.total_compensation)}</strong></td>
        <td class="actions-col">
          <div class="row-actions">
            <button class="btn btn-secondary btn-sm" data-salary-id="${emp.employee_id}" type="button">Pay</button>
            <button class="btn btn-danger-ghost btn-sm" data-delete-id="${emp.employee_id}" type="button">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");
}

function populateManagerSelect(allEmployees) {
  const options = allEmployees
    .map((e) => `<option value="${e.employee_id}">${escapeHtml(e.employee_name)} (${escapeHtml(e.department_name)})</option>`)
    .join("");
  els.empMgrSelect.innerHTML = `<option value="">No Manager</option>${options}`;
}

async function refreshDirectory() {
  const params = new URLSearchParams();
  const search = els.searchInput.value.trim();
  const deptId = els.deptFilter.value;
  if (search) params.set("search", search);
  if (deptId && deptId !== "0") params.set("departmentId", deptId);

  const { employees } = await apiFetch(`/api/employees?${params.toString()}`);
  renderEmployees(employees);
}

async function refreshAll() {
  const [overview, allEmpRes] = await Promise.all([
    apiFetch("/api/overview"),
    apiFetch("/api/employees"),
  ]);
  state.employees = allEmpRes.employees;
  renderOverview(overview);
  populateManagerSelect(allEmpRes.employees);
  await refreshDirectory();
}

async function openSalaryModal(employeeId) {
  const emp = state.employees.find((e) => e.employee_id === employeeId);
  if (!emp) return;

  els.salaryModalTitle.textContent = `Compensation — ${emp.employee_name}`;
  els.formSalary.elements.employee_id.value = emp.employee_id;
  els.formSalary.elements.base_salary.value = emp.base_salary;
  els.formSalary.elements.bonus.value = emp.bonus;

  const { history } = await apiFetch(`/api/employees/${employeeId}/salaries`);
  els.salaryHistoryList.innerHTML = history
    .map(
      (row) => `
      <li class="${row.effective_to === null ? "active-row" : ""}">
        <span>${escapeHtml(row.effective_from)} → ${row.effective_to ? escapeHtml(row.effective_to) : "Present"}</span>
        <span>${currency.format(row.base_salary)} + ${currency.format(row.bonus)} = ${currency.format(row.total_compensation)}</span>
      </li>
    `
    )
    .join("");

  els.modalSalary.showModal();
}

// Event bindings
document.querySelectorAll("[data-close]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById(btn.dataset.close).close();
  });
});

document.getElementById("btn-open-emp").addEventListener("click", () => {
  els.formEmployee.reset();
  els.formEmployee.elements.hire_date.value = new Date().toISOString().slice(0, 10);
  els.modalEmployee.showModal();
});

document.getElementById("btn-open-dept").addEventListener("click", () => {
  els.formDepartment.reset();
  els.modalDepartment.showModal();
});

document.getElementById("btn-reset").addEventListener("click", async () => {
  try {
    await apiFetch("/api/reset", { method: "POST" });
    els.searchInput.value = "";
    els.deptFilter.value = "0";
    await refreshAll();
    showToast("Sample database reset cleanly.");
  } catch (err) {
    showToast(err.message, true);
  }
});

els.searchInput.addEventListener("input", () => {
  refreshDirectory().catch((err) => showToast(err.message, true));
});

els.deptFilter.addEventListener("change", () => {
  refreshDirectory().catch((err) => showToast(err.message, true));
});

els.employeeTbody.addEventListener("click", async (event) => {
  const payBtn = event.target.closest("[data-salary-id]");
  if (payBtn) {
    try {
      await openSalaryModal(Number(payBtn.dataset.salaryId));
    } catch (err) {
      showToast(err.message, true);
    }
    return;
  }

  const delBtn = event.target.closest("[data-delete-id]");
  if (delBtn) {
    const id = Number(delBtn.dataset.deleteId);
    const emp = state.employees.find((e) => e.employee_id === id);
    if (!emp || !confirm(`Remove ${emp.employee_name} from the database?`)) return;
    try {
      await apiFetch(`/api/employees/${id}`, { method: "DELETE" });
      await refreshAll();
      showToast(`${emp.employee_name} removed.`);
    } catch (err) {
      showToast(err.message, true);
    }
  }
});

els.formEmployee.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.formEmployee);
  const payload = Object.fromEntries(formData.entries());
  try {
    await apiFetch("/api/employees", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    els.modalEmployee.close();
    await refreshAll();
    showToast(`Added ${payload.first_name} ${payload.last_name}.`);
  } catch (err) {
    showToast(err.message, true);
  }
});

els.formDepartment.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.formDepartment);
  const payload = Object.fromEntries(formData.entries());
  try {
    await apiFetch("/api/departments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    els.modalDepartment.close();
    await refreshAll();
    showToast(`Department "${payload.department_name}" added.`);
  } catch (err) {
    showToast(err.message, true);
  }
});

els.formSalary.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.formSalary);
  const employeeId = formData.get("employee_id");
  const payload = {
    base_salary: Number(formData.get("base_salary")),
    bonus: Number(formData.get("bonus")),
  };
  try {
    await apiFetch(`/api/employees/${employeeId}/salaries`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    els.modalSalary.close();
    await refreshAll();
    showToast("Compensation updated and salary history recorded.");
  } catch (err) {
    showToast(err.message, true);
  }
});

refreshAll().catch((err) => showToast(err.message, true));
