const tg = window.Telegram.WebApp;
tg.expand();
tg.ready();

let USER_ROLE = "user";
let EVENTS = [];
let FORMS = [];
let TEMPLATES = [];
let CURRENT_EVENT = null;

const pageTitle = document.getElementById("page-title");
const pageContainer = document.getElementById("page-container");

function showLoader() {
  const l = document.getElementById("loader");
  if (l) l.style.display = "flex";
}
function hideLoader() {
  const l = document.getElementById("loader");
  if (l) l.style.display = "none";
}
function showToast(message, type = "success", timeout = 3000) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), timeout);
}

function requestUserRole() {
  tg.sendData(JSON.stringify({ action: "get_role" }));
}

function applyRoleUI() {
  document.querySelectorAll(".admin-only").forEach(el => el.style.display = "none");
  document.querySelectorAll(".staff-only").forEach(el => el.style.display = "none");

  if (USER_ROLE === "admin") {
    document.querySelectorAll(".admin-only").forEach(el => el.style.display = "block");
    document.querySelectorAll(".staff-only").forEach(el => el.style.display = "block");
    return;
  }
  if (USER_ROLE === "moderator" || USER_ROLE === "organizer") {
    document.querySelectorAll(".staff-only").forEach(el => el.style.display = "block");
    return;
  }
  // user -> nothing extra
}

function requestEvents() {
  showLoader();
  tg.sendData(JSON.stringify({ action: "get_events" }));
}

function requestForms() {
  showLoader();
  tg.sendData(JSON.stringify({ action: "get_forms" }));
}

function requestTemplates() {
  showLoader();
  tg.sendData(JSON.stringify({ action: "get_templates" }));
}

function requestMyForms() {
  showLoader();
  tg.sendData(JSON.stringify({ action: "get_my_forms" }));
}

tg.onEvent("message", (event) => {
  try {
    const data = JSON.parse(event.data);

    if (data.type === "role") {
      USER_ROLE = data.role || "user";
      applyRoleUI();
      showToast(`Роль: ${USER_ROLE}`, "success", 1200);
      return;
    }

    if (data.type === "events") {
      hideLoader();
      EVENTS = data.events || [];
      renderEvents();
      return;
    }

    if (data.type === "forms") {
      hideLoader();
      FORMS = data.forms || [];
      renderForms();
      return;
    }

    if (data.type === "templates") {
      hideLoader();
      TEMPLATES = data.templates || [];
      renderTemplates();
      return;
    }

    if (data.type === "my_forms") {
      hideLoader();
      renderMyForms(data.forms || []);
      return;
    }

    if (data.type === "error") {
      hideLoader();
      showToast(data.message || "Ошибка", "error", 4000);
      return;
    }

    if (data.type === "ok") {
      hideLoader();
      if (data.action === "event_deleted") {
        showToast("Событие перемещено в архив", "success");
        openPage("events");
        return;
      }
      showToast("Готово", "success");
      // универсально обновляем текущую страницу
      if (CURRENT_EVENT) requestEvents();
      return;
    }

  } catch (e) {
    // ignore non-json
  }
});

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => openPage(btn.dataset.page));
});

function openPage(page) {
  CURRENT_EVENT = null;

  switch (page) {
    case "events":
      pageTitle.textContent = "События";
      pageContainer.innerHTML = `<div class="events-grid" id="eventsGrid">Загрузка...</div>`;
      requestEvents();
      break;

    case "myforms":
      pageTitle.textContent = "Мои формы";
      pageContainer.innerHTML = `<div id="myFormsList">Загрузка...</div>`;
      requestMyForms();
      break;

    case "forms":
      pageTitle.textContent = "Формы";
      pageContainer.innerHTML = `<div id="formsList">Загрузка...</div>`;
      requestForms();
      break;

    case "templates":
      pageTitle.textContent = "Шаблоны форм";
      pageContainer.innerHTML = `
        <button class="nav-btn" onclick="createTemplate()">Создать шаблон</button>
        <div id="templatesList">Загрузка...</div>
      `;
      requestTemplates();
      break;

    case "roles":
      pageTitle.textContent = "Роли";
      pageContainer.innerHTML = "Управление ролями будет добавлено следующим модулем.";
      break;

    case "settings":
      pageTitle.textContent = "Настройки";
      pageContainer.innerHTML = "Настройки будут добавлены следующим модулем.";
      break;
  }
}

function renderEvents() {
  const grid = document.getElementById("eventsGrid");
  if (!grid) return;

  if (!EVENTS.length) {
    grid.innerHTML = "Событий нет.";
    return;
  }

  grid.innerHTML = "";
  EVENTS.forEach(ev => {
    const card = document.createElement("div");
    card.className = "event-card";

    const title = document.createElement("div");
    title.className = "event-title";
    title.textContent = ev.title || "Без названия";

    const dates = document.createElement("div");
    dates.className = "event-dates";
    dates.textContent = `${ev.cycle_start || ev.datetime} → ${ev.cycle_end || ""} UTC`;

    card.appendChild(title);
    card.appendChild(dates);

    if (ev.tags && ev.tags.length > 0) {
      const tagsWrap = document.createElement("div");
      tagsWrap.className = "event-tags";
      ev.tags.forEach(tag => {
        const span = document.createElement("span");
        span.className = "event-tag";
        span.textContent = tag;
        tagsWrap.appendChild(span);
      });
      card.appendChild(tagsWrap);
    }

    card.onclick = () => openEventDetails(ev);
    grid.appendChild(card);
  });
}

function openEventDetails(ev) {
  CURRENT_EVENT = ev;
  const isStaff = ["admin", "moderator", "organizer"].includes(USER_ROLE);

  pageTitle.textContent = ev.title || "Событие";
  pageContainer.innerHTML = `
    <div class="event-card" style="cursor: default;">
      <div class="event-title">${ev.title || ""}</div>
      <div class="event-dates">${ev.cycle_start || ""} → ${ev.cycle_end || ""} UTC</div>
      <p>${ev.description || "Описание отсутствует."}</p>

      <div class="edit-grid">
        ${isStaff ? `
          <button class="edit-btn" onclick="editField('title')">Название</button>
          <button class="edit-btn" onclick="editField('type')">Тип</button>

          <button class="edit-btn" onclick="editField('cycle_start')">Дата начала</button>
          <button class="edit-btn" onclick="editField('cycle_end')">Дата конца</button>

          <button class="edit-btn" onclick="editField('duration_hours')">Длительность</button>
          <button class="edit-btn" onclick="editField('repeat_interval_hours')">Повтор</button>

          <button class="edit-btn" onclick="editField('description')">Описание</button>
          <button class="edit-btn" onclick="editField('tags')">Теги</button>

          ${(USER_ROLE === "admin" || USER_ROLE === "moderator") ? `
            <button class="edit-btn" onclick="deleteEvent()">Удалить</button>
          ` : ``}
        ` : `
          <div style="grid-column: span 2; color: var(--text-dim);">
            Доступно только для просмотра.
          </div>
        `}
        <button class="edit-btn edit-back" onclick="openPage('events')">⬅ Назад</button>
      </div>
    </div>
  `;
}

function editField(field) {
  if (!CURRENT_EVENT) return;

  let hint = "";
  if (field === "cycle_start" || field === "cycle_end") hint = "Формат: YYYY-MM-DD HH:MM (UTC)";
  if (field === "duration_hours") hint = "Часы (целое число, >=0)";
  if (field === "repeat_interval_hours") hint = "Часы повтора (0 = без повтора)";
  if (field === "tags") hint = "Теги через запятую";

  const current = CURRENT_EVENT[field] ?? "";
  const value = prompt(`Новое значение для "${field}". ${hint}`, current);
  if (value === null) return;

  let payloadValue = value;
  if (field === "tags") {
    payloadValue = value.split(",").map(t => t.trim()).filter(Boolean);
  }

  showLoader();
  tg.sendData(JSON.stringify({
    action: "update_event_field",
    event_id: CURRENT_EVENT.id,
    field: field,
    value: payloadValue
  }));
}

function deleteEvent() {
  if (!CURRENT_EVENT) return;
  const ok = window.confirm(`Удалить событие "${CURRENT_EVENT.title}"?\n\nСобытие уйдёт в архив.`);
  if (!ok) return;

  showLoader();
  tg.sendData(JSON.stringify({ action: "delete_event", event_id: CURRENT_EVENT.id }));
}

function renderForms() {
  const box = document.getElementById("formsList");
  if (!box) return;

  const active = FORMS.filter(f => f.active !== false);
  if (!active.length) {
    box.innerHTML = "Активных форм нет.";
    return;
  }

  box.innerHTML = "";
  active.forEach(f => {
    const div = document.createElement("div");
    div.className = "form-card";
    div.innerHTML = `
      <b>${f.name}</b>
      <div style="color: var(--text-dim); font-size: 13px;">ID: ${f.id}</div>
      <div class="form-actions">
        <button class="small-btn" onclick="exportForm(${f.id})">Экспорт</button>
        <button class="small-btn" onclick="deleteForm(${f.id})">Удалить</button>
      </div>
    `;
    box.appendChild(div);
  });
}

function deleteForm(id) {
  const ok = window.confirm("Удалить (закрыть) форму?");
  if (!ok) return;
  showLoader();
  tg.sendData(JSON.stringify({ action: "delete_form", form_id: id }));
}

function exportForm(id) {
  showLoader();
  tg.sendData(JSON.stringify({ action: "export_form", form_id: id }));
}

function renderTemplates() {
  const box = document.getElementById("templatesList");
  if (!box) return;

  if (!TEMPLATES.length) {
    box.innerHTML = "Шаблонов нет.";
    return;
  }

  box.innerHTML = "";
  TEMPLATES.forEach(t => {
    const d = document.createElement("div");
    d.className = "form-card";
    d.innerHTML = `<b>${t.name}</b><div style="color: var(--text-dim); font-size:13px;">${(t.questions || []).length} вопросов</div>`;
    box.appendChild(d);
  });
}

function createTemplate() {
  const name = prompt("Название шаблона");
  if (!name) return;
  const qs = prompt("Вопросы (каждый с новой строки)");
  if (!qs) return;

  const questions = qs.split("\n").map(q => q.trim()).filter(Boolean);
  showLoader();
  tg.sendData(JSON.stringify({ action: "create_template", name, questions }));
}

function renderMyForms(forms) {
  const box = document.getElementById("myFormsList");
  if (!box) return;

  if (!forms.length) {
    box.innerHTML = "Вы ещё не заполняли формы.";
    return;
  }

  box.innerHTML = "";
  forms.forEach(r => {
    const d = document.createElement("div");
    d.className = "form-card";
    const ts = r.timestamp ? new Date(r.timestamp).toUTCString() : "";
    d.innerHTML = `<b>${r.form_name || "Форма"}</b><div style="color: var(--text-dim); font-size:13px;">${ts}</div>`;
    box.appendChild(d);
  });
}

// старт
requestUserRole();
openPage("events");
