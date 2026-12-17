// @ts-check
// The sidebar list page: the replaceable threads slot. Receives pushed snapshots; never polls.
import { sidebarRows } from "../model.js";
import { rowActions, withOtherThreads } from "../view-model.js";
import { agentMark } from "../agents.js";
import { applyPendingFocus, captureFocus, el, restoreFocus, stageGlyph, textButton, tiny } from "./dom.js";

const root = /** @type {HTMLElement} */ (document.getElementById("app"));
const ui = {
  hasState: false,
  collapsed: new Set(),
  onlyNeeds: false,
  expanded: new Set(),
  frozen: [],
  frozenOnHover: [],
  selected: null,
  menu: null,
  pendingMenuFocus: null,
  pendingFocusId: null,
};

/** @type {any} */
let snapshot = null;
let bootError = "";

function sendAction(name, payload = {}) {
  return /** @type {Promise<any>} */ (window.kagan.request({ type: "action", name, payload })).then((response) => {
    if (response && response.state) applyState(response.state);
    return response;
  }, (error) => {
    console.error("kanban list action failed", name, error);
    return { ok: false, error: String(error) };
  });
}

function visibleRows() {
  if (!snapshot) return [];
  const rows = sidebarRows(
    snapshot.sidebar.projects,
    snapshot.tickets,
    snapshot.sidebar.threads,
    snapshot.context.projectId,
    ui.expanded,
    ui.collapsed,
    ui.frozen,
  );
  const all = withOtherThreads(rows, ui.collapsed);
  const threadId = snapshot.context.threadId;
  return ui.onlyNeeds
    ? all.filter((row) => row.project || row.kind === "other" || row.needs || row.pinned || (threadId != null && row.thread?.id === threadId))
    : all;
}

function render() {
  if (!snapshot) {
    root.replaceChildren(el("div", "kagan-empty", bootError ? `Couldn't open the ticket list: ${bootError}` : "Loading…"));
    return;
  }
  const savedFocus = captureFocus(root);
  const scrollNode = root.querySelector(".list-scroll");
  const scrollTop = scrollNode instanceof HTMLElement ? scrollNode.scrollTop : 0;
  root.className = "list-root";
  root.replaceChildren();
  if (snapshot.error) {
    const error = tiny(snapshot.error, "destructive");
    error.classList.add("list-error");
    root.append(error);
  }
  const scroll = el("div", "list-scroll");
  const listNode = el("div", "sidebar-list");
  listNode.id = "kanban-sidebar";
  const rows = visibleRows();
  for (const row of rows) {
    if (row.project) listNode.append(projectRow(row));
    else if (row.kind === "other") listNode.append(otherRow(row));
    else {
      listNode.append(itemRow(row));
      if (ui.menu === `row:${row.id}`) listNode.append(rowMenu(row));
    }
  }
  scroll.append(listNode);
  root.append(scroll);
  scroll.scrollTop = scrollTop;
  restoreFocus(savedFocus);
  applyPendingFocus(ui);
}

function applyState(next) {
  if (!next) return;
  if (snapshot && next.rev < snapshot.rev) return;
  snapshot = next;
  if (!ui.hasState) {
    ui.hasState = true;
    ui.collapsed = new Set(Array.isArray(next.prefs?.collapsed) ? next.prefs.collapsed : []);
    ui.onlyNeeds = Boolean(next.prefs?.onlyNeeds);
  }
  render();
}

function isShown(threadId) {
  return threadId === snapshot.context.threadId || snapshot.onScreen.includes(threadId);
}

/** @param {any} row */
function openRow(row) {
  const payload = row.thread
    ? { threadId: row.thread.id }
    : {
      projectId: row.project ? row.project.id : row.ticket.projectId,
      ticketId: row.project ? null : row.ticket.id,
    };
  void sendAction("openRow", payload);
}

function toggleCollapsed(id) {
  if (ui.collapsed.has(id)) ui.collapsed.delete(id);
  else ui.collapsed.add(id);
  render();
  void sendAction("setCollapsed", { collapsed: [...ui.collapsed] });
}

function toggleOnlyNeeds() {
  ui.onlyNeeds = !ui.onlyNeeds;
  render();
  void sendAction("setOnlyNeeds", { onlyNeeds: ui.onlyNeeds });
}

/** @param {any} row */
function projectRow(row) {
  const folded = ui.collapsed.has(row.id);
  const node = el("div", "project-row");
  node.id = `project:${row.id}`;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.setAttribute("aria-expanded", String(!folded));
  node.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    toggleCollapsed(row.id);
  });
  node.addEventListener("keydown", (event) => {
    if (event.target !== node) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleCollapsed(row.id); }
  });
  node.append(el("span", "chevron", folded ? "▸" : "▾"));
  node.append(el("span", "project-name", row.project.name));
  if (row.needs > 0) node.append(el("span", "badge", String(row.needs)));
  const focus = textButton({
    id: "sidebar-focus",
    label: ui.onlyNeeds ? "Focus on" : "Focus",
    className: `header-action${ui.onlyNeeds ? " lit" : ""}`,
    title: ui.onlyNeeds ? "Show only rows that need you" : "Focus on rows that need you",
    onClick: () => toggleOnlyNeeds(),
  });
  node.append(focus);
  node.append(textButton({
    id: `board:${row.id}`,
    label: "Board",
    className: "header-action",
    title: "Open the board",
    onClick: () => void sendAction("openRow", { projectId: row.project.id, ticketId: null }),
  }));
  return node;
}

/** @param {any} row */
function otherRow(row) {
  const folded = ui.collapsed.has(row.id);
  const node = el("div", "other-row");
  node.id = row.id;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.setAttribute("aria-expanded", String(!folded));
  node.addEventListener("click", () => toggleCollapsed(row.id));
  node.addEventListener("keydown", (event) => {
    if (event.target !== node) return;
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleCollapsed(row.id); }
  });
  node.append(el("span", "chevron", folded ? "▸" : "▾"));
  node.append(el("span", "other-name", "Other threads"));
  node.append(el("span", "trailing", String(row.count)));
  return node;
}

/** @param {string} agent */
function agentGlyph(agent) {
  if (!agentMark(agent)) return null;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const box = document.createElementNS(NS, "rect");
  box.setAttribute("x", "1.5");
  box.setAttribute("y", "2.5");
  box.setAttribute("width", "13");
  box.setAttribute("height", "11");
  box.setAttribute("rx", "2");
  box.setAttribute("fill", "none");
  box.setAttribute("stroke", "currentColor");
  box.setAttribute("stroke-width", "1.2");
  svg.append(box);
  const line = document.createElementNS(NS, "path");
  line.setAttribute("d", "M4.5 6.5h4M4.5 9.5h6");
  line.setAttribute("stroke", "currentColor");
  line.setAttribute("stroke-width", "1.2");
  svg.append(line);
  return svg;
}

/** @param {any} row @param {any} ticket */
function leadMark(row, ticket) {
  const box = el("span", "lead");
  if (ticket) {
    box.append(stageGlyph(ticket.stage));
    return box;
  }
  const mark = agentGlyph(row.thread?.agent);
  if (mark) {
    box.classList.add("agent-mark");
    box.append(mark);
    return box;
  }
  box.append(el("span", row.kind === "ticket-thread" ? "thread-dot" : "thread-ring"));
  return box;
}

/** @param {any} thread */
function statusMark(thread) {
  if (!thread) return null;
  const box = el("span", "trailing");
  if (thread.status === "starting" || snapshot.busyIds.includes(thread.id)) {
    box.append(el("span", "spinner"));
  } else if (thread.status === "error") {
    box.append(el("span", "failed-bang", "!"));
  } else if ((thread.lastReadAt ?? 0) < (thread.latestAttentionAt ?? 0)) {
    box.append(el("span", "unread-dot"));
  } else return null;
  return box;
}

function attachMenuKeyboard(menu, key, triggerId) {
  menu.addEventListener("keydown", (event) => {
    const entries = [...menu.querySelectorAll(".kagan-menu-item")].filter((item) => !item.disabled && item.getAttribute("aria-disabled") !== "true");
    if (!entries.length) return;
    const at = entries.indexOf(document.activeElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = at < 0 ? (step > 0 ? 0 : entries.length - 1) : (at + step + entries.length) % entries.length;
      entries[next].focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      entries[event.key === "Home" ? 0 : entries.length - 1].focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      ui.menu = null;
      ui.pendingFocusId = triggerId;
      render();
    }
  });
}

/** @param {any} row */
function itemRow(row) {
  const ticket = row.kind === "ticket" ? row.ticket : null;
  const current = row.id === ui.selected
    || (row.thread != null && isShown(row.thread.id))
    || (ticket != null && !ui.expanded.has(row.id) && (row.threads ?? []).some((thread) => isShown(thread.id)));
  const node = el("div", `sidebar-row${current ? " current" : ""}`);
  node.id = `row:${row.id}`;
  node.tabIndex = 0;
  node.setAttribute("role", "button");
  node.setAttribute("aria-label", ticket ? `#${ticket.number} ${ticket.title}` : row.thread.title);
  node.style.paddingLeft = `${Math.min(1 + (row.depth ?? 0), 3) * 12}px`;
  node.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    ui.selected = row.id;
    openRow(row);
    render();
  });
  node.addEventListener("keydown", (event) => {
    if (event.target !== node) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      ui.selected = row.id;
      openRow(row);
      render();
    }
  });
  node.append(leadMark(row, ticket));
  if (ticket) node.append(el("span", "row-number", `#${ticket.number}`));
  node.append(el("span", "row-title", ticket ? ticket.title : row.thread.title));
  if (ticket?.proposed) node.append(el("span", "pill", "Proposed"));
  const mark = statusMark(row.thread);
  if (mark) node.append(mark);
  if ((row.threads?.length ?? 0) > 1) {
    const open = ui.expanded.has(row.id);
    const expand = el("button", "kagan-button text-action row-expand");
    expand.type = "button";
    expand.id = `expand:${row.id}`;
    expand.textContent = `${row.threads.length} ${open ? "▾" : "▸"}`;
    expand.addEventListener("click", (event) => {
      event.stopPropagation();
      if (open) ui.expanded.delete(row.id);
      else ui.expanded.add(row.id);
      render();
    });
    node.append(expand);
  }
  const openMenu = ui.menu === `row:${row.id}`;
  const trigger = el("button", "kagan-button icon-button row-menu-trigger");
  trigger.type = "button";
  trigger.id = `row-menu:${row.id}`;
  trigger.textContent = "···";
  trigger.title = "Row actions";
  trigger.setAttribute("aria-label", `Row actions for ${ticket ? `#${ticket.number} ${ticket.title}` : row.thread.title}`);
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", String(openMenu));
  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    ui.menu = openMenu ? null : `row:${row.id}`;
    if (!openMenu) ui.pendingMenuFocus = `row:${row.id}`;
    else ui.pendingFocusId = trigger.id;
    render();
  });
  trigger.addEventListener("keydown", (event) => {
    if (!openMenu && event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      ui.menu = `row:${row.id}`;
      ui.pendingMenuFocus = `row:${row.id}`;
      render();
    }
  });
  node.append(trigger);
  return node;
}

/** @param {any} row */
function rowMenu(row) {
  const wrap = el("div", "row-menu-wrap");
  const menu = el("div", "kagan-menu inline-row-menu");
  menu.setAttribute("role", "menu");
  menu.dataset.menuKey = `row:${row.id}`;
  const actions = rowActions(row);
  actions.forEach((action, index) => {
    if (index > 0) menu.append(el("div", "menu-separator"));
    const entry = el("button", "kagan-menu-item");
    entry.type = "button";
    entry.id = `row-action:${action.id}:${row.id}`;
    entry.setAttribute("role", "menuitem");
    entry.textContent = action.label;
    entry.addEventListener("click", (event) => {
      event.stopPropagation();
      ui.menu = null;
      render();
      void sendAction("rowAction", {
        action: action.id,
        threadIds: action.threadIds,
        pinned: action.pinned,
        projectId: action.projectId,
        ticketId: action.ticketId,
      });
    });
    menu.append(entry);
  });
  attachMenuKeyboard(menu, `row:${row.id}`, `row-menu:${row.id}`);
  wrap.append(menu);
  return wrap;
}

function onKey(event) {
  if (!snapshot) return;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable=true]")) return;
  const all = visibleRows();
  const rows = all.filter((row) => row.kind !== "other");
  if (!rows.length) return;
  const found = rows.findIndex((row) => row.id === ui.selected);
  const ix = found === -1 ? 0 : found;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const at = Math.max(0, Math.min(rows.length - 1, found + (event.key === "ArrowDown" ? 1 : -1)));
    ui.selected = rows[at]?.id ?? ui.selected;
    render();
  } else if (event.key === "Enter" && rows[ix]) {
    event.preventDefault();
    ui.selected = rows[ix].id;
    openRow(rows[ix]);
    render();
  } else if (event.key === "n" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const need = [...rows.slice(ix + 1), ...rows.slice(0, ix + 1)].find((row) => row.needs && !row.project);
    if (need) {
      event.preventDefault();
      ui.selected = need.id;
      openRow(need);
      render();
    }
  } else if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && rows[ix]?.ticket) {
    event.preventDefault();
    if (event.key === "ArrowRight") ui.expanded.add(rows[ix].ticket.id);
    else ui.expanded.delete(rows[ix].ticket.id);
    render();
  }
}

root.tabIndex = 0;
root.setAttribute("role", "list");
root.setAttribute("aria-label", "Ticket list");
root.addEventListener("keydown", onKey);
root.addEventListener("pointerenter", () => {
  if (!snapshot) return;
  ui.frozenOnHover = visibleRows().map((row) => row.id);
  ui.frozen = ui.frozenOnHover;
});
root.addEventListener("pointerleave", () => {
  ui.frozenOnHover = [];
  ui.frozen = [];
});

window.addEventListener("kagan", (event) => {
  const detail = /** @type {any} */ (/** @type {CustomEvent} */ (event).detail);
  if (detail && detail.type === "state" && detail.state) applyState(detail.state);
});

async function refreshState() {
  try {
    const response = /** @type {any} */ (await window.kagan.request({ type: "state" }));
    if (response && response.state) applyState(response.state);
  } catch (error) {
    bootError = error instanceof Error ? error.message : String(error);
    render();
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void refreshState();
});

render();
void refreshState();
