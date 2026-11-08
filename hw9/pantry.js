const STORAGE_KEY = "pantry-note-v1";

const sampleItems = [
  { id: "sample-rice", name: "Brown rice", category: "Dry goods", quantity: 2, expiry: offsetDate(45) },
  { id: "sample-milk", name: "Oat milk", category: "Drinks", quantity: 3, expiry: offsetDate(5) },
  { id: "sample-spinach", name: "Frozen spinach", category: "Frozen", quantity: 1, expiry: offsetDate(120) }
];

const form = document.querySelector("#item-form");
const rows = document.querySelector("#inventory-rows");
const emptyState = document.querySelector("#empty-state");
const summary = document.querySelector("#inventory-summary");
const search = document.querySelector("#search");
const filter = document.querySelector("#status-filter");
const sortButton = document.querySelector("#toggle-sort");
const expiryInput = document.querySelector("#item-expiry");

let items = readItems();
let ascending = true;

expiryInput.value = offsetDate(14);
render();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  items.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name: String(data.get("name")).trim(),
    category: String(data.get("category")),
    quantity: Number(data.get("quantity")),
    expiry: String(data.get("expiry"))
  });
  saveItems();
  form.reset();
  document.querySelector("#item-quantity").value = "1";
  expiryInput.value = offsetDate(14);
  document.querySelector("#item-name").focus();
  render();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  items = items.filter((item) => item.id !== button.dataset.delete);
  saveItems();
  render();
});

search.addEventListener("input", render);
filter.addEventListener("change", render);

sortButton.addEventListener("click", () => {
  ascending = !ascending;
  sortButton.textContent = ascending ? "Expiry: soonest first" : "Expiry: latest first";
  render();
});

document.querySelector("#load-sample").addEventListener("click", () => {
  items = sampleItems.map((item) => ({ ...item }));
  saveItems();
  render();
});

document.querySelector("#remove-expired").addEventListener("click", () => {
  items = items.filter((item) => getStatus(item.expiry).key !== "expired");
  saveItems();
  render();
});

document.querySelector("#export-data").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "pantry-note.json";
  link.click();
  URL.revokeObjectURL(link.href);
});

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedStatus = filter.value;
  const visible = items
    .filter((item) => {
      const status = getStatus(item.expiry).key;
      const matchesQuery = `${item.name} ${item.category}`.toLowerCase().includes(query);
      const matchesStatus = selectedStatus === "all" || selectedStatus === status;
      return matchesQuery && matchesStatus;
    })
    .sort((a, b) => ascending ? a.expiry.localeCompare(b.expiry) : b.expiry.localeCompare(a.expiry));

  rows.replaceChildren(...visible.map(createRow));
  emptyState.hidden = visible.length > 0;

  const expiring = items.filter((item) => getStatus(item.expiry).key === "soon").length;
  const expired = items.filter((item) => getStatus(item.expiry).key === "expired").length;
  summary.textContent = `${items.length} items · ${expiring} due soon · ${expired} expired`;
}

function createRow(item) {
  const status = getStatus(item.expiry);
  const row = document.createElement("tr");
  row.innerHTML = `
    <td>${escapeHtml(item.name)}</td>
    <td>${escapeHtml(item.category)}</td>
    <td>${item.quantity}</td>
    <td>${formatDate(item.expiry)}</td>
    <td><span class="status ${status.key}">${status.label}</span></td>
    <td><button class="delete-item" type="button" data-delete="${item.id}">Delete</button></td>
  `;
  return row;
}

function getStatus(expiry) {
  const days = daysUntil(expiry);
  if (days < 0) return { key: "expired", label: `Expired ${Math.abs(days)}d ago` };
  if (days <= 7) return { key: "soon", label: days === 0 ? "Due today" : `${days}d left` };
  return { key: "fresh", label: `${days}d left` };
}

function daysUntil(value) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${value}T00:00:00`);
  return Math.round((target - today) / 86400000);
}

function offsetDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

function readItems() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored : sampleItems.map((item) => ({ ...item }));
  } catch {
    return sampleItems.map((item) => ({ ...item }));
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
