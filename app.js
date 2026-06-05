const STORAGE_KEY = "ie-superintendent-control-center-v2";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const state = loadState();
let pendingPunchPhoto = "";

const q = (selector) => document.querySelector(selector);
const todayIso = () => new Date().toISOString().slice(0, 10);
const parseLocalDate = (value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const formatDate = (value) => value ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(parseLocalDate(value)) : "—";

function loadState() {
  const emptyState = { punches: [], sipps: [], startups: [], lessons: [] };
  try {
    return { ...emptyState, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return emptyState;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return crypto.randomUUID();
}

function escapeText(value = "") {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function isPunchOpen(punch) {
  return punch.status !== "Closed";
}

function isPunchOverdue(punch) {
  return isPunchOpen(punch) && parseLocalDate(punch.dueDate) < parseLocalDate(todayIso());
}

function isSippOpen(sipp) {
  return sipp.approvalStatus !== "Approved";
}

function startupPercent(startup) {
  const checks = [startup.fatComplete, startup.satComplete, startup.loopCheckComplete, startup.functionalTestComplete, startup.readyForStartup];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function startupReadinessPercent() {
  if (!state.startups.length) return 0;
  const total = state.startups.reduce((sum, startup) => sum + startupPercent(startup), 0);
  return Math.round(total / state.startups.length);
}

function matchesSearch(record, query, fields) {
  if (!query) return true;
  return fields.some((field) => String(record[field] || "").toLowerCase().includes(query));
}

function statusClass(value) {
  if (["High", "Rejected", "Blocked"].includes(value)) return "High";
  if (["Medium", "Submitted", "Draft", "In Progress"].includes(value)) return "Medium";
  if (["Low", "Approved", "Closed"].includes(value)) return "Low";
  return "";
}

function card({ title, badges = [], body = "", details = [], photo = "", actions = [] }, extraClass = "") {
  const badgeHtml = badges.map((badge) => `<span class="pill ${escapeText(statusClass(badge) || badge.className || "")}">${escapeText(badge.label || badge)}</span>`).join("");
  const detailHtml = details.map(([label, value]) => `<div><dt>${escapeText(label)}</dt><dd>${escapeText(value)}</dd></div>`).join("");
  const actionHtml = actions.map((action) => `<button class="${action.className}" data-action="${action.action}" data-id="${action.id}" type="button">${escapeText(action.label)}</button>`).join("");
  return `
    <article class="record-card ${extraClass}">
      <div class="card-header">${badgeHtml}</div>
      <h3>${escapeText(title)}</h3>
      ${body ? `<p class="muted">${escapeText(body)}</p>` : ""}
      ${photo ? `<img class="card-photo" src="${photo}" alt="Field attachment for ${escapeText(title)}" loading="lazy" />` : ""}
      <dl>${detailHtml}</dl>
      ${actions.length ? `<div class="card-actions">${actionHtml}</div>` : ""}
    </article>`;
}

function empty(message) {
  return `<p class="empty-state">${escapeText(message)}</p>`;
}

function renderDashboard() {
  const openPunches = state.punches.filter(isPunchOpen).length;
  const overduePunches = state.punches.filter(isPunchOverdue).length;
  const openSipps = state.sipps.filter(isSippOpen).length;
  const readiness = startupReadinessPercent();

  q("#openPunchesMetric").textContent = openPunches;
  q("#overduePunchesMetric").textContent = overduePunches;
  q("#openSippsMetric").textContent = openSipps;
  q("#startupReadinessMetric").textContent = `${readiness}%`;

  const overdue = state.punches.filter(isPunchOverdue).sort((a, b) => parseLocalDate(a.dueDate) - parseLocalDate(b.dueDate));
  q("#overduePunchList").innerHTML = overdue.length ? overdue.map(renderPunchCard).join("") : empty("No overdue punches. Current punch list is under control.");
}

function renderPunchCard(punch) {
  return card({
    title: `${punch.area} · ${punch.system}`,
    badges: [punch.priority, { label: punch.status, className: isPunchOverdue(punch) ? "overdue" : "" }],
    body: punch.description,
    photo: punch.photo,
    details: [
      ["Contractor", punch.contractor],
      ["Assigned To", punch.assignedTo],
      ["Due Date", `${formatDate(punch.dueDate)}${isPunchOverdue(punch) ? " · overdue" : ""}`],
    ],
    actions: [
      { label: "Edit", action: "edit-punch", id: punch.id, className: "ghost-button" },
      { label: "Close", action: "close-punch", id: punch.id, className: "ghost-button" },
      { label: "Delete", action: "delete-punch", id: punch.id, className: "delete-button" },
    ],
  }, isPunchOverdue(punch) ? "overdue" : "");
}

function renderPunches() {
  const query = q("#punchSearch").value.trim().toLowerCase();
  const punches = state.punches
    .filter((punch) => matchesSearch(punch, query, ["area", "system", "contractor", "description", "assignedTo", "status", "priority"]))
    .sort((a, b) => parseLocalDate(a.dueDate) - parseLocalDate(b.dueDate));
  q("#punchList").innerHTML = punches.length ? punches.map(renderPunchCard).join("") : empty("No punches match the current search.");
}

function renderSippCard(sipp) {
  return card({
    title: sipp.sippNumber,
    badges: [{ label: sipp.approvalStatus, className: isSippOpen(sipp) ? "pending" : "ready" }],
    body: sipp.description,
    details: [["System", sipp.system], ["Planned", formatDate(sipp.plannedDate)], ["Actual", formatDate(sipp.actualDate)]],
    actions: [
      { label: "Edit", action: "edit-sipp", id: sipp.id, className: "ghost-button" },
      { label: "Approve", action: "approve-sipp", id: sipp.id, className: "ghost-button" },
      { label: "Delete", action: "delete-sipp", id: sipp.id, className: "delete-button" },
    ],
  });
}

function renderSipps() {
  const query = q("#sippSearch").value.trim().toLowerCase();
  const sipps = state.sipps.filter((sipp) => matchesSearch(sipp, query, ["sippNumber", "system", "description", "approvalStatus"]));
  q("#sippList").innerHTML = sipps.length ? sipps.map(renderSippCard).join("") : empty("No SIPPs match the current search.");
}

function renderStartupCard(startup) {
  const percent = startupPercent(startup);
  return card({
    title: startup.system,
    badges: [{ label: `${percent}% Ready`, className: percent === 100 ? "ready" : "pending" }],
    details: [
      ["Owner", startup.owner],
      ["FAT Complete", startup.fatComplete ? "Yes" : "No"],
      ["SAT Complete", startup.satComplete ? "Yes" : "No"],
      ["Loop Check Complete", startup.loopCheckComplete ? "Yes" : "No"],
      ["Functional Test Complete", startup.functionalTestComplete ? "Yes" : "No"],
      ["Ready for Startup", startup.readyForStartup ? "Yes" : "No"],
    ],
    actions: [
      { label: "Edit", action: "edit-startup", id: startup.id, className: "ghost-button" },
      { label: "Mark Ready", action: "ready-startup", id: startup.id, className: "ghost-button" },
      { label: "Delete", action: "delete-startup", id: startup.id, className: "delete-button" },
    ],
  }).replace("<dl>", `<div class="readiness-bar" aria-label="${percent}% complete"><span style="width:${percent}%"></span></div><dl>`);
}

function renderStartups() {
  const query = q("#startupSearch").value.trim().toLowerCase();
  const startups = state.startups.filter((startup) => matchesSearch(startup, query, ["system", "owner"]));
  q("#startupList").innerHTML = startups.length ? startups.map(renderStartupCard).join("") : empty("No startup checklists match the current search.");
}

function renderLessonCard(lesson) {
  return card({
    title: lesson.system,
    badges: [formatDate(lesson.date)],
    body: lesson.description,
    details: [["Recommendation", lesson.recommendation]],
    actions: [
      { label: "Edit", action: "edit-lesson", id: lesson.id, className: "ghost-button" },
      { label: "Delete", action: "delete-lesson", id: lesson.id, className: "delete-button" },
    ],
  });
}

function renderLessons() {
  const query = q("#lessonSearch").value.trim().toLowerCase();
  const lessons = state.lessons
    .filter((lesson) => matchesSearch(lesson, query, ["date", "system", "description", "recommendation"]))
    .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  q("#lessonList").innerHTML = lessons.length ? lessons.map(renderLessonCard).join("") : empty("No lessons match the current search.");
}

function renderReport() {
  const readiness = startupReadinessPercent();
  q("#reportPreview").innerHTML = [
    ["Open Punches", state.punches.filter(isPunchOpen).length],
    ["Overdue Punches", state.punches.filter(isPunchOverdue).length],
    ["Open SIPPs", state.sipps.filter(isSippOpen).length],
    ["Startup Readiness %", `${readiness}%`],
    ["Lessons Captured", state.lessons.length],
    ["Photo Attachments", state.punches.filter((punch) => punch.photo).length],
  ].map(([label, value]) => `<article class="report-block"><strong>${escapeText(String(value))}</strong><span>${escapeText(label)}</span></article>`).join("");
}

function renderAll() {
  renderDashboard();
  renderPunches();
  renderSipps();
  renderStartups();
  renderLessons();
  renderReport();
}

function resetPunchForm() {
  q("#punchForm").reset();
  q("#punchId").value = "";
  q("#punchDueDate").value = todayIso();
  q("#punchPriority").value = "High";
  q("#punchStatus").value = "Open";
  pendingPunchPhoto = "";
  q("#punchPhotoPreview").classList.add("hidden");
  q("#punchPhotoPreview").removeAttribute("src");
}

function resetSippForm() {
  q("#sippForm").reset();
  q("#sippId").value = "";
  q("#sippPlannedDate").value = todayIso();
}

function resetStartupForm() {
  q("#startupForm").reset();
  q("#startupId").value = "";
}

function resetLessonForm() {
  q("#lessonForm").reset();
  q("#lessonId").value = "";
  q("#lessonDate").value = todayIso();
}

function upsert(collection, record) {
  const index = state[collection].findIndex((item) => item.id === record.id);
  if (index >= 0) state[collection][index] = record;
  else state[collection].unshift(record);
  saveState();
  renderAll();
}

function remove(collection, id) {
  state[collection] = state[collection].filter((item) => item.id !== id);
  saveState();
  renderAll();
}

function handlePunchSubmit(event) {
  event.preventDefault();
  const existing = state.punches.find((punch) => punch.id === q("#punchId").value);
  upsert("punches", {
    id: q("#punchId").value || uid(),
    area: q("#punchArea").value.trim(),
    system: q("#punchSystem").value.trim(),
    contractor: q("#punchContractor").value.trim(),
    assignedTo: q("#punchAssignedTo").value.trim(),
    description: q("#punchDescription").value.trim(),
    priority: q("#punchPriority").value,
    dueDate: q("#punchDueDate").value,
    status: q("#punchStatus").value,
    photo: pendingPunchPhoto || existing?.photo || "",
    updatedAt: new Date().toISOString(),
  });
  resetPunchForm();
}

function handleSippSubmit(event) {
  event.preventDefault();
  upsert("sipps", {
    id: q("#sippId").value || uid(),
    sippNumber: q("#sippNumber").value.trim(),
    system: q("#sippSystem").value.trim(),
    description: q("#sippDescription").value.trim(),
    approvalStatus: q("#sippApprovalStatus").value,
    plannedDate: q("#sippPlannedDate").value,
    actualDate: q("#sippActualDate").value,
    updatedAt: new Date().toISOString(),
  });
  resetSippForm();
}

function handleStartupSubmit(event) {
  event.preventDefault();
  upsert("startups", {
    id: q("#startupId").value || uid(),
    system: q("#startupSystem").value.trim(),
    owner: q("#startupOwner").value.trim(),
    fatComplete: q("#fatComplete").checked,
    satComplete: q("#satComplete").checked,
    loopCheckComplete: q("#loopCheckComplete").checked,
    functionalTestComplete: q("#functionalTestComplete").checked,
    readyForStartup: q("#readyForStartup").checked,
    updatedAt: new Date().toISOString(),
  });
  resetStartupForm();
}

function handleLessonSubmit(event) {
  event.preventDefault();
  upsert("lessons", {
    id: q("#lessonId").value || uid(),
    date: q("#lessonDate").value,
    system: q("#lessonSystem").value.trim(),
    description: q("#lessonDescription").value.trim(),
    recommendation: q("#lessonRecommendation").value.trim(),
    updatedAt: new Date().toISOString(),
  });
  resetLessonForm();
}

function editPunch(id) {
  const punch = state.punches.find((item) => item.id === id);
  if (!punch) return;
  activateTab("punchModule");
  q("#punchId").value = punch.id;
  q("#punchArea").value = punch.area;
  q("#punchSystem").value = punch.system;
  q("#punchContractor").value = punch.contractor;
  q("#punchAssignedTo").value = punch.assignedTo;
  q("#punchDescription").value = punch.description;
  q("#punchPriority").value = punch.priority;
  q("#punchDueDate").value = punch.dueDate;
  q("#punchStatus").value = punch.status;
  pendingPunchPhoto = punch.photo || "";
  if (pendingPunchPhoto) {
    q("#punchPhotoPreview").src = pendingPunchPhoto;
    q("#punchPhotoPreview").classList.remove("hidden");
  }
  q("#punchHeading").scrollIntoView({ behavior: "smooth" });
}

function editSipp(id) {
  const sipp = state.sipps.find((item) => item.id === id);
  if (!sipp) return;
  activateTab("sippModule");
  q("#sippId").value = sipp.id;
  q("#sippNumber").value = sipp.sippNumber;
  q("#sippSystem").value = sipp.system;
  q("#sippDescription").value = sipp.description;
  q("#sippApprovalStatus").value = sipp.approvalStatus;
  q("#sippPlannedDate").value = sipp.plannedDate;
  q("#sippActualDate").value = sipp.actualDate || "";
  q("#sippHeading").scrollIntoView({ behavior: "smooth" });
}

function editStartup(id) {
  const startup = state.startups.find((item) => item.id === id);
  if (!startup) return;
  activateTab("startupModule");
  q("#startupId").value = startup.id;
  q("#startupSystem").value = startup.system;
  q("#startupOwner").value = startup.owner;
  q("#fatComplete").checked = startup.fatComplete;
  q("#satComplete").checked = startup.satComplete;
  q("#loopCheckComplete").checked = startup.loopCheckComplete;
  q("#functionalTestComplete").checked = startup.functionalTestComplete;
  q("#readyForStartup").checked = startup.readyForStartup;
  q("#startupHeading").scrollIntoView({ behavior: "smooth" });
}

function editLesson(id) {
  const lesson = state.lessons.find((item) => item.id === id);
  if (!lesson) return;
  activateTab("lessonsModule");
  q("#lessonId").value = lesson.id;
  q("#lessonDate").value = lesson.date;
  q("#lessonSystem").value = lesson.system;
  q("#lessonDescription").value = lesson.description;
  q("#lessonRecommendation").value = lesson.recommendation;
  q("#lessonHeading").scrollIntoView({ behavior: "smooth" });
}

function handleCardAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "edit-punch") editPunch(id);
  if (action === "close-punch") {
    const punch = state.punches.find((item) => item.id === id);
    if (punch) upsert("punches", { ...punch, status: "Closed", updatedAt: new Date().toISOString() });
  }
  if (action === "delete-punch") remove("punches", id);
  if (action === "edit-sipp") editSipp(id);
  if (action === "approve-sipp") {
    const sipp = state.sipps.find((item) => item.id === id);
    if (sipp) upsert("sipps", { ...sipp, approvalStatus: "Approved", actualDate: sipp.actualDate || todayIso() });
  }
  if (action === "delete-sipp") remove("sipps", id);
  if (action === "edit-startup") editStartup(id);
  if (action === "ready-startup") {
    const startup = state.startups.find((item) => item.id === id);
    if (startup) upsert("startups", { ...startup, fatComplete: true, satComplete: true, loopCheckComplete: true, functionalTestComplete: true, readyForStartup: true });
  }
  if (action === "delete-startup") remove("startups", id);
  if (action === "edit-lesson") editLesson(id);
  if (action === "delete-lesson") remove("lessons", id);
}

function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const maxSize = 1280;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handlePhotoChange(event) {
  const [file] = event.target.files;
  if (!file) return;
  pendingPunchPhoto = await compressPhoto(file);
  q("#punchPhotoPreview").src = pendingPunchPhoto;
  q("#punchPhotoPreview").classList.remove("hidden");
}

function activateTab(tabId) {
  document.querySelectorAll(".module").forEach((module) => module.classList.toggle("active", module.id === tabId));
  document.querySelectorAll(".tab-button").forEach((button) => button.classList.toggle("active", button.dataset.tab === tabId));
}

function seedDemoData() {
  const dateFromOffset = (days) => new Date(Date.now() + days * ONE_DAY_MS).toISOString().slice(0, 10);
  state.punches = [
    { id: uid(), area: "Area 200", system: "DCS Cabinet 2", contractor: "Alpha Electric", description: "Rework cable tags to match latest loop folder before turnover walkdown.", priority: "High", dueDate: dateFromOffset(-2), status: "Open", assignedTo: "J. Rivera", photo: "" },
    { id: uid(), area: "MCC Room", system: "MCC-03", contractor: "Beta Controls", description: "Replace missing engraved nameplates and verify breaker schedule.", priority: "Medium", dueDate: dateFromOffset(4), status: "In Progress", assignedTo: "S. Patel", photo: "" },
  ];
  state.sipps = [
    { id: uid(), sippNumber: "SIPP-00142", system: "Area B Lighting", description: "SIPP package for lighting energization and insulation checks.", approvalStatus: "Submitted", plannedDate: dateFromOffset(2), actualDate: "" },
    { id: uid(), sippNumber: "SIPP-00136", system: "PLC Panels", description: "Panel power and grounding pre-startup package.", approvalStatus: "Approved", plannedDate: dateFromOffset(-5), actualDate: dateFromOffset(-4) },
  ];
  state.startups = [
    { id: uid(), system: "Pump P-1402", owner: "Startup Lead", fatComplete: true, satComplete: true, loopCheckComplete: true, functionalTestComplete: false, readyForStartup: false },
    { id: uid(), system: "Analyzer Shelter", owner: "I&E Superintendent", fatComplete: true, satComplete: false, loopCheckComplete: false, functionalTestComplete: false, readyForStartup: false },
  ];
  state.lessons = [
    { id: uid(), date: dateFromOffset(-7), system: "Cable Pulls", description: "Megger results were not uploaded before pull-card signoff.", recommendation: "Make test-result upload a hard gate in the contractor kickoff checklist." },
  ];
  saveState();
  renderAll();
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Service worker registration failed", error));
  }
}

q("#punchForm").addEventListener("submit", handlePunchSubmit);
q("#sippForm").addEventListener("submit", handleSippSubmit);
q("#startupForm").addEventListener("submit", handleStartupSubmit);
q("#lessonForm").addEventListener("submit", handleLessonSubmit);
q("#resetPunchFormButton").addEventListener("click", resetPunchForm);
q("#resetSippFormButton").addEventListener("click", resetSippForm);
q("#resetStartupFormButton").addEventListener("click", resetStartupForm);
q("#resetLessonFormButton").addEventListener("click", resetLessonForm);
q("#punchPhoto").addEventListener("change", handlePhotoChange);
q("#seedDemoButton").addEventListener("click", seedDemoData);
q("#exportButton").addEventListener("click", () => window.print());
document.addEventListener("click", handleCardAction);
document.querySelectorAll(".tab-button").forEach((button) => button.addEventListener("click", () => activateTab(button.dataset.tab)));
["#punchSearch", "#sippSearch", "#startupSearch", "#lessonSearch"].forEach((selector) => q(selector).addEventListener("input", renderAll));

resetPunchForm();
resetSippForm();
resetStartupForm();
resetLessonForm();
renderAll();
registerServiceWorker();
