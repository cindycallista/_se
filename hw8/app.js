const STORAGE_KEY = "taskline-v1";

const form = document.querySelector("#task-form");
const taskList = document.querySelector("#task-list");
const template = document.querySelector("#task-template");
const capacitySelect = document.querySelector("#capacity");
const importanceInput = document.querySelector("#task-importance");
const importanceValue = document.querySelector("#importance-value");
const summary = document.querySelector("#queue-summary");
const todayPlan = document.querySelector("#today-plan");

const hoursFromNow = (hours) => {
  const date = new Date(Date.now() + hours * 3600000);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const starterTasks = [
  { id: crypto.randomUUID(), title: "Review chapter 5 notes", course: "Computer Architecture", due: hoursFromNow(30), effort: 90, spent: 25, importance: 4, completed: false },
  { id: crypto.randomUUID(), title: "Draft API test cases", course: "Software Engineering", due: hoursFromNow(72), effort: 120, spent: 0, importance: 5, completed: false },
  { id: crypto.randomUUID(), title: "Read research article", course: "English", due: hoursFromNow(150), effort: 60, spent: 0, importance: 2, completed: false }
];

let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.tasks) return saved;
  } catch {}
  return { tasks: starterTasks, capacity: 120 };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function pressure(task) {
  if (task.completed) return -1;
  const hoursLeft = (new Date(task.due) - Date.now()) / 3600000;
  const urgency = hoursLeft <= 0 ? 120 : hoursLeft < 24 ? 75 : hoursLeft < 72 ? 45 : hoursLeft < 168 ? 20 : 5;
  const remaining = Math.max(0, task.effort - task.spent);
  return urgency + task.importance * 17 + remaining / 12;
}

function dueLabel(due) {
  const hours = Math.round((new Date(due) - Date.now()) / 3600000);
  if (hours < 0) return `${Math.abs(hours)}h overdue`;
  if (hours < 24) return `${hours}h left`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
}

function orderedTasks() {
  return [...state.tasks].sort((a, b) => pressure(b) - pressure(a));
}

function buildPlan(tasks) {
  let available = Number(state.capacity);
  const blocks = [];

  for (const task of tasks.filter((item) => !item.completed)) {
    const remaining = Math.max(0, task.effort - task.spent);
    const assigned = Math.min(remaining, available);
    if (assigned > 0) blocks.push({ title: task.title, minutes: assigned });
    available -= assigned;
    if (available <= 0) break;
  }
  return blocks;
}

function renderPlan(tasks) {
  const blocks = buildPlan(tasks);
  const used = blocks.reduce((total, block) => total + block.minutes, 0);
  todayPlan.innerHTML = `
    <div>
      <h3>Today’s plan</h3>
      <p>${used} of ${state.capacity} minutes assigned</p>
    </div>
    <div class="plan-blocks">
      ${blocks.length ? blocks.map((block) => `<span class="plan-block">${escapeHtml(block.title)} · ${block.minutes} min</span>`).join("") : "<span class=\"empty-plan\">Add an unfinished task to build a plan.</span>"}
    </div>`;
}

function render() {
  const tasks = orderedTasks();
  const open = tasks.filter((task) => !task.completed);
  const remaining = open.reduce((total, task) => total + Math.max(0, task.effort - task.spent), 0);
  summary.textContent = `${open.length} open task${open.length === 1 ? "" : "s"} · ${remaining} minutes remaining`;
  capacitySelect.value = String(state.capacity);
  taskList.innerHTML = "";

  if (!tasks.length) {
    taskList.innerHTML = '<p class="empty">The queue is empty. Add your next assignment on the left.</p>';
  }

  tasks.forEach((task, index) => {
    const item = template.content.firstElementChild.cloneNode(true);
    const percent = Math.min(100, Math.round((task.spent / task.effort) * 100));
    item.dataset.id = task.id;
    item.classList.toggle("completed", task.completed);
    item.querySelector(".rank").textContent = task.completed ? "✓" : String(index + 1).padStart(2, "0");
    item.querySelector("h3").textContent = task.title;
    item.querySelector(".status").textContent = task.completed ? "COMPLETED" : dueLabel(task.due);
    item.querySelector(".meta").textContent = `${task.course} · ${task.spent}/${task.effort} min · importance ${task.importance}`;
    item.querySelector(".progress-track span").style.width = `${percent}%`;
    item.querySelector(".work-button").disabled = task.completed;
    item.querySelector(".done-button").textContent = task.completed ? "Reopen" : "Done";
    taskList.append(item);
  });

  renderPlan(tasks);
  saveState();
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value;
  return node.innerHTML;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  state.tasks.push({
    id: crypto.randomUUID(),
    title: data.get("title").trim(),
    course: data.get("course").trim(),
    due: data.get("due"),
    effort: Number(data.get("effort")),
    spent: 0,
    importance: Number(data.get("importance")),
    completed: false
  });
  form.reset();
  importanceInput.value = "3";
  importanceValue.textContent = "3";
  document.querySelector("#task-due").value = hoursFromNow(48);
  render();
});

taskList.addEventListener("click", (event) => {
  const item = event.target.closest(".task-item");
  if (!item) return;
  const task = state.tasks.find((entry) => entry.id === item.dataset.id);
  if (!task) return;

  if (event.target.closest(".work-button")) task.spent = Math.min(task.effort, task.spent + 25);
  if (event.target.closest(".done-button")) task.completed = !task.completed;
  if (event.target.closest(".remove-button")) state.tasks = state.tasks.filter((entry) => entry.id !== task.id);
  if (task.spent >= task.effort) task.completed = true;
  render();
});

capacitySelect.addEventListener("change", () => {
  state.capacity = Number(capacitySelect.value);
  render();
});

importanceInput.addEventListener("input", () => {
  importanceValue.textContent = importanceInput.value;
});

document.querySelector("#clear-completed").addEventListener("click", () => {
  state.tasks = state.tasks.filter((task) => !task.completed);
  render();
});

document.querySelector("#export-button").addEventListener("click", () => {
  const rows = [["Task", "Course", "Due", "Estimated minutes", "Completed minutes", "Status"]];
  state.tasks.forEach((task) => rows.push([task.title, task.course, task.due, task.effort, task.spent, task.completed ? "Completed" : "Open"]));
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "taskline-study-queue.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

document.querySelector("#task-due").value = hoursFromNow(48);
render();
