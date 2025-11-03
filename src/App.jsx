import React, { useMemo, useState, useEffect, useRef } from "react";

/* ======================= Status model ======================= */
const STATUSES = [
  "complaint_unallocated",
  "ch_review",
  "pick_up",
  "ch_complaint_closed",
  "ref_to_bo_uk",
  "ref_to_bo_ind",
  "ref_to_finance",
  "ref_to_aps",
  "ref_to_cuw",
  "ref_to_fct",
  "ref_to_client",
  "ref_to_rs",
  "ref_to_ph",
  "ch_referral_complete",
  "rwol_product",
  "ref_to_timeline_update",
];

const LABEL = {
  complaint_unallocated: "Complaint Unallocated",
  ch_review: "CH Review",
  pick_up: "Pick up",
  ch_complaint_closed: "CH Complaint Closed",
  ref_to_bo_uk: "Ref to BO UK",
  ref_to_bo_ind: "Ref to BO Ind",
  ref_to_finance: "Ref to Finance",
  ref_to_aps: "Ref to APS",
  ref_to_cuw: "Ref to C&UW",
  ref_to_fct: "Ref to Financial Crime",
  ref_to_client: "Ref to Client",
  ref_to_rs: "Ref to RS",
  ref_to_ph: "Ref to PH",
  ch_referral_complete: "CH Referral Complete",
  rwol_product: "RWOL Product",
  ref_to_timeline_update: "Ref to Timeline Update",
};

const DESC = {
  complaint_unallocated: "Complaint request is yet to be allocated to CH for review",
  ch_review: "Complaint allocated to CH for review",
  pick_up: "Complaint Request is picked up for processing",
  ch_complaint_closed: "Complaint is closed by the CH",
  ref_to_bo_uk: "Ref to UK Backoffice for further action",
  ref_to_bo_ind: "Ref to India Backoffice for further action",
  ref_to_finance: "Ref to Finance for further action",
  ref_to_aps: "Ref to APS for calculations and pending action",
  ref_to_cuw: "Ref to Claims & Underwriting team",
  ref_to_fct: "Ref to Financial Crime Team for decision/guidance",
  ref_to_client: "Ref to Client for direction or decision",
  ref_to_rs: "Awaiting details from the Receiving Scheme",
  ref_to_ph: "Awaiting details/documents from Policy Holder",
  ch_referral_complete: "Returned to complaint handler post referral actions",
  rwol_product: "Complaints related to RWOL Product",
  ref_to_timeline_update: "Referred to India team for Timeline updation",
};

/* ======================= Transition rules ======================= */
const ALLOWED_NEXT = {
  complaint_unallocated: ["ch_review"],
  ch_review: ["pick_up"],
  pick_up: [
    "ch_complaint_closed",
    "ref_to_bo_uk",
    "ref_to_bo_ind",
    "ref_to_finance",
    "ref_to_aps",
    "ref_to_cuw",
    "ref_to_fct",
    "ref_to_client",
    "ref_to_rs",
    "ref_to_ph",
    "rwol_product",
    "ref_to_timeline_update",
  ],
  ref_to_bo_uk: ["ch_referral_complete"],
  ref_to_bo_ind: ["ch_referral_complete"],
  ref_to_finance: ["ch_referral_complete"],
  ref_to_aps: ["ch_referral_complete"],
  ref_to_cuw: ["ch_referral_complete"],
  ref_to_fct: ["ch_referral_complete"],
  ref_to_client: ["ch_referral_complete"],
  ref_to_rs: ["ch_referral_complete"],
  ref_to_ph: ["ch_referral_complete"],
  ch_referral_complete: ["ch_review", "pick_up"],
  ch_complaint_closed: [],
  rwol_product: ["ch_review", "pick_up"],
  ref_to_timeline_update: ["ch_referral_complete"],
};

function canTransition(from, to) {
  return ALLOWED_NEXT[from]?.includes(to);
}

/* ======================= Helpers ======================= */
function fmtDate(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, "0");
  const mon = d.toLocaleString("en-GB", { month: "short" });
  const yr = d.getFullYear();
  return `${day}-${mon}-${yr}`;
}
function fmtDateISO(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toISOString().slice(0, 10);
}
function fmtDateTime(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString();
}
function randomDateDaysAgo(minDays = 1, maxDays = 30) {
  const days = Math.floor(Math.random() * (maxDays - minDays + 1)) + minDays;
  return Date.now() - days * 24 * 60 * 60 * 1000;
}
function fmtDuration(ms) {
  if (!ms || ms < 1000) return "0s";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m || h) parts.push(`${String(m).padStart(2, "0")}m`);
  parts.push(`${String(sec).padStart(2, "0")}s`);
  return parts.join(" ");
}
function currentElapsedMs(it) {
  if (it.startTime && !it.endTime) return Date.now() - it.startTime;
  if (it.startTime && it.endTime) return it.endTime - it.startTime;
  return 0;
}
function totalSpentMs(it) {
  const active = it.status === "pick_up" && it.startTime && !it.endTime ? Date.now() - it.startTime : 0;
  return (it.spentMs || 0) + active;
}

/* ---- Search & filter helpers ---- */
function normalize(s) {
  return (s ?? "").toString().toLowerCase();
}
function matchesFilter(it, q) {
  if (!q) return true;
  const needle = normalize(q.trim().replace(/\*/g, ""));
  if (!needle) return true;
  const haystack = [
    it.id,
    it.title,
    it.assignee || "",
    LABEL[it.status],
    ...(it.comments || []).map((c) => c.text),
  ]
    .join(" | ")
    .toLowerCase();
  return haystack.includes(needle);
}

/* ======================= Sample data ======================= */
const seedItems = [
  { id: "W-201", title: "Address change complaint", assignee: null,  status: "complaint_unallocated", startTime: null, endTime: null, spentMs: 0, comments: [] },
  { id: "W-202", title: "Chargeback follow-up",     assignee: "mahi", status: "ch_review",             startTime: null, endTime: null, spentMs: 0, comments: [] },
  {
    id: "W-203",
    title: "Refund case - #7781",
    assignee: "mahi",
    status: "pick_up",
    startTime: Date.now() - 5 * 60 * 1000,
    endTime: null,
    spentMs: 0,
    comments: [{ ts: Date.now() - 10 * 60 * 1000, author: "mahi", text: "Initial review started." }],
  },
  { id: "W-204", title: "Vendor onboarding",        assignee: "bob",   status: "ref_to_finance", startTime: Date.now() - 60 * 60 * 1000, endTime: null, spentMs: 0, comments: [] },
  { id: "W-205", title: "Policy docs missing",      assignee: "alice", status: "ch_review",      startTime: null, endTime: null, spentMs: 0, comments: [] },
];
const initialItems = seedItems.map((it) => {
  const received = randomDateDaysAgo(5, 30);
  const logged = received + Math.floor(Math.random() * 4) * 24 * 60 * 60 * 1000; // 0–3 days after
  return { ...it, receivedDate: received, loggedDate: logged };
});
const CH_NAMES = ["Alice", "Bob", "Charlie", "Deepa", "Ehsan", "mahi"];

/* ======================= Simulated API (UI-only) ======================= */
function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
async function apiAllocateToCH(item, handlerName) {
  await delay(250 + Math.random() * 250);
  if (!canTransition(item.status, "ch_review")) throw new Error("Cannot allocate from current status.");
  return { ...item, assignee: handlerName, status: "ch_review" };
}
async function apiPickUp(item, { currentUser, mahiHaveActive }) {
  await delay(300 + Math.random() * 250);
  if (mahiHaveActive && !(item.assignee === currentUser && item.status === "pick_up")) {
    throw new Error("mahi already have an active item. Complete or refer it before picking another.");
  }
  const next = "pick_up";
  if (!canTransition(item.status, next)) throw new Error("Invalid transition to Pick up.");
  return { ...item, assignee: currentUser, status: next, startTime: item.startTime ?? Date.now(), endTime: null };
}
async function apiMove(item, next) {
  await delay(250 + Math.random() * 250);
  if (!canTransition(item.status, next)) throw new Error(`Invalid transition from ${LABEL[item.status]} to ${LABEL[next]}.`);
  const leavingPick = item.status === "pick_up" && next !== "pick_up";
  if (leavingPick && item.startTime) {
    const now = Date.now();
    const session = now - item.startTime;
    return {
      ...item,
      status: next,
      startTime: null,
      endTime: now,
      spentMs: (item.spentMs || 0) + Math.max(0, session),
    };
  }
  return { ...item, status: next };
}

/* ======================= UI atoms ======================= */
function Toasts({ toasts, remove }) {
  return (
    <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
      {toasts.map((t) => (
        <div key={t.id} className={`px-3 py-2 rounded-xl shadow text-sm ${t.type === "error" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>
          <div className="flex items-start gap-2">
            <div className="font-medium">{t.type === "error" ? "Error" : "Success"}</div>
            <div className="opacity-80">{t.msg}</div>
            <button className="ml-2 opacity-60 hover:opacity-100" onClick={() => remove(t.id)}>✕</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatCard({ title, value, gradient, onClick }) {
  const g = {
    blue: "from-sky-500 to-blue-600 ring-sky-700/30",
    amber: "from-amber-500 to-orange-600 ring-amber-700/30",
    green: "from-emerald-500 to-green-600 ring-emerald-700/30",
  }[gradient];
  return (
    <button
      onClick={onClick}
      className={`relative w-full text-left overflow-hidden rounded-2xl bg-gradient-to-br ${g} text-white shadow-lg ring-1 transition hover:translate-y-[-1px] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-white/60`}
      title="Click to filter the grid"
    >
      <div className="p-5">
        <div className="text-xs uppercase tracking-wider/loose opacity-90">{title}</div>
        <div className="mt-1 text-4xl font-bold drop-shadow-sm">{value}</div>
      </div>
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute right-6 top-6 h-6 w-6 rounded-full bg-white/20" />
    </button>
  );
}

function Modal({ open, onClose, children, title }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h3 className="text-lg font-medium">{title}</h3>
          <button className="rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100" onClick={onClose}>✕</button>
        </div>
        <div className="max-h-[60vh] overflow-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function CommentsCell({ item, onAdd, onViewAll }) {
  const c = item.comments || [];
  const latest = c[c.length - 1];
  return (
    <div className="min-w-[260px]">
      {c.length > 0 ? (
        <div className="text-xs">
          <div className="text-slate-500 mb-0.5">({c.length}) latest</div>
          <div className="text-slate-800">{latest ? (latest.text.length > 40 ? latest.text.slice(0, 40) + "…" : latest.text) : ""}</div>
          <div className="text-slate-500">{latest ? fmtDateTime(latest.ts) : ""}</div>
        </div>
      ) : (
        <span className="text-slate-400 text-xs">No comments</span>
      )}
      <div className="mt-1 flex gap-2">
        <button type="button" className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-xs" onClick={onAdd}>Add</button>
        <button type="button" className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-xs hover:bg-slate-200" onClick={onViewAll} disabled={c.length === 0}>View all</button>
      </div>
    </div>
  );
}

function csvEscape(val) {
  if (val == null) return "";
  const s = String(val);
  return /[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function buildManagerCsvRows(items, LABEL, fmtDate, fmt, fmtDuration, totalSpentMs) {
  const header = [
    "ID", "Title", "Complaint Received", "Complaint Logged",
    "Assignee", "Status", "Start", "End", "Total Time Spent (hh:mm:ss)", "Latest Comment"
  ];
  const rows = [header];

  for (const it of items) {
    const latestComment = (it.comments && it.comments.length)
      ? `${new Date(it.comments[it.comments.length - 1].ts).toLocaleString()} - ${it.comments[it.comments.length - 1].author}: ${it.comments[it.comments.length - 1].text}`
      : "";

    rows.push([
      it.id,
      it.title,
      fmtDate(it.receivedDate),
      fmtDate(it.loggedDate),
      it.assignee ?? "",
      LABEL[it.status] ?? it.status,
      fmt(it.startTime),
      fmt(it.endTime),
      fmtDuration(totalSpentMs(it)),
      latestComment
    ].map(csvEscape));
  }
  return rows.map(r => r.join(",")).join("\n");
}
function triggerDownload(filename, text) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  URL.revokeObjectURL(url);
  a.remove();
}

/* ======================= Sorting ======================= */
const SortOrder = {
  NONE: "NONE",
  ASC: "ASC",
  DESC: "DESC",
};
const sortCycle = (ord) => (ord === SortOrder.NONE ? SortOrder.ASC : ord === SortOrder.ASC ? SortOrder.DESC : SortOrder.NONE);

function SortableTh({ label, columnKey, sortState, setSortState, className = "" }) {
  const state = sortState[columnKey] ?? SortOrder.NONE;
  return (
    <th
      className={`py-2 pr-4 cursor-pointer select-none ${className}`}
      onClick={() =>
        setSortState((prev) => {
          const next = sortCycle(prev[columnKey] ?? SortOrder.NONE);
          // make this column primary; reset others to NONE
          const fresh = Object.fromEntries(Object.keys(prev).map(k => [k, SortOrder.NONE]));
          return { ...fresh, [columnKey]: next };
        })
      }
      title={`Sort by ${label}`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className="text-slate-400 text-xs">
          {state === SortOrder.ASC ? "▲" : state === SortOrder.DESC ? "▼" : "↕"}
        </span>
      </span>
    </th>
  );
}

/* ======================= App ======================= */
export default function App() {
  /* ---- local storage ---- */
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem("wf_items_v1");
      return saved ? JSON.parse(saved) : initialItems;
    } catch {
      return initialItems;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("wf_items_v1", JSON.stringify(items));
    } catch {}
  }, [items]);

  /* ---- tabs & users ---- */
  const [tab, setTab] = useState("manager");
  const currentUser = "mahi";

  /* ---- selection & pending ---- */
  const [allocSelect, setAllocSelect] = useState({});
  const [referSelect, setReferSelect] = useState({});
  const [pending, setPending] = useState({});

  /* ---- toasts ---- */
  const [toasts, setToasts] = useState([]);
  const pushToast = (msg, type = "success") => setToasts((ts) => [...ts, { id: Math.random().toString(36).slice(2), msg, type }]);
  const removeToast = (id) => setToasts((ts) => ts.filter((t) => t.id !== id));

  /* ---- comments modal ---- */
  const [commentsItem, setCommentsItem] = useState(null);

  /* ---- live tick for timers ---- */
  const [, setTick] = useState(0);
  React.useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  /* ---- search with debounce ---- */
  const [managerQueryInput, setManagerQueryInput] = useState("");
  const [managerQuery, setManagerQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setManagerQuery(managerQueryInput), 250);
    return () => clearTimeout(id);
  }, [managerQueryInput]);
  const [userQuery, setUserQuery] = useState("");
  const [refQuery, setRefQuery] = useState("");

  const managerSearchRef = useRef(null);
  const userSearchRef = useRef(null);
  const refSearchRef = useRef(null);

  /* ---- modern filters (Manager) ---- */
  const [mgrStatusFilter, setMgrStatusFilter] = useState("ALL"); // single select for simplicity
  const [mgrAssigneeFilter, setMgrAssigneeFilter] = useState("ALL");
  const [mgrReceivedFrom, setMgrReceivedFrom] = useState("");
  const [mgrReceivedTo, setMgrReceivedTo] = useState("");
  const [mgrLoggedFrom, setMgrLoggedFrom] = useState("");
  const [mgrLoggedTo, setMgrLoggedTo] = useState("");

  // quick presets from clickable tiles
  function applyPreset(preset) {
    if (preset === "TOTAL") {
      setMgrStatusFilter("ALL");
    } else if (preset === "PIPELINE") {
      // anything except closed
      setMgrStatusFilter("PIPELINE");
    } else if (preset === "COMPLETED") {
      setMgrStatusFilter("ch_complaint_closed");
    } else if (STATUSES.includes(preset)) {
      setMgrStatusFilter(preset);
    }
    // clear others, keep search text
    setMgrAssigneeFilter("ALL");
    setMgrReceivedFrom("");
    setMgrReceivedTo("");
    setMgrLoggedFrom("");
    setMgrLoggedTo("");
  }

  /* ---- sorting state per table ---- */
  const [managerSort, setManagerSort] = useState({});
  const [userSort, setUserSort] = useState({});
  const [refSort, setRefSort] = useState({});

  /* ---- hotkeys ---- */
  useEffect(() => {
    let goMode = false;
    let goTimer = null;
    const isTypingEl = (el) => {
      const tag = el?.tagName?.toLowerCase();
      return tag === "input" || tag === "textarea" || el?.isContentEditable;
    };
    const focusSearchForTab = () => {
      if (tab === "manager" && managerSearchRef.current) managerSearchRef.current.focus();
      if (tab === "user" && userSearchRef.current) userSearchRef.current.focus();
      if (tab === "referrals" && refSearchRef.current) refSearchRef.current.focus();
    };
    function keyHandler(e) {
      if (isTypingEl(document.activeElement)) return;
      if (e.key === "/") { e.preventDefault(); focusSearchForTab(); return; }
      if (e.key.toLowerCase() === "g") { goMode = true; clearTimeout(goTimer); goTimer = setTimeout(() => (goMode = false), 1000); return; }
      if (goMode) {
        const k = e.key.toLowerCase();
        if (k === "m") setTab("manager");
        if (k === "u") setTab("user");
        if (k === "r") setTab("referrals");
        goMode = false; clearTimeout(goTimer);
      }
    }
    window.addEventListener("keydown", keyHandler);
    return () => { window.removeEventListener("keydown", keyHandler); clearTimeout(goTimer); };
  }, [tab]);

  /* ---- derived metrics ---- */
  const summary = useMemo(() => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    for (const it of items) counts[it.status]++;
    return counts;
  }, [items]);

  const totals = useMemo(() => {
    const total = items.length;
    const completed = items.filter((i) => i.status === "ch_complaint_closed").length;
    const pipeline = total - completed;
    return { total, pipeline, completed };
  }, [items]);

  const uniqueAssignees = useMemo(() => {
    const set = new Set(items.map(i => i.assignee).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const mahiHaveActive = useMemo(
    () => items.some((i) => i.assignee === currentUser && i.status === "pick_up"),
    [items]
  );
  const isPending = (item, action = null) => {
    const val = pending[item.id];
    if (action == null) return Boolean(val);
    return val === action;
  };
  const canActOn = (it) => {
    if (it.assignee === currentUser && it.status === "pick_up") return true;
    return !mahiHaveActive;
  };

  /* ======================= Filtering & Sorting (Manager) ======================= */
  function inDateRange(ts, fromISO, toISO) {
    if (!ts) return false;
    const d = new Date(ts);
    if (fromISO && d < new Date(fromISO)) return false;
    if (toISO && d > new Date(toISO + "T23:59:59.999")) return false;
    return true;
  }

  const managerFiltered = useMemo(() => {
    return items.filter((i) => {
      // Search
      if (!matchesFilter(i, managerQuery)) return false;

      // Status filter
      if (mgrStatusFilter === "PIPELINE") {
        if (i.status === "ch_complaint_closed") return false;
      } else if (mgrStatusFilter !== "ALL") {
        if (i.status !== mgrStatusFilter) return false;
      }

      // Assignee filter
      if (mgrAssigneeFilter !== "ALL") {
        if ((i.assignee ?? "") !== mgrAssigneeFilter) return false;
      }

      // Received date range
      if (mgrReceivedFrom || mgrReceivedTo) {
        if (!inDateRange(i.receivedDate, mgrReceivedFrom, mgrReceivedTo)) return false;
      }

      // Logged date range
      if (mgrLoggedFrom || mgrLoggedTo) {
        if (!inDateRange(i.loggedDate, mgrLoggedFrom, mgrLoggedTo)) return false;
      }

      return true;
    });
  }, [items, managerQuery, mgrStatusFilter, mgrAssigneeFilter, mgrReceivedFrom, mgrReceivedTo, mgrLoggedFrom, mgrLoggedTo]);

  function applySort(list, sortState) {
    const [col, order] = Object.entries(sortState).find(([, v]) => v !== SortOrder.NONE) || [];
    if (!col || order === SortOrder.NONE) return list;
    const dir = order === SortOrder.ASC ? 1 : -1;
    const cmp = (a, b) => {
      const va = valForCol(a, col);
      const vb = valForCol(b, col);
      if (va == null && vb == null) return 0;
      if (va == null) return -1 * dir;
      if (vb == null) return 1 * dir;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    };
    return [...list].sort(cmp);
  }
  function valForCol(it, col) {
    switch (col) {
      case "id": return it.id;
      case "title": return it.title;
      case "received": return it.receivedDate;
      case "logged": return it.loggedDate;
      case "assignee": return it.assignee ?? "";
      case "status": return LABEL[it.status] ?? it.status;
      case "start": return it.startTime ?? 0;
      case "end": return it.endTime ?? 0;
      case "elapsed": return currentElapsedMs(it);
      case "spent": return totalSpentMs(it);
      default: return "";
    }
  }
  const managerItems = useMemo(() => applySort(managerFiltered, managerSort), [managerFiltered, managerSort]);

  /* ======================= Per-tab filtered lists ======================= */
  const rawYourItems = useMemo(
    () => items.filter((i) => i.assignee === currentUser || (i.assignee === null && i.status === "complaint_unallocated")),
    [items]
  );
  const yourItemsFiltered = useMemo(() => rawYourItems.filter(i => matchesFilter(i, userQuery)), [rawYourItems, userQuery]);
  const yourItems = useMemo(() => applySort(yourItemsFiltered, userSort), [yourItemsFiltered, userSort]);

  const rawRefItems = useMemo(() => items.filter((i) => i.status.startsWith("ref_to_")), [items]);
  const referralItemsFiltered = useMemo(() => rawRefItems.filter(i => matchesFilter(i, refQuery)), [rawRefItems, refQuery]);
  const referralItems = useMemo(() => applySort(referralItemsFiltered, refSort), [referralItemsFiltered, refSort]);

  /* ======================= Actions ======================= */
  async function handleAllocate(item) {
    const handler = allocSelect[item.id] || CH_NAMES[0];
    setPending((p) => ({ ...p, [item.id]: "allocate" }));
    try {
      const updated = await apiAllocateToCH(item, handler);
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
      pushToast(`Allocated ${item.id} to ${handler}`);
    } catch (e) {
      pushToast(e.message || "Failed to allocate", "error");
    } finally {
      setPending((p) => ({ ...p, [item.id]: null }));
    }
  }
  async function handlePickUp(item) {
    setPending((p) => ({ ...p, [item.id]: "pickup" }));
    try {
      const updated = await apiPickUp(item, { currentUser, mahiHaveActive });
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
      pushToast(`Picked up ${item.id}`);
    } catch (e) {
      pushToast(e.message || "Failed to pick up", "error");
    } finally {
      setPending((p) => ({ ...p, [item.id]: null }));
    }
  }
  async function handleMove(item, next) {
    setPending((p) => ({ ...p, [item.id]: next }));
    try {
      const updated = await apiMove(item, next);
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
      pushToast(`${item.id} → ${LABEL[next]}`);
    } catch (e) {
      pushToast(e.message || "Failed to move status", "error");
    } finally {
      setPending((p) => ({ ...p, [item.id]: null }));
    }
  }
  function handleAddComment(item) {
    const text = window.prompt(`Add comment for ${item.id}:`);
    if (!text || !text.trim()) return;
    const note = { ts: Date.now(), author: currentUser, text: text.trim() };
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, comments: [...(it.comments ?? []), note] } : it)));
    pushToast(`Added comment on ${item.id}`);
  }

  /* ---- UI helpers ---- */
  const fmt = (ts) => (ts ? new Date(ts).toLocaleString() : "—");
  const TABLE_HEAD_GRADIENT = "bg-gradient-to-r from-indigo-50 via-sky-50 to-cyan-50 text-slate-700";
  const pill = (status) =>
    ({
      complaint_unallocated: "bg-gray-100 text-gray-800",
      ch_review: "bg-blue-100 text-blue-800",
      pick_up: "bg-amber-100 text-amber-800",
      ch_complaint_closed: "bg-emerald-100 text-emerald-800",
      ref_to_bo_uk: "bg-purple-100 text-purple-800",
      ref_to_bo_ind: "bg-purple-100 text-purple-800",
      ref_to_finance: "bg-purple-100 text-purple-800",
      ref_to_aps: "bg-purple-100 text-purple-800",
      ref_to_cuw: "bg-purple-100 text-purple-800",
      ref_to_fct: "bg-purple-100 text-purple-800",
      ref_to_client: "bg-purple-100 text-purple-800",
      ref_to_rs: "bg-purple-100 text-purple-800",
      ref_to_ph: "bg-purple-100 text-purple-800",
      ch_referral_complete: "bg-indigo-100 text-indigo-800",
      rwol_product: "bg-pink-100 text-pink-800",
      ref_to_timeline_update: "bg-purple-100 text-purple-800",
    }[status]);

  const referralTargets = [
    "ref_to_bo_uk",
    "ref_to_bo_ind",
    "ref_to_finance",
    "ref_to_aps",
    "ref_to_cuw",
    "ref_to_fct",
    "ref_to_client",
    "ref_to_rs",
    "ref_to_ph",
    "ref_to_timeline_update",
  ];

  /* ======================= Render ======================= */
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold">Complaints Workflow Tracker</h1>
          <p className="text-sm text-slate-600">Simplified Workflow Engine</p>
        </header>

        {/* Tabs */}
        <div className="mb-6 flex gap-2 rounded-2xl bg-gradient-to-r from-sky-50 via-indigo-50 to-cyan-50 p-2 shadow-sm ring-1 ring-slate-200">
          <button
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition hover:translate-y-[-1px] hover:shadow-md ${
              tab === "manager" ? "bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow" : "bg-white/70 text-slate-700 hover:bg-white"
            }`}
            onClick={() => setTab("manager")}
          >
            Manager Console
          </button>
          <button
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition hover:translate-y-[-1px] hover:shadow-md ${
              tab === "user" ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow" : "bg-white/70 text-slate-700 hover:bg-white"
            }`}
            onClick={() => setTab("user")}
          >
            User Console
          </button>
          <button
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium transition hover:translate-y-[-1px] hover:shadow-md ${
              tab === "referrals" ? "bg-gradient-to-r from-purple-500 to-fuchsia-500 text-white shadow" : "bg-white/70 text-slate-700 hover:bg-white"
            }`}
            onClick={() => setTab("referrals")}
          >
            Referral Teams
          </button>
        </div>

        {/* ---------- Manager Console ---------- */}
        {tab === "manager" && (
          <section className="grid gap-4 md:grid-cols-4 lg:grid-cols-6">
            {/* Clickable rollups */}
            <div className="md:col-span-4 lg:col-span-6 grid gap-4 sm:grid-cols-3">
              <StatCard title="Total complaints received" value={totals.total} gradient="blue" onClick={() => applyPreset("TOTAL")} />
              <StatCard title="Total complaints in pipeline" value={totals.pipeline} gradient="amber" onClick={() => applyPreset("PIPELINE")} />
              <StatCard title="Total complaints completed" value={totals.completed} gradient="green" onClick={() => applyPreset("COMPLETED")} />
            </div>

            {/* Status tiles (also clickable) */}
            {STATUSES.map((s) => (
              <button
                key={s}
                className="text-left bg-white rounded-2xl shadow p-4 ring-1 ring-slate-100 hover:shadow-md transition"
                title={DESC[s]}
                onClick={() => applyPreset(s)}
              >
                <div className="text-[11px] uppercase tracking-wide text-slate-500">{LABEL[s]}</div>
                <div className="mt-1 text-3xl font-bold">{summary[s]}</div>
              </button>
            ))}

            {/* Filters + Grid */}
            <div className="md:col-span-6 mt-2 rounded-2xl bg-white p-4 shadow">
              <div className="mb-3 flex flex-wrap gap-3 items-end">
                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Search</label>
                  <input
                    ref={managerSearchRef}
                    type="text"
                    className="border rounded-xl px-3 py-2 w-64"
                    placeholder="Search ID, title, status, comments…"
                    value={managerQueryInput}
                    onChange={(e) => setManagerQueryInput(e.target.value)}
                  />
                </div>

                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Status</label>
                  <select className="border rounded-xl px-3 py-2 w-56" value={mgrStatusFilter} onChange={(e) => setMgrStatusFilter(e.target.value)}>
                    <option value="ALL">All</option>
                    <option value="PIPELINE">Pipeline (not closed)</option>
                    <option disabled>──────────</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{LABEL[s]}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Assignee</label>
                  <select className="border rounded-xl px-3 py-2 w-44" value={mgrAssigneeFilter} onChange={(e) => setMgrAssigneeFilter(e.target.value)}>
                    <option value="ALL">All</option>
                    {uniqueAssignees.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Received from</label>
                  <input type="date" className="border rounded-xl px-3 py-2" value={mgrReceivedFrom} onChange={(e) => setMgrReceivedFrom(e.target.value)} />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Received to</label>
                  <input type="date" className="border rounded-xl px-3 py-2" value={mgrReceivedTo} onChange={(e) => setMgrReceivedTo(e.target.value)} />
                </div>

                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Logged from</label>
                  <input type="date" className="border rounded-xl px-3 py-2" value={mgrLoggedFrom} onChange={(e) => setMgrLoggedFrom(e.target.value)} />
                </div>
                <div className="flex flex-col">
                  <label className="text-xs text-slate-500 mb-1">Logged to</label>
                  <input type="date" className="border rounded-xl px-3 py-2" value={mgrLoggedTo} onChange={(e) => setMgrLoggedTo(e.target.value)} />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    className="h-10 rounded-xl px-3 bg-slate-900 text-white"
                    onClick={() => {
                      const csv = buildManagerCsvRows(managerItems, LABEL, fmtDate, fmt, fmtDuration, totalSpentMs);
                      triggerDownload(`complaints-manager-${new Date().toISOString().slice(0,10)}.csv`, csv);
                    }}
                    title="Export current (filtered/sorted) rows to CSV"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    className="h-10 rounded-xl px-3 bg-slate-100 text-slate-900 hover:bg-slate-200"
                    onClick={() => {
                      setManagerQueryInput("");
                      setMgrStatusFilter("ALL");
                      setMgrAssigneeFilter("ALL");
                      setMgrReceivedFrom("");
                      setMgrReceivedTo("");
                      setMgrLoggedFrom("");
                      setMgrLoggedTo("");
                      setManagerSort({});
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="overflow-auto rounded-2xl ring-1 ring-slate-100 hover:ring-slate-200 transition">
                <table className="min-w-full text-sm">
                  <thead className={TABLE_HEAD_GRADIENT + " border-b border-slate-200"}>
                    <tr className="text-left">
                      <SortableTh label="ID" columnKey="id" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Title" columnKey="title" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Complaint Received" columnKey="received" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Complaint Logged" columnKey="logged" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Assignee" columnKey="assignee" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Status" columnKey="status" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Start" columnKey="start" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="End" columnKey="end" sortState={managerSort} setSortState={setManagerSort} />
                      <SortableTh label="Total Time Spent" columnKey="spent" sortState={managerSort} setSortState={setManagerSort} />
                      <th className="py-2 pr-4">Comments</th>
                      <th className="py-2 pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managerItems.map((it) => (
                      <tr key={it.id} className="align-top border-t border-slate-100">
                        <td className="py-2 pr-4 font-mono">{it.id}</td>
                        <td className="py-2 pr-4">{it.title}</td>
                        <td className="py-2 pr-4">{fmtDate(it.receivedDate)}</td>
                        <td className="py-2 pr-4">{fmtDate(it.loggedDate)}</td>
                        <td className="py-2 pr-4">{it.assignee ?? "—"}</td>
                        <td className="py-2 pr-4">
                          <span className={`rounded-full px-2 py-1 text-xs ${pill(it.status)}`} title={DESC[it.status]}>
                            {LABEL[it.status]}
                          </span>
                        </td>
                        <td className="py-2 pr-4">{it.startTime ? fmt(it.startTime) : "—"}</td>
                        <td className="py-2 pr-4">{it.endTime ? fmt(it.endTime) : "—"}</td>
                        <td className="py-2 pr-4">{fmtDuration(totalSpentMs(it))}</td>
                        <td className="py-2 pr-4">
                          <CommentsCell item={it} onAdd={() => handleAddComment(it)} onViewAll={() => setCommentsItem(it)} />
                        </td>
                        <td className="min-w-[320px] py-2 pr-4">
                          {it.status === "complaint_unallocated" ? (
                            <div className="flex items-center gap-2">
                              <select
                                className="rounded-xl border px-2 py-1"
                                value={allocSelect[it.id] ?? CH_NAMES[0]}
                                onChange={(e) => setAllocSelect((s) => ({ ...s, [it.id]: e.target.value }))}
                                title="Choose Complaint Handler"
                              >
                                {CH_NAMES.map((name) => (
                                  <option key={name} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className={`rounded-xl px-3 py-1 ${isPending(it, "allocate") ? "bg-slate-200 text-slate-400" : "bg-blue-600 text-white"}`}
                                onClick={() => handleAllocate(it)}
                                disabled={isPending(it, "allocate")}
                                title="Allocate to selected CH (moves to CH Review)"
                              >
                                {isPending(it, "allocate") ? "Allocating…" : "Allocate"}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {managerItems.length === 0 && (
                      <tr>
                        <td colSpan={11} className="py-6 text-center text-slate-500">No records match your filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ---------- User Console ---------- */}
        {tab === "user" && (
          <section className="grid gap-4">
            <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow">
              <div>
                <h2 className="text-lg font-medium">Mahi's Queue</h2>
                <p className="text-sm text-slate-500">Signed in as <span className="font-medium">mahi</span></p>
              </div>
              {mahiHaveActive ? (
                <div className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-800">mahi have an active item</div>
              ) : (
                <div className="rounded-full bg-emerald-100 px-3 py-1 text-sm text-emerald-800">No active item</div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-4 shadow">
              <div className="mb-3">
                <input
                  ref={userSearchRef}
                  type="text"
                  className="w-full rounded-xl border px-3 py-2 md:w-80"
                  placeholder="Search your items…"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                />
              </div>

              <div className="overflow-auto rounded-2xl ring-1 ring-slate-100 hover:ring-slate-200 transition">
                <table className="min-w-full text-sm">
                  <thead className={TABLE_HEAD_GRADIENT + " border-b border-slate-200"}>
                    <tr className="text-left">
                      <SortableTh label="ID" columnKey="id" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Title" columnKey="title" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Complaint Received" columnKey="received" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Complaint Logged" columnKey="logged" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Assignee" columnKey="assignee" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Status" columnKey="status" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Start" columnKey="start" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="End" columnKey="end" sortState={userSort} setSortState={setUserSort} />
                      <SortableTh label="Elapsed" columnKey="elapsed" sortState={userSort} setSortState={setUserSort} />
                      <th className="py-2 pr-4">Comments</th>
                      <th className="py-2 pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yourItems.map((it) => (
                      <tr key={it.id} className="align-top border-t border-slate-100">
                        <td className="py-2 pr-4 font-mono">{it.id}</td>
                        <td className="py-2 pr-4">{it.title}</td>
                        <td className="py-2 pr-4">{fmtDate(it.receivedDate)}</td>
                        <td className="py-2 pr-4">{fmtDate(it.loggedDate)}</td>
                        <td className="py-2 pr-4">{it.assignee ?? "—"}</td>
                        <td className="py-2 pr-4">
                          <span className={`rounded-full px-2 py-1 text-xs ${pill(it.status)}`} title={DESC[it.status]}>
                            {LABEL[it.status]}
                          </span>
                        </td>
                        <td className="py-2 pr-4">{it.startTime ? fmt(it.startTime) : "—"}</td>
                        <td className="py-2 pr-4">{it.endTime ? fmt(it.endTime) : "—"}</td>
                        <td className="py-2 pr-4">{fmtDuration(currentElapsedMs(it))}</td>
                        <td className="py-2 pr-4">
                          <CommentsCell item={it} onAdd={() => handleAddComment(it)} onViewAll={() => setCommentsItem(it)} />
                        </td>
                        <td className="min-w-[360px] py-2 pr-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {it.status === "ch_review" && it.assignee === currentUser && (
                              <button
                                type="button"
                                disabled={!canActOn(it) || isPending(it, "pickup")}
                                className={`rounded-xl px-3 py-1 ${!canActOn(it) || isPending(it, "pickup") ? "bg-slate-200 text-slate-400" : "bg-blue-600 text-white"}`}
                                onClick={() => handlePickUp(it)}
                                title="Pick up and start processing"
                              >
                                {isPending(it, "pickup") ? "Picking…" : "Pick up"}
                              </button>
                            )}
                            {it.status === "pick_up" && it.assignee === currentUser && (
                              <>
                                <div className="flex items-center gap-2">
                                  <select
                                    className="rounded-xl border px-2 py-1"
                                    value={referSelect[it.id] ?? "ref_to_bo_uk"}
                                    onChange={(e) => setReferSelect((s) => ({ ...s, [it.id]: e.target.value }))}
                                    title="Choose referral destination"
                                  >
                                    {referralTargets.map((next) => (
                                      <option key={next} value={next}>{LABEL[next]}</option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={isPending(it, "referring")}
                                    className={`rounded-xl px-3 py-1 ${isPending(it, "referring") ? "bg-slate-200 text-slate-400" : "bg-purple-600 text-white"}`}
                                    onClick={() => {
                                      const next = referSelect[it.id] ?? "ref_to_bo_uk";
                                      setPending((p) => ({ ...p, [it.id]: "referring" }));
                                      handleMove(it, next).finally(() => setPending((p) => ({ ...p, [it.id]: null })));
                                    }}
                                    title={DESC[referSelect[it.id] ?? "ref_to_bo_uk"]}
                                  >
                                    Refer
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  disabled={isPending(it, "ch_complaint_closed")}
                                  className={`rounded-xl px-3 py-1 ${isPending(it, "ch_complaint_closed") ? "bg-slate-200 text-slate-400" : "bg-emerald-600 text-white"}`}
                                  onClick={() => handleMove(it, "ch_complaint_closed")}
                                  title="Close complaint"
                                >
                                  {isPending(it, "ch_complaint_closed") ? "Closing…" : "Close"}
                                </button>
                              </>
                            )}
                            {it.status.startsWith("ref_to_") && <span className="text-xs text-slate-400">Waiting on referral team…</span>}
                            {it.status === "ch_referral_complete" && it.assignee === currentUser && (
                              <button
                                type="button"
                                disabled={isPending(it, "pick_up")}
                                className={`rounded-xl px-3 py-1 ${isPending(it, "pick_up") ? "bg-slate-200 text-slate-400" : "bg-blue-600 text-white"}`}
                                onClick={() => handleMove(it, "pick_up")}
                                title="Re-pick and continue processing"
                              >
                                {isPending(it, "pick_up") ? "Picking…" : "Re-pick"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {yourItems.length === 0 && (
                      <tr>
                        <td colSpan={11} className="py-6 text-center text-slate-500">No items in your queue.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ---------- Referral Teams Console ---------- */}
        {tab === "referrals" && (
          <section className="grid gap-4">
            <div className="rounded-2xl bg-white p-4 shadow">
              <h2 className="mb-3 text-lg font-medium">Referral Queue</h2>

              <div className="mb-3">
                <input
                  ref={refSearchRef}
                  type="text"
                  className="w-full rounded-xl border px-3 py-2 md:w-80"
                  placeholder="Search referral items…"
                  value={refQuery}
                  onChange={(e) => setRefQuery(e.target.value)}
                />
              </div>

              <div className="overflow-auto rounded-2xl ring-1 ring-slate-100 hover:ring-slate-200 transition">
                <table className="min-w-full text-sm">
                  <thead className={TABLE_HEAD_GRADIENT + " border-b border-slate-200"}>
                    <tr className="text-left">
                      <SortableTh label="ID" columnKey="id" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Title" columnKey="title" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Complaint Received" columnKey="received" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Complaint Logged" columnKey="logged" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Assignee" columnKey="assignee" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Status" columnKey="status" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Start" columnKey="start" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="End" columnKey="end" sortState={refSort} setSortState={setRefSort} />
                      <SortableTh label="Elapsed" columnKey="elapsed" sortState={refSort} setSortState={setRefSort} />
                      <th className="py-2 pr-4">Comments</th>
                      <th className="py-2 pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referralItems.length === 0 && (
                      <tr>
                        <td colSpan={11} className="py-6 text-slate-500 text-center">No items in referral queues.</td>
                      </tr>
                    )}
                    {referralItems.map((it) => (
                      <tr key={it.id} className="align-top border-t border-slate-100">
                        <td className="py-2 pr-4 font-mono">{it.id}</td>
                        <td className="py-2 pr-4">{it.title}</td>
                        <td className="py-2 pr-4">{fmtDate(it.receivedDate)}</td>
                        <td className="py-2 pr-4">{fmtDate(it.loggedDate)}</td>
                        <td className="py-2 pr-4">{it.assignee ?? "—"}</td>
                        <td className="py-2 pr-4">
                          <span className={`rounded-full px-2 py-1 text-xs ${pill(it.status)}`} title={DESC[it.status]}>
                            {LABEL[it.status]}
                          </span>
                        </td>
                        <td className="py-2 pr-4">{it.startTime ? fmt(it.startTime) : "—"}</td>
                        <td className="py-2 pr-4">{it.endTime ? fmt(it.endTime) : "—"}</td>
                        <td className="py-2 pr-4">{fmtDuration(currentElapsedMs(it))}</td>
                        <td className="py-2 pr-4">
                          <CommentsCell item={it} onAdd={() => handleAddComment(it)} onViewAll={() => setCommentsItem(it)} />
                        </td>
                        <td className="min-w-[240px] py-2 pr-4">
                          <button
                            type="button"
                            disabled={isPending(it, "ch_referral_complete")}
                            className={`rounded-xl px-3 py-1 ${isPending(it, "ch_referral_complete") ? "bg-slate-200 text-slate-400" : "bg-indigo-600 text-white"}`}
                            onClick={() => handleMove(it, "ch_referral_complete")}
                            title="Return to CH (Referral Complete)"
                          >
                            {isPending(it, "ch_referral_complete") ? "Completing…" : "Mark Referral Complete"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Comments History Modal */}
      <Modal
        open={Boolean(commentsItem)}
        onClose={() => setCommentsItem(null)}
        title={commentsItem ? `Comments — ${commentsItem.id} • ${commentsItem.title}` : "Comments"}
      >
        {commentsItem && (commentsItem.comments?.length ?? 0) > 0 ? (
          <div className="space-y-3">
            {commentsItem.comments
              .slice()
              .sort((a, b) => a.ts - b.ts)
              .map((c, idx) => (
                <div key={c.ts + "-" + idx} className="rounded-xl border p-3">
                  <div className="mb-1 text-sm text-slate-500">
                    <span className="font-medium">{c.author}</span> · {fmtDateTime(c.ts)}
                  </div>
                  <div className="text-slate-900">{c.text}</div>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-sm text-slate-500">No comments yet.</div>
        )}

        <div className="mt-4 flex items-center justify-end gap-2 border-t pt-3">
          <button className="rounded-xl bg-slate-100 px-3 py-1 text-slate-800 hover:bg-slate-200" onClick={() => setCommentsItem(null)}>
            Close
          </button>
          <button
            className="rounded-xl bg-slate-900 px-3 py-1 text-white"
            onClick={() => {
              const txt = window.prompt("Add a comment:");
              if (!txt || !txt.trim()) return;
              const note = { ts: Date.now(), author: "mahi", text: txt.trim() };
              setItems((prev) =>
                prev.map((it) => (it.id === commentsItem.id ? { ...it, comments: [...(it.comments ?? []), note] } : it))
              );
            }}
          >
            Add comment
          </button>
        </div>
      </Modal>

      <Toasts toasts={toasts} remove={removeToast} />
    </div>
  );
}
