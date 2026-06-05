const STORAGE_KEY = "ie-superintendent-items-v1";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const form = document.querySelector("#itemForm");
const fields = {
  id: document.querySelector("#itemId"),
  type: document.querySelector("#itemType"),
  title: document.querySelector("#itemTitle"),
  owner: document.querySelector("#itemOwner"),
  dueDate: document.querySelector("#itemDueDate"),
  priority: document.querySelector("#itemPriority"),
  status: document.querySelector("#itemStatus"),
  notes: document.querySelector("#itemNotes"),
};
const itemList = document.querySelector("#itemList");
const overdueList = document.querySelector("#overdueList");
const reportPreview = document.querySelector("#reportPreview");
const template = document.querySelector("#itemCardTemplate");
const searchInput = document.querySelector("#searchInput");
const typeFilter = document.querySelector("#typeFilter");
const statusFilter = document.querySelector("#statusFilter");

let items = loadItems();

function todayAtMidnight() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseDate(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateValue) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(parseDate(dateValue));
}

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function isClosed(item) {
  return item.status === "Closed";
}

function isOverdue(item) {
  return !isClosed(item) && parseDate(item.dueDate) < todayAtMidnight();
}

function isDueSoon(item) {
  const due = parseDate(item.dueDate);
  const today = todayAtMidnight();
  return !isClosed(item) && due >= today && due <= new Date(today.getTime() + WEEK_MS);
}

function wasClosedThisWeek(item) {
  if (!item.closedAt) return false;
  return new Date(item.closedAt) >= new Date(Date.now() - WEEK_MS);
}

function itemMatchesFilters(item) {
  const search = searchInput.value.trim().toLowerCase();
  const searchableText = `${item.title} ${item.owner} ${item.notes}`.toLowerCase();
  const matchesSearch = !search || searchableText.includes(search);
  const matchesType = typeFilter.value === "All" || item.type === typeFilter.value;
  const matchesStatus = statusFilter.value === "All" || item.status === statusFilter.value;
  return matchesSearch && matchesType && matchesStatus;
}

function renderMetrics() {
  document.querySelector("#overdueCount").textContent = items.filter(isOverdue).length;
  document.querySelector("#dueSoonCount").textContent = items.filter(isDueSoon).length;
  document.querySelector("#closedThisWeekCount").textContent = items.filter(wasClosedThisWeek).length;
  document.querySelector("#openCount").textContent = items.filter((item) => !isClosed(item)).length;
}

function buildCard(item) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.classList.toggle("overdue", isOverdue(item));
  card.querySelector(".type-pill").textContent = item.type;
  const priorityPill = card.querySelector(".priority-pill");
  priorityPill.textContent = item.priority;
  priorityPill.classList.add(item.priority);
  card.querySelector("h3").textContent = item.title;
  card.querySelector(".item-notes").textContent = item.notes || "No notes entered yet.";
  card.querySelector(".owner").textContent = item.owner;
  card.querySelector(".due-date").textContent = `${formatDate(item.dueDate)}${isOverdue(item) ? " · overdue" : ""}`;
  card.querySelector(".status").textContent = item.status;
  card.querySelector(".edit-button").addEventListener("click", () => editItem(item.id));
  card.querySelector(".close-button").addEventListener("click", () => closeItem(item.id));
  card.querySelector(".delete-button").addEventListener("click", () => deleteItem(item.id));
  return card;
}

function renderList() {
  itemList.innerHTML = "";
  const visibleItems = items.filter(itemMatchesFilters).sort((a, b) => parseDate(a.dueDate) - parseDate(b.dueDate));
  if (!visibleItems.length) {
    itemList.innerHTML = '<p class="empty-state">No items match the current filters.</p>';
    return;
  }
  visibleItems.forEach((item) => itemList.append(buildCard(item)));
}

function renderOverdue() {
  overdueList.innerHTML = "";
  const overdueItems = items.filter(isOverdue).sort((a, b) => parseDate(a.dueDate) - parseDate(b.dueDate));
  if (!overdueItems.length) {
    overdueList.innerHTML = '<p class="empty-state">No overdue items. Keep driving completions.</p>';
    return;
  }
  overdueItems.forEach((item) => overdueList.append(buildCard(item)));
}

function renderReportPreview() {
  const areas = ["Punch List", "SIPP", "Startup Checklist", "Lessons Learned", "Contractor Action Item"];
  reportPreview.innerHTML = areas.map((area) => {
    const areaItems = items.filter((item) => item.type === area);
    const open = areaItems.filter((item) => !isClosed(item)).length;
    const overdue = areaItems.filter(isOverdue).length;
    return `<article class="report-block"><strong>${open}</strong><span>${area}</span><p>${overdue} overdue</p></article>`;
  }).join("");
}

function render() {
  renderMetrics();
  renderOverdue();
  renderList();
  renderReportPreview();
}

function resetForm() {
  form.reset();
  fields.id.value = "";
  fields.dueDate.value = new Date().toISOString().slice(0, 10);
  fields.priority.value = "High";
  fields.status.value = "Open";
}

function itemFromForm() {
  const existing = items.find((item) => item.id === fields.id.value);
  const statusChangedToClosed = fields.status.value === "Closed" && existing?.status !== "Closed";
  return {
    id: fields.id.value || crypto.randomUUID(),
    type: fields.type.value,
    title: fields.title.value.trim(),
    owner: fields.owner.value.trim(),
    dueDate: fields.dueDate.value,
    priority: fields.priority.value,
    status: fields.status.value,
    notes: fields.notes.value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(),
    closedAt: statusChangedToClosed ? new Date().toISOString() : fields.status.value === "Closed" ? existing?.closedAt || new Date().toISOString() : null,
  };
}

function editItem(id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) return;
  fields.id.value = item.id;
  fields.type.value = item.type;
  fields.title.value = item.title;
  fields.owner.value = item.owner;
  fields.dueDate.value = item.dueDate;
  fields.priority.value = item.priority;
  fields.status.value = item.status;
  fields.notes.value = item.notes;
  window.scrollTo({ top: document.querySelector(".form-panel").offsetTop - 20, behavior: "smooth" });
}

function closeItem(id) {
  items = items.map((item) => item.id === id ? { ...item, status: "Closed", closedAt: new Date().toISOString() } : item);
  saveItems();
  render();
}

function deleteItem(id) {
  items = items.filter((item) => item.id !== id);
  saveItems();
  render();
}

function seedDemoData() {
  const today = todayAtMidnight();
  const dateFromOffset = (days) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  items = [
    { type: "Punch List", title: "Rework cable tags in PLC cabinet 2", owner: "Alpha Electric", dueDate: dateFromOffset(-3), priority: "High", status: "Open", notes: "Tags do not match latest loop folder. Reinspect before turnover." },
    { type: "SIPP", title: "Complete SIPP walkdown for Area B lighting", owner: "I&E QC", dueDate: dateFromOffset(2), priority: "Medium", status: "In Progress", notes: "Need scaffold release before final signoff." },
    { type: "Startup Checklist", title: "Verify permissives for pump P-1402", owner: "Startup Lead", dueDate: dateFromOffset(5), priority: "High", status: "Blocked", notes: "Waiting on operations to confirm bypass plan." },
    { type: "Lessons Learned", title: "Megger results should be uploaded before cable pull signoff", owner: "Superintendent", dueDate: dateFromOffset(0), priority: "Low", status: "Open", notes: "Add upload requirement to next contractor kickoff." },
    { type: "Contractor Action Item", title: "Submit recovery plan for conduit crew", owner: "Beta Controls", dueDate: dateFromOffset(-1), priority: "High", status: "Open", notes: "Crew missed two planned rack completions this week." },
  ].map((item) => ({ ...item, id: crypto.randomUUID(), createdAt: new Date().toISOString(), closedAt: null }));
  saveItems();
  render();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const nextItem = itemFromForm();
  items = items.some((item) => item.id === nextItem.id)
    ? items.map((item) => item.id === nextItem.id ? nextItem : item)
    : [nextItem, ...items];
  saveItems();
  resetForm();
  render();
});

[searchInput, typeFilter, statusFilter].forEach((control) => control.addEventListener("input", renderList));
document.querySelector("#resetFormButton").addEventListener("click", resetForm);
document.querySelector("#seedDemoButton").addEventListener("click", seedDemoData);
document.querySelector("#exportButton").addEventListener("click", () => window.print());

resetForm();
render();
