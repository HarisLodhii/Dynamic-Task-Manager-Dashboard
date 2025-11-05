/* DOM refs */
const taskForm = document.getElementById("taskForm");
const tasksGrid = document.getElementById("tasksGrid");
const taskCount = document.getElementById("taskCount");
const filterCategory = document.getElementById("filterCategory");
const filterStatus = document.getElementById("filterStatus");
const searchInput = document.getElementById("searchInput");
const sortBtn = document.getElementById("sortBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

const editModalEl = document.getElementById("editModal");
const editModal = new bootstrap.Modal(editModalEl);
const editForm = document.getElementById("editForm");

/* storage keys */
const THEME_KEY = "taskify_theme";
const TASKS_KEY = "taskify_tasks_v1";

/* app state */
let tasks = [];
let sortAsc = true;

/* utility helpers */
const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const saveTasks = () => localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
const loadTasks = () => JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");

const applyThemeFromStorage = () => {
  const t = localStorage.getItem(THEME_KEY) || "light";
  document.body.classList.toggle("dark", t === "dark");
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) themeToggle.checked = t === "dark";
};

/* build category dropdown from current tasks */
const refreshCategoryOptions = () => {
  const cats = [...new Set(tasks.map((t) => t.category || "Uncategorized"))];
  filterCategory.innerHTML =
    '<option value="all">All Categories</option>' +
    cats.map((c) => `\n<option value="${c}">${c}</option>`).join("");
};

/* date helpers */
const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "");

const isOverdue = (task) =>
  task.due && new Date(task.due) < new Date() && !task.completed;
const isDueSoon = (task) => {
  if (!task.due) return false;
  const due = new Date(task.due).setHours(0, 0, 0, 0);
  const now = new Date().setHours(0, 0, 0, 0);
  const diffDays = Math.round((due - now) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 2 && !task.completed;
};

/* render tasks to DOM */
const renderTasks = (opts = {}) => {
  const { category = "all", status = "all", q = "" } = opts;
  tasksGrid.innerHTML = "";

  let visible = tasks.filter((t) => {
    if (category !== "all" && (t.category || "Uncategorized") !== category)
      return false;
    if (status === "active" && t.completed) return false;
    if (status === "completed" && !t.completed) return false;
    if (q) {
      const s = q.toLowerCase();
      return (
        (t.title || "").toLowerCase().includes(s) ||
        (t.category || "").toLowerCase().includes(s)
      );
    }
    return true;
  });

  // update count
  taskCount.textContent = `${visible.length} task${
    visible.length !== 1 ? "s" : ""
  }`;

  if (visible.length === 0) {
    tasksGrid.innerHTML =
      '<div class="col-12"><div class="alert alert-info">No tasks to show — try adding one!</div></div>';
    return;
  }

  visible.forEach((task) => {
    const col = document.createElement("div");
    col.className = "col";

    const card = document.createElement("div");
    card.className = "card h-100 shadow-sm task-enter";
    card.setAttribute("data-id", task.id); // helpful for lookups
    if (task.completed) card.classList.add("border-success");
    if (isDueSoon(task)) card.classList.add("due-soon");
    if (isOverdue(task)) card.classList.add("overdue");

    const cardBody = document.createElement("div");
    cardBody.className = "card-body d-flex flex-column";

    // title row
    const titleRow = document.createElement("div");
    titleRow.className =
      "d-flex justify-content-between align-items-start mb-2";

    const title = document.createElement("h6");
    title.className = "card-title mb-0";
    title.textContent = task.title || "(No title)";
    titleRow.appendChild(title);

    const badges = document.createElement("div");
    if (task.completed) {
      const b = document.createElement("span");
      b.className = "badge completed-badge ms-2";
      b.textContent = "Completed";
      badges.appendChild(b);
    }
    if (task.category) {
      const c = document.createElement("span");
      c.className = "badge bg-secondary ms-2";
      c.textContent = task.category;
      badges.appendChild(c);
    }
    titleRow.appendChild(badges);

    // due line
    const desc = document.createElement("p");
    desc.className = "card-text small text-truncate";
    desc.textContent = `Due: ${
      task.due ? formatDate(task.due) : "No due date"
    }`;

    // action buttons container
    const spacer = document.createElement("div");
    spacer.className = "mt-auto d-flex gap-2";

    const completeBtn = document.createElement("button");
    completeBtn.className = "btn btn-sm btn-outline-success action-btn";
    completeBtn.innerHTML = task.completed ? "Mark Active" : "Complete";
    completeBtn.addEventListener("click", () => toggleComplete(task.id));

    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-sm btn-outline-primary action-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditModal(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "btn btn-sm btn-outline-danger action-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTask(task.id, col));

    spacer.appendChild(completeBtn);
    spacer.appendChild(editBtn);
    spacer.appendChild(deleteBtn);

    // assemble
    cardBody.appendChild(titleRow);
    cardBody.appendChild(desc);
    cardBody.appendChild(spacer);

    card.appendChild(cardBody);
    col.appendChild(card);
    tasksGrid.appendChild(col);

    // trigger enter animation on next frame
    requestAnimationFrame(() => {
      card.classList.add("show");
    });
  });
};

/* core task operations */
const addTask = (task) => {
  tasks.unshift(task);
  saveTasks();
  refreshCategoryOptions();
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  });
};

const updateTask = (id, patch) => {
  tasks = tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
  saveTasks();
  refreshCategoryOptions();
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  });
};

const deleteTask = (id, node = null) => {
  // if DOM node provided, animate then remove
  if (node) {
    node.classList.add("task-fade-out");
    setTimeout(() => {
      tasks = tasks.filter((t) => t.id !== id);
      saveTasks();
      refreshCategoryOptions();
      renderTasks({
        category: filterCategory.value,
        status: filterStatus.value,
        q: searchInput.value.trim(),
      });
    }, 280);
  } else {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    refreshCategoryOptions();
    renderTasks({
      category: filterCategory.value,
      status: filterStatus.value,
      q: searchInput.value.trim(),
    });
  }
};

const toggleComplete = (id) => {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  t.completed = !t.completed;
  t.completedAt = t.completed ? new Date().toISOString() : null;
  saveTasks();
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  });
};

/* modal open */
const openEditModal = (id) => {
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  document.getElementById("editId").value = t.id;
  document.getElementById("editTitle").value = t.title;
  document.getElementById("editCategory").value = t.category;
  document.getElementById("editDue").value = t.due || "";
  editModal.show();
};

/* form handlers */
taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const category =
    document.getElementById("taskCategory").value.trim() || "Uncategorized";
  const due = document.getElementById("taskDue").value || null;
  if (!title) return;
  const newTask = {
    id: uid(),
    title,
    category,
    due,
    createdAt: new Date().toISOString(),
    completed: false,
  };
  addTask(newTask);
  taskForm.reset();
});

editForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("editId").value;
  const title = document.getElementById("editTitle").value.trim();
  const category =
    document.getElementById("editCategory").value.trim() || "Uncategorized";
  const due = document.getElementById("editDue").value || null;
  updateTask(id, { title, category, due });
  editModal.hide();
});

/* filters and search */
filterCategory.addEventListener("change", () =>
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  })
);
filterStatus.addEventListener("change", () =>
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  })
);
searchInput.addEventListener("input", () =>
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  })
);

/* sort button toggles ascending/descending by due date */
sortBtn.addEventListener("click", () => {
  sortAsc = !sortAsc;
  tasks.sort((a, b) => {
    const da = a.due ? new Date(a.due) : new Date(8640000000000000);
    const db = b.due ? new Date(b.due) : new Date(8640000000000000);
    return sortAsc ? da - db : db - da;
  });
  saveTasks();
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  });
  sortBtn.textContent = sortAsc ? "Sort by due" : "Sort by due (desc)";
});

/* clear all tasks */
clearAllBtn.addEventListener("click", () => {
  if (!confirm("Clear all tasks? This cannot be undone.")) return;
  tasks = [];
  saveTasks();
  refreshCategoryOptions();
  renderTasks({
    category: filterCategory.value,
    status: filterStatus.value,
    q: searchInput.value.trim(),
  });
});

/* theme toggle */
const themeToggleEl = document.getElementById("themeToggle");
if (themeToggleEl) {
  themeToggleEl.addEventListener("change", (e) => {
    const isDark = e.target.checked;
    document.body.classList.toggle("dark", isDark);
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  });
}

/* initialization */
const init = () => {
  tasks = loadTasks();
  applyThemeFromStorage();
  refreshCategoryOptions();
  renderTasks({ category: "all", status: "all", q: "" });
};

init();

/* expose for debugging (optional) */
window._taskify = {
  get tasks() {
    return tasks;
  },
  saveTasks,
  loadTasks,
  addTask,
  updateTask,
  deleteTask,
  toggleComplete,
};
