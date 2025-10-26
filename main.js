(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const els = {
    list: $("#list"),
    form: $("#addForm"),
    input: $("#newTodo"),
    statTotal: $("#statTotal"),
    statDone: $("#statDone"),
    filters: $$(".flt"),
  };
  const STORAGE_KEY = "ultra-todos-v1";
  let currentFilter = "all";
  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  const store = {
    read() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
      catch { return []; }
    },
    write(items) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    },
  };
  const dom = {
    li({ id, text, done }) {
      const li = document.createElement("li");
      li.className = "todo" + (done ? " done" : "");
      li.dataset.id = id;
      li.draggable = true;
      li.tabIndex = 0;
      const grab = document.createElement("span");
      grab.className = "grab";
      grab.title = "Перетягнути";
      grab.setAttribute("aria-hidden", "true");
      grab.textContent = "≡";

      const span = document.createElement("span");
      span.className = "todo-text";
      span.textContent = text;
      const del = document.createElement("button");
      del.className = "del";
      del.type = "button";
      del.setAttribute("aria-label", "Видалити");
      del.textContent = "×";
      li.append(grab, span, del);
      return li;
    },
    items() {
      return $$("#list > li.todo").map((li) => ({
        id: li.dataset.id,
        text: $(".todo-text", li).textContent,
        done: li.classList.contains("done"),
      }));
    },
  };
  const stats = () => {
    const all = els.list.children.length;
    const done = els.list.querySelectorAll(".todo.done").length;
    els.statTotal.textContent = all;
    els.statDone.textContent = done;
  };
  const applyFilter = () => {
    $$("#list > li.todo").forEach((li) => {
      const isDone = li.classList.contains("done");
      const show =
        currentFilter === "all" ||
        (currentFilter === "active" && !isDone) ||
        (currentFilter === "done" && isDone);
      li.style.display = show ? "" : "none";
    });
  };
  const setFilter = (name) => {
    currentFilter = name;
    els.filters.forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.filter === name ? "true" : "false")
    );
    applyFilter();
  };
  const addItem = (text) => {
    if (!text) return;
    const item = { id: uid(), text: text.trim(), done: false };
    els.list.append(dom.li(item));
    store.write(dom.items());
    stats();
    applyFilter();
    els.input.value = "";
    els.input.focus();
  };
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    addItem(els.input.value.trim());
  });
  els.list.addEventListener("click", (e) => {
    const li = e.target.closest("li.todo");
    if (!li) return;
    if (e.target.closest(".del")) {
      li.remove();
      store.write(dom.items());
      stats();
      applyFilter();
      return;
    }
    if (e.target.matches("input, textarea") || e.target.closest(".grab")) return;
    li.classList.toggle("done");
    store.write(dom.items());
    stats();
    applyFilter();
  });
  els.list.addEventListener("dblclick", (e) => {
    const li = e.target.closest("li.todo");
    if (!li) return;
    const span = $(".todo-text", li);
    if (!span) return;
    const old = span.textContent;
    const inputEdit = document.createElement("input");
    inputEdit.className = "edit-input";
    inputEdit.value = old;
    inputEdit.setAttribute("aria-label", "Редагувати завдання");
    span.replaceWith(inputEdit);
    inputEdit.focus();
    inputEdit.setSelectionRange(old.length, old.length);
    const commit = () => {
      const val = inputEdit.value.trim();
      const newSpan = document.createElement("span");
      newSpan.className = "todo-text";
      newSpan.textContent = val || old;
      inputEdit.replaceWith(newSpan);
      store.write(dom.items());
    };
    inputEdit.addEventListener("click", (ev) => ev.stopPropagation());
    inputEdit.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") commit();
      else if (ev.key === "Escape") { inputEdit.value = old; commit(); }
    });
    inputEdit.addEventListener("blur", commit);
  });
  let dragId = null;
  els.list.addEventListener("dragstart", (e) => {
    const li = e.target.closest("li.todo");
    if (!li) return;
    dragId = li.dataset.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragId);
  });
  els.list.addEventListener("dragover", (e) => {
    e.preventDefault();
    const li = e.target.closest("li.todo");
    if (!li) return;
    li.classList.add("drag-over");
    e.dataTransfer.dropEffect = "move";
  });
  els.list.addEventListener("dragleave", (e) => {
    const li = e.target.closest("li.todo");
    if (li) li.classList.remove("drag-over");
  });
  els.list.addEventListener("drop", (e) => {
    e.preventDefault();
    const target = e.target.closest("li.todo");
    $$("#list > li.todo").forEach((x) => x.classList.remove("drag-over"));
    const srcId = e.dataTransfer.getData("text/plain") || dragId;
    const src = srcId && $(`#list > li.todo[data-id="${CSS.escape(srcId)}"]`);
    if (!target || !src || src === target) return;
    const siblings = Array.from(els.list.children);
    const srcIndex = siblings.indexOf(src);
    const tgtIndex = siblings.indexOf(target);
    if (srcIndex < tgtIndex) target.after(src);
    else target.before(src);
    store.write(dom.items());
    els.input.focus();
  });
  document.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    if (active?.matches("input, textarea")) return;
    if (active?.closest("#addForm")) return;

    const focusedLi = active?.closest("li.todo");
    const items = $$("#list > li.todo");
    const idx = focusedLi ? items.indexOf(focusedLi) : -1;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = items[Math.min(idx + 1, items.length - 1)] || items[0];
      next?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = items[Math.max(idx - 1, 0)] || items[items.length - 1];
      prev?.focus();
    } else if (e.key === "Enter" && focusedLi) {
      focusedLi.classList.toggle("done");
      store.write(dom.items());
      stats();
      applyFilter();
    } else if ((e.key === "Delete" || e.key === "Backspace") && focusedLi) {
      focusedLi.remove();
      store.write(dom.items());
      stats();
      const next = items[idx] || items[idx - 1];
      next?.focus();
    } else if (e.key === "F2" && focusedLi) {
      const span = $(".todo-text", focusedLi);
      if (span) span.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    }
  });
  els.filters.forEach((btn) =>
    btn.addEventListener("click", () => setFilter(btn.dataset.filter))
  );
  store.read().forEach((item) => els.list.append(dom.li(item)));
  stats();
  setFilter("all");
  els.input.focus();
})();
