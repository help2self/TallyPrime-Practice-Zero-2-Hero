const SHORTCUTS = [
  { key: "F4", name: "Contra", use: "Cash ↔ Bank जमा/निकासी या एक Bank से दूसरे Bank में Transfer" },
  { key: "F5", name: "Payment", use: "किसी भी खर्च या Party को नकद/Bank से भुगतान" },
  { key: "F6", name: "Receipt", use: "ग्राहक से पैसे आना, Capital या Commission/Interest मिलना" },
  { key: "F7", name: "Journal", use: "Non-cash Adjustment (Depreciation, Bad Debts, Rectification)" },
  { key: "F8", name: "Sales", use: "सामान या सेवा की बिक्री (Cash या Credit)" },
  { key: "F9", name: "Purchase", use: "सामान या सेवा की खरीद (Cash या Credit)" },
  { key: "Ctrl+F8", name: "Credit Note", use: "Sales Return (ग्राहक ने माल वापस किया)" },
  { key: "Ctrl+F9", name: "Debit Note", use: "Purchase Return (हमने Supplier को माल वापस किया)" },
  { key: "F11", name: "Features", use: "GST, Bill-wise, Inventory, Cost Centre, TDS/TCS चालू करना" },
  { key: "Alt+Y", name: "Data", use: "Company Data Backup / Restore" }
];

const PT9 = [
  "भाग 1 — Accounting की नींव",
  "भाग 2 — Inventory",
  "भाग 3 — GST की बुनियाद",
  "भाग 4 — Trading का पूरा चक्र",
  "भाग 5 — Management Features",
  "भाग 6 — GST Advanced",
  "भाग 7 — Statutory: Payroll, TDS, TCS",
  "भाग 8 — Manufacturing & Job Work",
  "भाग 9 — Data Safety और Final Simulation"
];

const LV_META = {
  Basic: { icon: "🟢", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  Intermediate: { icon: "🟡", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  Advanced: { icon: "🟠", cls: "bg-orange-100 text-orange-800 border-orange-200" },
  Expert: { icon: "🔴", cls: "bg-rose-100 text-rose-800 border-rose-200" }
};

const STORE_KEY = "tallyprime_smart_v1";
let state = { chNum: "01", done: {}, view: "practice", filter: "all", search: "", levelFilter: "Basic", focusProblem: null };
try {
  const legacy = JSON.parse(localStorage.getItem("scii_done") || "{}");
  const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
  if (saved && typeof saved === "object") state = { ...state, ...saved };
  if (legacy && Object.keys(legacy).length && !Object.keys(state.done).length) state.done = legacy;
} catch (e) {}

let INDEX = [];
const CH_CACHE = {};

async function fetchJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error("Failed to load " + path);
  return res.json();
}

async function loadChapter(num) {
  if (!CH_CACHE[num]) {
    CH_CACHE[num] = await fetchJSON(`data/ch${num}.json`);
  }
  return CH_CACHE[num];
}

async function loadAllChapters() {
  await Promise.all(INDEX.map(entry => loadChapter(entry.num)));
}

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2000);
}

function lvOf(q) {
  const m = (q || "").match(/(Basic|Intermediate|Advanced|Expert)/);
  return m ? m[1] : "Basic";
}

function stripLv(q) {
  return (q || "").replace(/^<p><b>[^<]*<\/b><\/p>/, "");
}

function totalProblems() {
  return INDEX.reduce((s, c) => s + c.count, 0);
}

function doneCountForCh(num) {
  return Object.keys(state.done).filter(k => k.startsWith(num + "-")).length;
}

function updateHeaderStats() {
  const doneTotal = Object.keys(state.done).length;
  const tot = totalProblems();
  document.getElementById("done-count").textContent = doneTotal;
  document.getElementById("total-count").textContent = tot;
  document.getElementById("progress-bar").style.width = (tot ? Math.round((doneTotal / tot) * 100) : 0) + "%";
}

function nextPending() {
  for (const c of INDEX) {
    for (let n = 1; n <= c.count; n++) {
      if (!state.done[c.num + "-" + n]) return { ch: c.num, p: n };
    }
  }
  return null;
}

async function renderSidebar() {
  const list = document.getElementById("chapter-list");
  const q = state.search.trim().toLowerCase();

  if (q.length >= 2) {
    list.innerHTML = '<p class="text-xs text-slate-400 p-4 text-center">Searching all chapters...</p>';
    await loadAllChapters();
    const matches = [];
    INDEX.forEach(entry => {
      const c = CH_CACHE[entry.num];
      c.problems.forEach(p => {
        const hay = (c.title + " " + p.title + " " + p.q).replace(/<[^>]+>/g, " ").toLowerCase();
        if (hay.includes(q)) matches.push({ c, p });
      });
    });
    if (!matches.length) {
      list.innerHTML = '<p class="text-xs text-slate-400 p-4 text-center">No matching problems found.</p>';
      return;
    }
    list.innerHTML = `<div class="px-2 py-1 text-[11px] font-bold uppercase text-indigo-600">${matches.length} Search Results</div>` +
      matches.slice(0, 40).map(({ c, p }) => `
        <button type="button" data-jump-ch="${c.num}" data-jump-p="${p.n}" class="jump-btn w-full text-left px-2.5 py-2 rounded-lg text-xs hover:bg-indigo-50 border border-transparent hover:border-indigo-200 transition">
          <div class="font-semibold text-slate-800">Ch ${c.num} · P${p.n} — ${p.title}</div>
          <div class="text-[11px] text-slate-500 truncate">${c.title}</div>
        </button>
      `).join("");
    list.querySelectorAll(".jump-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.chNum = btn.dataset.jumpCh;
        state.focusProblem = Number(btn.dataset.jumpP);
        saveState(); renderSidebar(); renderChapter(); closeMobileMenu();
      });
    });
    return;
  }

  const filtered = INDEX.filter(c => {
    const dc = doneCountForCh(c.num);
    const full = dc >= c.count;
    if (state.filter === "done" && !full) return false;
    if (state.filter === "todo" && full) return false;
    return true;
  });

  const groups = {};
  filtered.forEach(c => {
    const pt = c.part || "Chapters";
    (groups[pt] = groups[pt] || []).push(c);
  });

  list.innerHTML = Object.entries(groups).map(([part, chs]) => `
    <div>
      <div class="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 rounded mb-1">${part}</div>
      <div class="space-y-0.5">
        ${chs.map(c => {
          const active = c.num === state.chNum;
          const dc = doneCountForCh(c.num);
          const tot = c.count;
          const allDone = dc >= tot;
          return `
            <button type="button" data-ch="${c.num}" class="ch-btn w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition ${active ? "bg-indigo-50 text-indigo-800 font-semibold border border-indigo-200" : "text-slate-700 hover:bg-slate-100"}">
              <span class="truncate">${allDone ? "✅ " : ""}${c.num}. ${c.title}</span>
              <span class="text-[11px] shrink-0 ${allDone ? "text-emerald-700 font-semibold" : "text-slate-400"}">${dc}/${tot}</span>
            </button>`;
        }).join("")}
      </div>
    </div>
  `).join("");

  list.querySelectorAll(".ch-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.chNum = btn.dataset.ch;
      state.focusProblem = null;
      saveState(); renderSidebar(); renderChapter(); closeMobileMenu();
    });
  });
}

async function renderChapter() {
  const container = document.getElementById("main-container");
  const idx = INDEX.findIndex(c => c.num === state.chNum);
  const entry = INDEX[idx >= 0 ? idx : 0];
  const ch = await loadChapter(entry.num);
  const prevCh = idx > 0 ? INDEX[idx - 1] : null;
  const nextCh = idx < INDEX.length - 1 ? INDEX[idx + 1] : null;
  const dc = doneCountForCh(ch.num);
  const tot = ch.problems.length;
  const nx = nextPending();

  const lc = {};
  ch.problems.forEach(p => { const L = lvOf(p.q); lc[L] = (lc[L] || 0) + 1; });

  container.innerHTML = `
    ${nx ? `
      <div class="bg-gradient-to-r from-indigo-600 to-emerald-600 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <div class="text-xs uppercase tracking-wider text-indigo-100 font-semibold">Quick Resume</div>
          <div class="text-sm sm:text-base font-bold">Next Unsolved: Chapter ${nx.ch} &bull; Problem ${nx.p}</div>
        </div>
        <button id="resume-btn" type="button" class="px-4 py-2 rounded-xl bg-white text-indigo-700 text-xs sm:text-sm font-bold hover:bg-indigo-50 shadow-sm">Jump Now →</button>
      </div>` : `
      <div class="bg-emerald-600 text-white rounded-2xl p-4 font-bold text-center">🎉 All ${totalProblems()} TallyPrime Problems Completed!</div>`}

    <div class="bg-white rounded-2xl border border-slate-200 px-3 py-4 sm:p-7 shadow-sm space-y-4 sm:space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span class="text-xs font-semibold text-indigo-600 uppercase tracking-wider">${entry.part}</span>
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900 mt-1">Chapter ${ch.num}: ${ch.title}</h2>
        </div>
        <div class="text-right">
          <div class="text-xs font-semibold text-slate-600">${dc} / ${tot} problems done</div>
          <div class="w-32 h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
            <div class="h-full bg-emerald-500 transition-all" style="width:${tot ? Math.round(100 * dc / tot) : 0}%"></div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        ${Object.entries(lc).map(([L, cnt]) => `<span class="px-2.5 py-1 rounded-full text-xs font-semibold border ${LV_META[L].cls}">${LV_META[L].icon} ${L}: ${cnt}</span>`).join("")}
      </div>

      ${ch.intro ? `
        <details class="border border-indigo-200 bg-indigo-50/30 rounded-xl p-3 sm:p-4" open>
          <summary class="font-bold text-sm text-indigo-900 cursor-pointer">📘 Chapter Intro, Tally Steps &amp; Common Mistakes</summary>
          <div class="prose-tally text-sm text-slate-700 mt-3">${ch.intro}</div>
        </details>` : ""}

      ${ch.guide ? `
        <details class="border border-slate-200 bg-slate-50 rounded-xl p-3 sm:p-4">
          <summary class="font-bold text-sm text-slate-800 cursor-pointer">📖 Chapter Reference Guide</summary>
          <div class="prose-tally text-sm text-slate-700 mt-3">${ch.guide}</div>
        </details>` : ""}

      <div class="space-y-3">
        <h3 class="text-base font-bold text-slate-900">Practice Problems (${tot})</h3>
        ${ch.problems.map(p => {
          const k = ch.num + "-" + p.n;
          const isDone = !!state.done[k];
          const L = lvOf(p.q);
          const openAttr = (state.focusProblem === p.n || (!state.focusProblem && p.n === 1)) ? " open" : "";
          return `
            <details id="prob-${p.n}" class="prob-card border ${isDone ? "border-emerald-400 bg-emerald-50/20" : "border-slate-200 bg-white"} rounded-xl overflow-hidden shadow-sm"${openAttr}>
              <summary class="px-2.5 sm:px-4 py-2.5 sm:py-3 cursor-pointer flex items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50">
                <div class="flex items-center gap-2 sm:gap-3 min-w-0">
                  <span class="w-7 h-7 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center shrink-0">${p.n}</span>
                  <span class="font-semibold text-sm text-slate-900 truncate">${p.title}</span>
                </div>
                <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${LV_META[L].cls}">${LV_META[L].icon} ${L}</span>
                  ${isDone ? '<span class="text-emerald-600 font-bold text-sm">✓</span>' : ""}
                </div>
              </summary>
              <div class="px-2.5 sm:px-4 pb-3 sm:pb-4 pt-2 border-t border-slate-100 space-y-3">
                <div class="prose-tally text-sm text-slate-800">${stripLv(p.q)}</div>
                <div class="flex flex-nowrap items-center gap-1.5 sm:gap-2 pt-1 overflow-x-auto">
                  ${p.hint ? `<button type="button" data-toggle="hint" class="px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100">💡 Hint</button>` : ""}
                  ${p.full ? `<button type="button" data-toggle="sol" class="px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100">✅ Solution</button>` : ""}
                  <button type="button" data-done="${k}" class="px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition ${isDone ? "bg-emerald-600 text-white" : "bg-indigo-600 text-white hover:bg-indigo-700"}">${isDone ? "✓ Done" : '<span class="hidden sm:inline">Mark </span>Done'}</button>
                </div>
                ${p.hint ? `<div class="hint-box hidden prose-tally text-sm bg-amber-50/70 border border-amber-200 rounded-xl p-3">${p.hint}</div>` : ""}
                ${p.full ? `<div class="sol-box hidden prose-tally text-sm bg-emerald-50/50 border border-emerald-200 rounded-xl p-3">${p.full}</div>` : ""}
              </div>
            </details>`;
        }).join("")}
      </div>

      ${ch.outro ? `
        <details class="border border-slate-200 bg-slate-50 rounded-xl p-3 sm:p-4">
          <summary class="font-bold text-sm text-slate-800 cursor-pointer">🔑 Answer Key &amp; Verification Summary</summary>
          <div class="prose-tally text-sm text-slate-700 mt-3">${ch.outro}</div>
        </details>` : ""}

      ${ch.solOutro ? `
        <details class="border border-slate-200 bg-slate-50 rounded-xl p-3 sm:p-4">
          <summary class="font-bold text-sm text-slate-800 cursor-pointer">💡 Self-Check Q&amp;A</summary>
          <div class="prose-tally text-sm text-slate-700 mt-3">${ch.solOutro}</div>
        </details>` : ""}

      <div class="flex items-center justify-between pt-3 border-t border-slate-200">
        <button id="prev-ch" type="button" ${!prevCh ? "disabled" : ""} class="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40">← ${prevCh ? "Ch " + prevCh.num : "Start"}</button>
        <button id="next-ch" type="button" ${!nextCh ? "disabled" : ""} class="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40">${nextCh ? "Ch " + nextCh.num + " →" : "Finish"}</button>
      </div>
    </div>
  `;

  if (nx && document.getElementById("resume-btn")) {
    document.getElementById("resume-btn").addEventListener("click", () => {
      state.chNum = nx.ch;
      state.focusProblem = nx.p;
      saveState(); renderSidebar(); renderChapter();
    });
  }

  container.querySelectorAll(".prob-card").forEach(card => {
    card.querySelectorAll("[data-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = card.querySelector(btn.dataset.toggle === "hint" ? ".hint-box" : ".sol-box");
        if (box) box.classList.toggle("hidden");
      });
    });
    const db = card.querySelector("[data-done]");
    db.addEventListener("click", () => {
      const k = db.dataset.done;
      if (state.done[k]) delete state.done[k];
      else { state.done[k] = 1; showToast("Marked as Done ✓"); }
      saveState(); updateHeaderStats(); renderSidebar(); renderChapter();
    });
  });

  document.getElementById("prev-ch").addEventListener("click", () => {
    if (prevCh) { state.chNum = prevCh.num; state.focusProblem = null; saveState(); renderSidebar(); renderChapter(); window.scrollTo(0, 0); }
  });
  document.getElementById("next-ch").addEventListener("click", () => {
    if (nextCh) { state.chNum = nextCh.num; state.focusProblem = null; saveState(); renderSidebar(); renderChapter(); window.scrollTo(0, 0); }
  });

  if (state.focusProblem) {
    const el = document.getElementById("prob-" + state.focusProblem);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
}

async function renderLevels() {
  const container = document.getElementById("levels-container");
  container.innerHTML = '<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">Loading problems by level...</div>';
  await loadAllChapters();

  const levels = ["Basic", "Intermediate", "Advanced", "Expert"];
  const items = [];
  INDEX.forEach(entry => {
    const c = CH_CACHE[entry.num];
    c.problems.forEach(p => {
      if (lvOf(p.q) === state.levelFilter) items.push({ c, p });
    });
  });

  container.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 px-3 py-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold text-slate-900">Practice by Difficulty Level</h2>
          <p class="text-sm text-slate-500">Pick a level and jump straight into any problem.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${levels.map(L => `
            <button type="button" data-lv="${L}" class="lv-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold border transition ${state.levelFilter === L ? LV_META[L].cls + " ring-2 ring-indigo-400" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"}">${LV_META[L].icon} ${L}</button>
          `).join("")}
        </div>
      </div>
      <p class="text-xs font-semibold text-slate-500">${items.length} problems in ${state.levelFilter}</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${items.map(({ c, p }) => {
          const done = !!state.done[c.num + "-" + p.n];
          return `
            <button type="button" data-jch="${c.num}" data-jp="${p.n}" class="lv-jump text-left p-3 rounded-xl border ${done ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200 bg-white hover:border-indigo-300"} transition">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-indigo-700">Ch ${c.num} · P${p.n}</span>
                ${done ? '<span class="text-xs font-bold text-emerald-600">✓ Done</span>' : ""}
              </div>
              <div class="text-sm font-semibold text-slate-900 mt-0.5">${p.title}</div>
              <div class="text-xs text-slate-500 truncate">${c.title}</div>
            </button>`;
        }).join("")}
      </div>
    </div>
  `;

  container.querySelectorAll(".lv-filter-btn").forEach(btn => {
    btn.addEventListener("click", () => { state.levelFilter = btn.dataset.lv; saveState(); renderLevels(); });
  });
  container.querySelectorAll(".lv-jump").forEach(btn => {
    btn.addEventListener("click", () => {
      state.chNum = btn.dataset.jch;
      state.focusProblem = Number(btn.dataset.jp);
      switchView("practice");
      renderSidebar(); renderChapter();
    });
  });
}

function renderShortcuts() {
  const container = document.getElementById("shortcuts-container");
  container.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 px-3 py-4 sm:p-6 shadow-sm space-y-4">
      <h2 class="text-xl font-bold text-slate-900">Essential TallyPrime Shortcut Keys</h2>
      <div class="overflow-x-auto">
        <table class="w-full text-sm border-collapse">
          <thead>
            <tr class="bg-slate-100 text-left">
              <th class="p-2.5 border border-slate-200">Key</th>
              <th class="p-2.5 border border-slate-200">Voucher / Feature</th>
              <th class="p-2.5 border border-slate-200">कब इस्तेमाल करें</th>
            </tr>
          </thead>
          <tbody>
            ${SHORTCUTS.map(s => `
              <tr>
                <td class="p-2.5 border border-slate-200 font-mono font-bold text-indigo-700 whitespace-nowrap">${s.key}</td>
                <td class="p-2.5 border border-slate-200 font-semibold text-slate-900">${s.name}</td>
                <td class="p-2.5 border border-slate-200 text-slate-700">${s.use}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 px-3 py-4 sm:p-6 shadow-sm space-y-4">
      <h2 class="text-xl font-bold text-slate-900">Part-by-Part Progress Tracker</h2>
      <div class="space-y-3">
        ${PT9.map(pt => {
          const chs = INDEX.filter(c => c.part === pt);
          const tot = chs.reduce((s, c) => s + c.count, 0);
          const dn = chs.reduce((s, c) => s + doneCountForCh(c.num), 0);
          const pct = tot ? Math.round(100 * dn / tot) : 0;
          return `
            <div class="border border-slate-200 rounded-xl p-3">
              <div class="flex justify-between text-xs font-semibold text-slate-800 mb-1.5">
                <span>${pt}</span>
                <span>${dn} / ${tot} (${pct}%)</span>
              </div>
              <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full bg-emerald-500 transition-all" style="width:${pct}%"></div>
              </div>
            </div>`;
        }).join("")}
      </div>
    </div>
  `;
}

function switchView(view) {
  state.view = view;
  saveState();
  document.querySelectorAll(".nav-tab").forEach(t => {
    const active = t.dataset.view === view;
    t.className = "nav-tab px-2.5 py-1.5 text-xs sm:text-sm font-medium rounded-md " + (active ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900");
  });
  document.getElementById("sidebar").classList.toggle("hidden", view !== "practice");
  document.getElementById("view-practice").classList.toggle("hidden", view !== "practice");
  document.getElementById("view-levels").classList.toggle("hidden", view !== "levels");
  document.getElementById("view-shortcuts").classList.toggle("hidden", view !== "shortcuts");
  if (view === "levels") renderLevels();
  if (view === "shortcuts") renderShortcuts();
}

function closeMobileMenu() {
  document.getElementById("sidebar").classList.add("-translate-x-full");
  document.getElementById("sidebar-backdrop").classList.add("hidden");
}

document.getElementById("menu-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("-translate-x-full");
  document.getElementById("sidebar-backdrop").classList.remove("hidden");
});
document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileMenu);

document.querySelectorAll(".nav-tab").forEach(btn => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

let searchTimer;
document.getElementById("search-input").addEventListener("input", e => {
  clearTimeout(searchTimer);
  state.search = e.target.value;
  searchTimer = setTimeout(() => renderSidebar(), 200);
});

document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    state.filter = btn.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach(b => {
      b.className = "filter-btn flex-1 py-1 rounded " + (b.dataset.filter === state.filter ? "bg-indigo-50 text-indigo-700 font-medium" : "text-slate-600 hover:bg-slate-100");
    });
    renderSidebar();
  });
});

(async function init() {
  try {
    INDEX = await fetchJSON("data/index.json");
    updateHeaderStats();
    await renderSidebar();
    await renderChapter();
    switchView(state.view || "practice");
  } catch (err) {
    document.getElementById("main-container").innerHTML = '<div class="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-6 text-sm">Could not load chapter data. Open this site via <b>GitHub Pages</b> or <b>VS Code Live Server</b> (not directly via file://).</div>';
  }
})();
