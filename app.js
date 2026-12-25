"use strict";
(() => {
const CFG = window.PLAN_CONFIG || {}, AVATARE = window.PLAN_AVATARE || {};
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_KEY);
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app"), sheet = $("#sheet");

// ---------- Status ----------
const STATUS = { S: "Spät", H: "Homeoffice", K: "Krank", U: "Urlaub", W: "Wunschfrei", A: "Abordnung", L: "Lehrgang" };
const SOFT = { H: "Home\u00ADoffice", W: "Wunsch\u00ADfrei", A: "Ab\u00ADordnung", L: "Lehr\u00ADgang" };
const ICON = {
  S: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  H: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  U: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  W: '<path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800 6.600 19.700l1.100-6.100L3.200 9.400l6.100-.8z"/>',
  K: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0zM12 9v8"/>',
  A: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M3 13h18M12 12v2"/>',
  L: '<path d="M2 9l10-5 10 5-10 5zM6 11.500V16c0 1.500 3 3 6 3s6-1.500 6-3v-4.500M22 9v6"/>',
  T: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  buero: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3M16.500 13v0M16.500 17v0"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
  bell: '<path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20.500a2.200 2.200 0 0 0 4 0"/>',
};
const ic = (k, s = 20) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const label = (st, note) => (st === "T" ? note : STATUS[st] ? STATUS[st] + (note ? ` (${note})` : "") : "Im Büro");

// ---------- Datum ----------
const DOW = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => add(d, -((d.getDay() + 6) % 7));
const dayTxt = (s) => { const d = fromIso(s); return `${DOW[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`; };
function weekNo(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const holCache = {};
function holiday(d) { // Hessen, dazu die beiden freien Tage 24.12. und 31.12.
  const y = d.getFullYear();
  if (!holCache[y]) {
    const E = easter(y), h = (holCache[y] = {});
    [[new Date(y, 0, 1), "Neujahr"], [add(E, -2), "Karfreitag"], [add(E, 1), "Ostermontag"], [new Date(y, 4, 1), "Tag der Arbeit"],
     [add(E, 39), "Christi Himmelfahrt"], [add(E, 50), "Pfingstmontag"], [add(E, 60), "Fronleichnam"],
     [new Date(y, 9, 3), "Tag der Deutschen Einheit"], [new Date(y, 11, 24), "Heiligabend"], [new Date(y, 11, 25), "1. Weihnachtstag"], [new Date(y, 11, 26), "2. Weihnachtstag"], [new Date(y, 11, 31), "Silvester"],
    ].forEach(([x, n]) => { h[iso(x)] = n; });
  }
  return holCache[y][iso(d)];
}
const isWork = (d) => d.getDay() % 6 !== 0 && !holiday(d);
function workDays(from, to) { // nur Arbeitstage, höchstens ein Jahr
  const out = [];
  if (!from || !to) return out;
  for (let d = fromIso(from), i = 0; iso(d) <= to && i < 366; d = add(d, 1), i++) if (isWork(d)) out.push(iso(d));
  return out;
}
const hm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const stampShort = (t) => { const d = new Date(t); return iso(d) === iso(new Date()) ? hm(d) : `${d.getDate()}.${d.getMonth() + 1}.`; };
function stampLong(t) {
  const d = new Date(t), k = iso(d), n = new Date();
  const day = k === iso(n) ? "heute" : k === iso(add(n, -1)) ? "gestern" : `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  return `${day}, ${hm(d)} Uhr`;
}

// ---------- Zustand ----------
// Startwoche: am Wochenende schon die nächste, passend zu den Kacheln.
const homeWeek = () => { const n = new Date(); return monday(n.getDay() % 6 ? n : add(n, 2)); };
let home = homeWeek();
const S = { me: null, all: false, members: {}, entries: {}, week: home, unseen: 0, seen: 0, error: "", from: null, to: null };
// Sichtbar: eine Woche zurück bis drei Wochen voraus.
const BACK = 1, AHEAD = 3;
const inRange = (w) => { const m = monday(new Date()); return iso(w) >= iso(add(m, -7 * BACK)) && iso(w) <= iso(add(m, 7 * AHEAD)); };
const firstDay = () => iso(add(monday(new Date()), -7 * BACK)), lastDay = () => iso(add(monday(new Date()), 7 * AHEAD + 4));
const nameOf = (slot) => (slot ? S.members[slot]?.name || `Name ${slot}` : "Verwaltung");
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8];
const ek = (day, slot) => `${day}_${slot}`;

// ---------- Daten: Demo ----------
function demoApi() {
  const KEY = "schichtplan-demo-2";
  let mem;
  const seed = () => {
    const m = monday(new Date()), now = Date.now(), db = { me: 1, members: {}, entries: {}, log: [], seen: {} };
    SLOTS.forEach((s) => { db.members[s] = { name: `Name ${s}`, avatar: null }; });
    const put = (i, slot, status, note, by, ago) => {
      const day = iso(add(m, i)), at = new Date(now - ago * 36e5).toISOString();
      db.entries[ek(day, slot)] = { status, note, updated_at: at, updated_by: by };
      db.log.push({ id: db.log.length + 1, day, slot, old_status: null, old_note: null, new_status: status, new_note: note, changed_by: by, changed_at: at });
    };
    [[0, 1, "H"], [1, 1, "H"], [2, 1, "S"], [0, 2, "U"], [1, 2, "U"], [2, 2, "U"], [3, 2, "U"], [0, 3, "S"], [1, 3, "S"], [3, 3, "H"], [0, 4, "W"], [1, 5, "H"]]
      .forEach(([i, s, st], n) => put(i, s, st, null, s, 120 - n * 6));
    put(3, 4, "K", null, 4, 5); put(2, 5, "T", "ab 10 Uhr da", 5, 3); put(3, 1, "S", "bis 20 Uhr", 3, 1);
    return db;
  };
  const read = () => { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x) return (mem = x); } catch { /* gesperrt */ } return mem || (mem = seed()); };
  const write = (db) => { mem = db; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* gesperrt */ } };
  write(read());
  return {
    async load() {
      const db = read();
      S.me = db.me; S.all = db.me === 1; S.members = db.members; S.entries = { ...db.entries }; S.seen = db.seen[db.me] || 0;
      S.unseen = db.log.filter((l) => l.slot === db.me && l.changed_by !== db.me && l.id > S.seen).length;
    },
    async set(days, slot, status, note) {
      const db = read(), at = new Date().toISOString();
      for (const day of days) {
        const k = ek(day, slot), o = db.entries[k] || {};
        if ((o.status || null) === status && (o.note || null) === note) continue;
        db.entries[k] = { status, note, updated_at: at, updated_by: db.me };
        db.log.push({ id: db.log.length + 1, day, slot, old_status: o.status || null, old_note: o.note || null, new_status: status, new_note: note, changed_by: db.me, changed_at: at });
      }
      write(db);
    },
    async log({ day, slot, before, limit }) {
      return read().log.filter((l) => (!slot || l.slot === slot) && (!day || l.day === day) && (!before || l.id < before)).reverse().slice(0, limit);
    },
    async seen(id) { const db = read(); db.seen[db.me] = Math.max(db.seen[db.me] || 0, id); write(db); },
    async profile(v) { const db = read(); Object.assign(db.members[db.me], v); write(db); },
    as(slot) { const db = read(); db.me = slot; write(db); },
    listen(cb) { window.addEventListener("storage", (e) => { if (e.key === KEY) cb(); }); },
  };
}

// ---------- Daten: Supabase ----------
function liveApi() {
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  let channel;
  return {
    sb,
    async load() {
      if (!S.me) S.me = ok(await sb.rpc("my_slot"));
      if (!S.me) return;
      const t = new Date(), from = firstDay(), to = lastDay();
      const cols = "day,slot,status,note,updated_at,updated_by";
      // Wer alle Änderungen sehen darf, entscheidet die Datenbank. Im Zweifel: nur die eigenen.
      const [all, ...rest] = await Promise.all([
        sb.rpc("sieht_alles"),
        sb.from("members").select("slot,name,avatar"),
        sb.from("entries").select(cols).gte("day", from).lte("day", to),
        sb.from("entries").select(cols).gte("day", iso(t)).lte("day", iso(add(t, 14))),
        sb.from("read_state").select("seen_log").maybeSingle(),
      ]);
      const [m, e, now, r] = rest.map(ok);
      S.all = all.data === true;
      S.seen = r?.seen_log || 0;
      const c = await sb.from("change_log").select("id", { count: "exact", head: true })
        .eq("slot", S.me).gt("id", S.seen).or(`changed_by.is.null,changed_by.neq.${S.me}`);
      if (c.error) throw c.error;
      S.unseen = c.count || 0;
      S.members = Object.fromEntries(m.map((x) => [x.slot, x]));
      S.entries = Object.fromEntries([...now, ...e].map((x) => [ek(x.day, x.slot), x]));
    },
    async set(days, slot, status, note) {
      const id = ok(await sb.rpc("set_entries", { p_days: days, p_slot: slot, p_status: status, p_note: note }));
      // Push ist Zugabe: scheitert sie, bleibt die Änderung trotzdem gespeichert.
      if (id && slot !== S.me && CFG.VAPID_PUBLIC) sb.functions.invoke("push", { body: { id } }).catch(() => {});
    },
    async log({ day, slot, before, limit }) {
      let q = sb.from("change_log").select("id,day,slot,old_status,old_note,new_status,new_note,changed_by,changed_at").order("id", { ascending: false }).limit(limit);
      if (day) q = q.eq("day", day);
      if (slot) q = q.eq("slot", slot);
      if (before) q = q.lt("id", before);
      return ok(await q);
    },
    // Anmelden, Startcode einlösen, PIN ändern: läuft über den Server, der Fehlversuche zählt.
    async pin(body) {
      const { data, error } = await sb.functions.invoke("anmelden", { body });
      if (error) {
        const m = await error.context?.json?.().catch(() => null);
        throw new Error(m?.error || "Keine Verbindung. Bitte später nochmal versuchen.");
      }
      ok(await sb.auth.setSession(data));
    },
    async wishes() {
      const [list, all] = await Promise.all([
        sb.from("wishes").select("id,slot,text,created_at,done_at").order("id", { ascending: false }).limit(200), sb.rpc("liest_wuensche")]);
      return { list: ok(list), all: ok(all) === true };
    },
    async wish(text) { ok(await sb.rpc("add_wish", { p_text: text })); },
    async wishDone(id, done) { ok(await sb.rpc("wish_done", { p_id: id, p_done: done })); },
    async seen(id) { ok(await sb.rpc("mark_seen", { p_id: id })); },
    async profile(v) { ok(await sb.from("members").update(v).eq("slot", S.me)); },
    listen(cb) {
      if (channel) return;
      channel = sb.channel("plan");
      ["entries", "change_log", "members"].forEach((table) => channel.on("postgres_changes", { event: "*", schema: "public", table }, cb));
      channel.subscribe((s) => { if (s === "SUBSCRIBED") cb(); });
    },
  };
}
const api = DEMO ? demoApi() : liveApi();

// ---------- Push ----------
const push = {
  can: !DEMO && !!CFG.VAPID_PUBLIC && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  // Nicht auf "ready" warten: das hängt für immer, wenn sw.js nicht registriert werden konnte.
  async sub() { return push.can ? ((await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) || null) : null; },
  async save(s) {
    const j = s.toJSON();
    const { error } = await api.sb.rpc("save_push", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    if (error) throw error;
  },
  async on() {
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Benachrichtigungen sind im Handy blockiert. Bitte in den Einstellungen erlauben.");
    const b = atob(CFG.VAPID_PUBLIC.replace(/-/g, "+").replace(/_/g, "/"));
    await navigator.serviceWorker.register("sw.js");
    const reg = await navigator.serviceWorker.ready;
    await push.save(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(b, (c) => c.charCodeAt(0)) }));
  },
  async off() {
    const s = await push.sub(); if (!s) return;
    await api.sb.rpc("delete_push", { p_endpoint: s.endpoint });
    await s.unsubscribe();
  },
};

// ---------- Ansicht ----------
const avatar = (slot, size) => {
  const src = AVATARE[S.members[slot]?.avatar], n = nameOf(slot), num = /^Name \d$/.test(n) ? n.slice(5) : [...n][0].toUpperCase();
  return `<span class="av ${size} a${slot}" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="">` : esc(num)}</span>`;
};
function pane(start, live) {
  if (!inRange(start)) return '<div class="pane" inert></div>';
  const today = iso(new Date());
  let h = `<div class="pane" ${live ? "" : "inert"}>`;
  SLOTS.forEach((s) => { h += `<div class="who c1 r${s + 1}">${avatar(s, "m")}<span>${esc(nameOf(s))}</span></div>`; });
  for (let i = 0; i < 5; i++) {
    const d = add(start, i), day = iso(d), hol = holiday(d);
    h += `<div class="dh c${i + 2} r1 ${hol ? "hol" : ""} ${day === today ? "today" : ""}">${DOW[d.getDay()]}<b>${d.getDate()}</b></div>`;
    if (hol) { h += `<div class="holc c${i + 2} all"><span>${hol}</span></div>`; continue; }
    SLOTS.forEach((s) => {
      const e = S.entries[ek(day, s)], st = e?.status;
      const say = `${nameOf(s)}, ${dayTxt(day)}: ${label(st, e?.note)}${e ? `, zuletzt geändert ${stampLong(e.updated_at)} von ${nameOf(e.updated_by)}` : ""}`;
      h += `<button class="cell c${i + 2} r${s + 1} ${st || "none"}" data-day="${day}" data-slot="${s}" aria-label="${esc(say)}">`
        + (st ? `${ic(st, 19)}<span class="l">${st === "T" ? esc(e.note) : SOFT[st] || STATUS[st]}</span>` : `${ic("buero", 19)}<span class="l">Im Büro</span>`)
        + (e ? `<span class="t">${stampShort(e.updated_at)}</span>` : "") + (st && st !== "T" && e.note ? '<span class="x"></span>' : "") + "</button>";
    });
  }
  return h + "</div>";
}
function render() {
  const now = new Date(); let d = add(now, 0);
  while (!isWork(d)) d = add(d, 1);
  const isToday = iso(d) === iso(now), why = holiday(now);
  const h = homeWeek(); // App lief weiter: Wer auf der Startwoche stand, rückt mit.
  if (iso(h) !== iso(home)) { if (iso(S.week) === iso(home)) S.week = h; home = h; }
  if (!inRange(S.week)) S.week = h;
  const w = S.week, end = add(w, 4), cur = iso(w) === iso(h);
  app.innerHTML = `<div class="top"><div class="bar"><h1>${isToday ? "" : `<small>${why ? `Heute: ${why}. ` : ""}Nächster Arbeitstag:</small>`}${isToday ? "Heute, " : ""}${DOW[d.getDay()]} ${d.getDate()}. ${MON[d.getMonth()]}</h1>
    <div class="acts"><button class="ib" data-act="log" aria-label="Änderungen${S.unseen ? `, ${S.unseen} neue für dich` : ""}">${ic("bell", 22)}${S.unseen ? `<span class="badge">${S.unseen > 99 ? "99+" : S.unseen}</span>` : ""}</button>
    <button class="ib" data-act="me" aria-label="Mein Profil: ${esc(nameOf(S.me))}">${avatar(S.me, "s")}</button></div></div>
    ${S.error ? `<p class="err" role="alert">${esc(S.error)}</p>` : ""}
    <div class="tiles">${SLOTS.map((s) => { const e = S.entries[ek(iso(d), s)], st = e?.status;
      return `<div class="tile ${st || "none"}">${avatar(s, "s")}<span class="n">${esc(nameOf(s))}</span>${ic(st || "buero", 22)}<span class="l">${st === "T" ? esc(e.note) : st ? SOFT[st] || STATUS[st] : "Im Büro"}</span></div>`; }).join("")}</div></div>
    <section class="week"><div class="bar"><h2>Woche ${weekNo(w)}<small>${w.getDate()}.${w.getMonth() === end.getMonth() ? "" : ` ${MON[w.getMonth()]}`} – ${end.getDate()}. ${MON[end.getMonth()]} ${end.getFullYear()}</small></h2>
    <div class="acts">${cur ? "" : '<button class="now" data-act="now">Heute</button>'}<button class="ib" data-act="prev"${inRange(add(w, -7)) ? "" : " disabled"} aria-label="Vorherige Woche">${ic("prev")}</button><button class="ib" data-act="next"${inRange(add(w, 7)) ? "" : " disabled"} aria-label="Nächste Woche">${ic("next")}</button></div></div>
    <div class="view"><div class="track">${pane(add(w, -7))}${pane(w, true)}${pane(add(w, 7))}</div></div>
    <p class="hint">Kleine Zahl im Feld: zuletzt geändert</p>${DEMO ? "" : '<button class="b wish" data-act="wish">Wunsch zur App schreiben</button>'}</section>`;
}

// ---------- Laden ----------
let loading = null, again = false, lastUnseen = null;
function refresh() {
  if (loading) { again = true; return loading; }
  loading = (async () => {
    do {
      again = false;
      try { await api.load(); S.error = ""; } catch (e) { console.error(e); S.error = "Keine Verbindung. Der Plan ist vielleicht nicht aktuell."; }
    } while (again);
    loading = null;
    if (!S.me) return S.error ? retryView() : noAccess();
    if (lastUnseen !== null && S.unseen > lastUnseen) announce();
    lastUnseen = S.unseen;
    if (!drag) render();
  })();
  return loading;
}
async function announce() {
  try {
    const l = (await api.log({ slot: S.me, limit: 10 })).find((x) => x.changed_by !== S.me);
    if (l) toast(`${nameOf(l.changed_by)} hat deinen Eintrag am ${dayTxt(l.day)} geändert: ${label(l.old_status, l.old_note)} → ${label(l.new_status, l.new_note)}`);
  } catch { /* Glocke zeigt es trotzdem */ }
}
let toastT;
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), 5000); }

// ---------- Woche schieben ----------
let drag = null, moved = false;
function slide(n) {
  if (!inRange(add(S.week, 7 * n))) return;
  const t = $(".track"); if (!t || t.classList.contains("go")) return;
  t.style.transform = ""; t.classList.add("go", n < 0 ? "to-prev" : "to-next");
  setTimeout(() => { S.week = add(S.week, 7 * n); render(); refresh(); }, 230);
}
app.addEventListener("pointerdown", (e) => {
  moved = false;
  if (e.button || !e.target.closest(".track") || $(".track.go")) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false };
});
window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x;
  if (!drag.on) {
    if (Math.abs(drag.dx) < 10) return;
    if (Math.abs(e.clientY - drag.y) > Math.abs(drag.dx)) { drag = null; return; }
    drag.on = moved = true;
  }
  // Am Rand gibt der Plan nur ein wenig nach und springt zurück.
  const dx = inRange(add(S.week, drag.dx < 0 ? 7 : -7)) ? drag.dx : drag.dx / 5;
  $(".track").style.transform = `translateX(calc(-100% + ${dx}px))`;
});
const drop = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { dx, on } = drag; drag = null;
  if (!on) return;
  if (e.type === "pointerup" && Math.abs(dx) > 50 && inRange(add(S.week, dx < 0 ? 7 : -7))) slide(dx < 0 ? 1 : -1);
  else { const t = $(".track"); t.classList.add("go"); t.style.transform = ""; setTimeout(render, 230); }
};
window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
document.addEventListener("keydown", (e) => {
  if (sheet.open || !$(".track")) return;
  if (e.key === "ArrowLeft") slide(-1); if (e.key === "ArrowRight") slide(1);
});
app.addEventListener("click", (e) => {
  if (moved) { moved = false; return; }
  const c = e.target.closest("[data-day]"); if (c) return editSheet(c.dataset.day, +c.dataset.slot);
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "prev") slide(-1); else if (a === "next") slide(1);
  else if (a === "now") { S.week = homeWeek(); render(); refresh(); }
  else if (a === "log") logSheet(); else if (a === "me") meSheet(); else if (a === "wish") wishSheet();
});

// ---------- Fenster ----------
function open(html) { sheet.innerHTML = `<div class="sh" tabindex="-1" autofocus>${html}</div>`; if (!sheet.open) sheet.showModal(); sheet.firstChild.focus({ preventScroll: true }); sheet.scrollTop = 0; }
const close = () => sheet.close();
sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) close(); });
const fail = (e) => { const p = $(".err", sheet); if (p) p.textContent = e?.message && /[äöü]|bitte/i.test(e.message) ? e.message : "Das hat nicht geklappt. Bitte Verbindung prüfen und nochmal versuchen."; };
async function busy(btn, fn) { btn.disabled = true; try { await fn(); } catch (e) { console.error(e); fail(e); } finally { btn.disabled = false; } }
const logItem = (l, withWho) => `<li class="${withWho && l.slot === S.me && l.changed_by !== S.me && l.id > S.seen ? "new" : ""}">${withWho ? `${esc(nameOf(l.slot))}, ${dayTxt(l.day)}: ` : ""}${esc(label(l.old_status, l.old_note))} → ${esc(label(l.new_status, l.new_note))}<small>${stampLong(l.changed_at)} von ${esc(nameOf(l.changed_by))}</small></li>`;

function editSheet(day, slot) {
  const e = S.entries[ek(day, slot)], st = e?.status || "", history = S.all || slot === S.me;
  const btn = (k, t) => `<button type="button" class="${k || "none"}" data-st="${k}" aria-pressed="${st === k}">${ic(k || "buero", 20)}${t}</button>`;
  open(`<div><h2>${esc(nameOf(slot))}, ${dayTxt(day)}</h2><p>${e ? `Zuletzt geändert ${stampLong(e.updated_at)} von ${esc(nameOf(e.updated_by))}` : "Noch nie geändert"}</p></div>
    <div class="two"><label class="f">Von<input id="von" type="date" value="${day}" min="${firstDay()}" max="${lastDay()}" required></label><label class="f">Bis<input id="bis" type="date" value="${day}" min="${day}" max="${lastDay()}" required></label></div>
    <p id="span" aria-live="polite"></p>
    <div class="opts">${Object.entries(STATUS).map(([k, t]) => btn(k, SOFT[k] || t)).join("")}${btn("", "Im Büro")}</div>
    <p class="err" role="alert"></p>
    <label class="f">Freitext (allein, oder erst Text und dann Status antippen)<input id="note" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="z. B. ab 10 Uhr da" value="${esc(e?.note)}"></label>
    <div class="two"><button class="b" data-close>Schließen</button><button class="b p" id="save">Text speichern</button></div>
    ${history ? '<h3>Verlauf</h3><ul class="log" id="hist"><li>Lädt …</li></ul>' : ""}`);
  const von = $("#von"), bis = $("#bis"), text = $("#note");
  let typed = false;
  text.oninput = () => { typed = true; };
  const span = () => {
    if (von.value) bis.min = von.value;
    const n = workDays(von.value, bis.value).length;
    $("#span").textContent = von.value === bis.value ? "Status antippen, er ist sofort gespeichert. Für mehrere Tage zuerst „Bis“ ändern."
      : n ? `Status antippen: Gilt sofort für ${n === 1 ? "einen Arbeitstag" : `${n} Arbeitstage`}. Wochenenden und Feiertage werden übersprungen, vor dem Überschreiben vorhandener Einträge wird gefragt.` : "";
  };
  von.onchange = () => { if (von.value && (!bis.value || bis.value < von.value)) bis.value = von.value; span(); };
  bis.onchange = span; span();
  const save = (status, note, fromText) => {
    try {
      if (!von.value || !bis.value) throw new Error("Bitte „Von“ und „Bis“ ausfüllen.");
      if (bis.value < von.value) throw new Error("Bitte prüfen: „Bis“ liegt vor „Von“.");
      if (von.value < firstDay() || bis.value > lastDay()) throw new Error(`Bitte nur Tage vom ${dayTxt(firstDay())} bis ${dayTxt(lastDay())} wählen.`);
      const days = workDays(von.value, bis.value);
      if (!days.length) throw new Error("Bitte anderen Zeitraum wählen: Darin liegt kein Arbeitstag.");
      if (days.length > 1 && !confirmRange(days, slot, status, note, fromText)) return;
      close(); store(days, slot, status, note);
    } catch (x) { fail(x); }
  };
  $(".opts", sheet).onclick = (ev) => {
    const k = ev.target.closest("[data-st]")?.dataset.st; if (k === undefined) return;
    // Alter Zusatztext gehört zum alten Status: nur mitnehmen, wenn er neu getippt wurde oder der Status bleibt.
    save(k || null, k && (typed || k === st) ? text.value.trim() || null : null);
  };
  const saveText = () => {
    const note = text.value.trim() || null, base = st === "T" ? "" : st;
    if (!note && !e?.note) return fail(new Error("Bitte einen Text eingeben."));
    save(base || (note ? "T" : null), note, true);
  };
  $("#save").onclick = saveText;
  text.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); saveText(); } };
  if (history) api.log({ day, slot, limit: 50 }).then((r) => { const h = $("#hist"); if (h) h.innerHTML = r.map((l) => logItem(l)).join("") || "<li>Keine Änderungen</li>"; })
    .catch(() => { const h = $("#hist"); if (h) h.innerHTML = "<li>Verlauf konnte nicht geladen werden</li>"; });
}
// Zeitraum: vor dem Überschreiben nachfragen. Bei »Text speichern« immer zeigen, was wohin kommt.
function confirmRange(days, slot, status, note, fromText) {
  const old = days.filter((d) => { const e = S.entries[ek(d, slot)]; return e?.status && (e.status !== status || (e.note || null) !== note); });
  if (!fromText && !old.length) return true;
  return confirm([
    `${nameOf(slot)}: »${label(status, note)}« für ${days.length} Arbeitstage setzen?`,
    fromText ? `Tage: ${days.map(dayTxt).join(", ")}` : `Von ${dayTxt(days[0])} bis ${dayTxt(days.at(-1))}`,
    old.length ? `Das wird überschrieben:\n${old.map((d) => { const e = S.entries[ek(d, slot)]; return `${dayTxt(d)}: ${label(e.status, e.note)}`; }).join("\n")}` : "",
  ].filter(Boolean).join("\n\n"));
}
// Erst anzeigen, dann senden: der Eintrag steht ohne Wartezeit im Plan. Klappt das Senden nicht, kommt der alte Stand zurück.
async function store(days, slot, status, note) {
  const at = new Date().toISOString(), alt = S.entries;
  S.entries = { ...alt };
  days.forEach((d) => { const k = ek(d, slot); if (status || alt[k]) S.entries[k] = { day: d, slot, status, note, updated_at: at, updated_by: S.me }; });
  render();
  try {
    await api.set(days, slot, status, note);
    toast(days.length > 1 ? `Gespeichert: ${days.length} Arbeitstage, ${dayTxt(days[0])} bis ${dayTxt(days.at(-1))}` : `Gespeichert: ${nameOf(slot)}, ${dayTxt(days[0])}`);
  } catch (x) {
    console.error(x); S.entries = alt; render();
    toast("Nicht gespeichert. Bitte Verbindung prüfen und nochmal antippen.");
  }
  await refresh();
}
async function logSheet(mine = !S.all || S.unseen > 0) {
  open(`<h2>${S.all ? "Änderungen" : "Änderungen an deinen Einträgen"}</h2>${S.all ? `<div class="seg"><button data-m="0" aria-pressed="${!mine}">Alle</button><button data-m="1" aria-pressed="${mine}">Meine Einträge</button></div>` : ""}
    <p class="err" role="alert"></p><ul class="log" id="all"></ul><button class="b" id="more" hidden>Ältere laden</button><button class="b p" data-close>Schließen</button>`);
  if (S.all) $(".seg", sheet).onclick = (e) => { const b = e.target.closest("[data-m]"); if (b) logSheet(b.dataset.m === "1"); };
  const list = $("#all"), more = $("#more"); let last = null;
  const page = async () => {
    const r = await api.log({ slot: mine ? S.me : null, before: last, limit: 30 });
    if (!list.isConnected) return r;
    list.insertAdjacentHTML("beforeend", r.map((l) => logItem(l, true)).join("") || (last ? "" : "<li>Noch keine Änderungen</li>"));
    last = r.at(-1)?.id; more.hidden = r.length < 30; return r;
  };
  more.onclick = () => busy(more, page);
  try {
    const r = await page();
    // Als gelesen gilt nur, was in "Meine Einträge" wirklich gezeigt wurde.
    if (mine && S.unseen && r[0]) { await api.seen(r[0].id); S.unseen = lastUnseen = 0; render(); }
  } catch (e) { console.error(e); fail(e); }
}
function wishSheet() {
  open(`<h2>Wünsche zur App</h2><p id="wwho">Was soll anders oder neu sein?</p>
    <label class="f">Dein Wunsch<textarea id="wt" maxlength="500" rows="4" placeholder="z. B. Bitte noch ein Auswahlfeld einbauen"></textarea></label>
    <p class="err" role="alert"></p><p class="ok" id="wok" role="status"></p><button class="b p" id="wsend">Absenden</button>
    <h3 id="whead">Deine Wünsche</h3><ul class="log" id="wlist"><li>Lädt …</li></ul><button class="b" data-close>Schließen</button>`);
  const list = $("#wlist"), text = $("#wt"), err = $(".err", sheet), done = $("#wok");
  const load = async () => {
    const { list: w, all } = await api.wishes();
    if (!list.isConnected) return;
    if (all) { $("#whead").textContent = "Alle Wünsche"; $("#wwho").textContent = "Du siehst die Wünsche von allen und kannst sie abhaken."; }
    else $("#wwho").textContent = "Was soll anders oder neu sein? Deinen Wunsch sehen nur du und die Personen, die sich um die App kümmern.";
    w.sort((a, b) => !!a.done_at - !!b.done_at); // Offenes zuerst
    list.innerHTML = w.map((x) => `<li class="w${x.done_at ? " done" : ""}"><div>${esc(x.text)}<small>${all ? `${esc(nameOf(x.slot))}, ` : ""}${stampLong(x.created_at)}${x.done_at ? ", erledigt" : ""}</small></div>${all ? `<button data-w="${x.id}" data-done="${x.done_at ? "" : 1}">${x.done_at ? "Wieder öffnen" : "Erledigt"}</button>` : ""}</li>`).join("") || "<li>Noch keine Wünsche</li>";
  };
  const show = () => load().catch((e) => { console.error(e); if (list.isConnected) list.innerHTML = "<li>Wünsche konnten nicht geladen werden</li>"; });
  $("#wsend").onclick = (e) => busy(e.currentTarget, async () => {
    err.textContent = done.textContent = "";
    const v = text.value.trim(); if (!v) throw new Error("Bitte einen Wunsch eingeben.");
    await api.wish(v); text.value = "";
    const thanks = "Danke, dein Wunsch ist angekommen.";
    if (done.isConnected && sheet.open) done.textContent = thanks; else toast(thanks);
    await show();
  });
  list.onclick = (e) => { const b = e.target.closest("[data-w]"); if (b) busy(b, async () => { err.textContent = ""; await api.wishDone(+b.dataset.w, !!b.dataset.done); await show(); }); };
  show();
}
async function meSheet() {
  const m = S.members[S.me], keys = Object.keys(AVATARE); let av = m.avatar;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), home = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const active = !!(await push.sub().catch(() => null)) && Notification.permission === "granted";
  open(`<h2>Mein Profil</h2>${DEMO ? `<p>Demo: Wechsle die Person, um zu sehen, wie Benachrichtigungen ankommen.</p><div class="ppl">${SLOTS.map((s) => `<button data-as="${s}" aria-pressed="${s === S.me}" aria-label="Als ${esc(nameOf(s))} ansehen">${avatar(s, "m")}</button>`).join("")}</div>` : ""}
    <label class="f">${DEMO ? "Name im Plan" : "Name im Plan (damit meldest du dich auch an)"}<input id="nm" maxlength="16" autocomplete="off" value="${esc(m.name)}"></label>
    ${keys.length ? `<div class="f">Figur<div class="ppl">${keys.map((k) => `<button data-av="${esc(k)}" aria-pressed="${k === av}" aria-label="${esc(k)}"><span class="av m a${S.me}"><img src="${esc(AVATARE[k])}" alt=""></span></button>`).join("")}</div></div>` : ""}
    <p class="err" role="alert"></p><button class="b p" id="saveMe">Speichern</button>
    ${DEMO ? "" : `<h3>Benachrichtigungen aufs Handy</h3>${push.can ? `<p>${active ? "Aktiv auf diesem Gerät." : "Du wirst informiert, wenn jemand anderes deinen Eintrag ändert."}</p><button class="b" id="push">${active ? "Ausschalten" : "Einschalten"}</button>`
      : `<p>${ios && !home ? "Auf dem iPhone zuerst in Safari auf „Teilen“ und „Zum Home-Bildschirm“ tippen, dann die App von dort öffnen." : "Auf diesem Gerät nicht verfügbar. Neue Änderungen siehst du an der Glocke."}</p>`}
    <h3>PIN ändern</h3>${pinField("p0", "Bisherige PIN", "current-password")}${pinField("p1", "Neue PIN (6 Ziffern)", "new-password")}${pinField("p2", "PIN wiederholen", "new-password")}<button class="b" id="savePin">PIN speichern</button>
    <button class="b" id="out">Abmelden</button>`}<button class="b" data-close>Schließen</button>`);
  sheet.querySelectorAll("[data-as]").forEach((b) => { b.onclick = async () => { api.as(+b.dataset.as); lastUnseen = null; close(); await refresh(); if (S.unseen) toast(`${S.unseen === 1 ? "Eine neue Änderung" : `${S.unseen} neue Änderungen`} an deinen Einträgen. Tippe auf die Glocke.`); }; });
  sheet.querySelectorAll("[data-av]").forEach((b) => { b.onclick = () => { av = b.dataset.av; sheet.querySelectorAll("[data-av]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }; });
  $("#saveMe").onclick = (e) => busy(e.currentTarget, async () => {
    const name = $("#nm").value.trim(); if (!name) throw new Error("Bitte einen Namen eingeben.");
    try { await api.profile({ name, avatar: av || null }); }
    catch (x) { if (x?.code === "23505") throw new Error("Den Namen gibt es schon. Bitte einen anderen wählen."); throw x; }
    close(); await refresh();
  });
  if (DEMO) return;
  if ($("#push")) $("#push").onclick = (e) => busy(e.currentTarget, async () => { await (active ? push.off() : push.on()); close(); toast(active ? "Benachrichtigungen sind aus." : "Benachrichtigungen sind an."); });
  $("#savePin").onclick = (e) => busy(e.currentTarget, async () => {
    const pin = $("#p0").value, neu = $("#p1").value;
    if (!/^\d{6}$/.test(neu)) throw new Error("Bitte eine PIN aus 6 Ziffern wählen.");
    if (neu !== $("#p2").value) throw new Error("Bitte zweimal die gleiche neue PIN eingeben.");
    try { await api.pin({ art: "aendern", pin, neu }); } catch (x) { $(".err", sheet).textContent = x.message; $(".err", sheet).scrollIntoView({ block: "center" }); return; }
    close(); toast("PIN geändert. Andere Geräte müssen sich neu anmelden.");
  });
  $("#out").onclick = (e) => busy(e.currentTarget, logout);
}
async function logout() { await push.off().catch(() => {}); await api.sb.auth.signOut({ scope: "local" }); location.reload(); }

// ---------- Push-Frage beim Start ----------
const ASK = "schichtplan-push-spaeter";
async function askPush() {
  if (DEMO || sheet.open || !CFG.VAPID_PUBLIC) return;
  try { if (Date.now() < +localStorage.getItem(ASK)) return; } catch { /* gesperrt */ }
  const remember = () => { try { localStorage.setItem(ASK, Date.now() + 7 * 864e5); } catch { /* gesperrt */ } };
  // Jedes Schließen zählt: Knopf, daneben tippen oder Esc.
  const ask = (html) => { open(html); sheet.addEventListener("close", remember, { once: true }); };
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), home = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (!push.can) {
    if (!ios || home) return;
    ask(`<h2>Benachrichtigungen aufs iPhone</h2><p>Damit du erfährst, wenn jemand deinen Eintrag ändert: unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Danach die App immer von dort öffnen.</p><button class="b p" id="ja">Verstanden</button>`);
    $("#ja").onclick = close; return;
  }
  if (Notification.permission === "denied" || (await push.sub().catch(() => null)) || sheet.open) return;
  ask(`<div class="ask"><span aria-hidden="true">${ic("bell", 34)}</span><h2>Benachrichtigungen einschalten?</h2><p>Dein Handy meldet sich, wenn jemand <b>deinen</b> Eintrag ändert. Bei Änderungen der anderen bleibt es still.</p></div>
    <p class="err" role="alert"></p><button class="b p big" id="ja">Ja, einschalten</button><button class="tiny" id="nein">Später</button>`);
  $("#nein").onclick = close;
  $("#ja").onclick = (e) => busy(e.currentTarget, async () => { await push.on(); close(); toast("Benachrichtigungen sind an."); });
}

// ---------- Start ----------
const pinField = (id, text, ac) => `<label class="f">${text}<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="${ac}" title="6 Ziffern" required></label>`;
// Ein Handy, auf dem noch niemand angemeldet war, fragt zuerst groß nach dem Startcode. Danach nur noch Name und PIN.
const KNOWN = "wochenplan-schon-angemeldet";
const known = () => { try { return !!localStorage.getItem(KNOWN); } catch { return false; } };
const setKnown = () => { try { localStorage.setItem(KNOWN, "1"); } catch { /* gesperrt */ } };
// step: "code" = Name und Startcode, "neu" = eigene PIN ausdenken, "pin" = normale Anmeldung
function loginView(step = known() ? "pin" : "code", v = { name: "", code: "" }, msg = "") {
  const nameField = `<label class="f">Dein Name<input id="ln" maxlength="16" autocomplete="username" autocapitalize="words" spellcheck="false" required value="${esc(v.name)}"></label>`;
  const view = {
    code: ["Willkommen", "Du hast einen Startcode bekommen. Den brauchst du nur dieses eine Mal.", `${nameField}<label class="f code">Startcode<input id="lc" maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD-2345" required value="${esc(v.code)}"></label>`, "Weiter", "Ich habe schon eine PIN", "pin"],
    neu: ["Deine eigene PIN", "Denk dir 6 Ziffern aus. Ab jetzt meldest du dich mit deinem Namen und dieser PIN an.", `<input type="text" autocomplete="username" value="${esc(v.name)}" readonly hidden>${pinField("lp", "Neue PIN (6 Ziffern)", "new-password")}${pinField("lq", "PIN wiederholen", "new-password")}`, "PIN speichern und anmelden", "Zurück", "code"],
    pin: ["Wochenplan", "", `${nameField}${pinField("lp", "PIN (6 Ziffern)", "current-password")}`, "Anmelden", "Neuen Startcode bekommen? Hier eingeben", "code"],
  }[step];
  const [title, text, fields, go, other, target] = view;
  app.innerHTML = `<form class="login"><h1>${title}</h1>${text ? `<p>${text}</p>` : ""}${fields}
    <p class="err" role="alert">${esc(msg)}</p><button class="b p big">${go}</button><button class="tiny" type="button" id="sw">${other}</button></form>`;
  const read = () => ({ name: $("#ln") ? $("#ln").value.trim() : v.name, code: $("#lc") ? $("#lc").value.trim() : v.code });
  $("#sw").onclick = () => loginView(target, read());
  $("form").onsubmit = async (e) => {
    e.preventDefault(); const b = $("form .p"), err = $(".err", app), now = read(), pin = $("#lp")?.value;
    if (step === "code") {
      if (now.code.replace(/[^A-Za-z0-9]/g, "").length !== 8) { err.textContent = "Der Startcode hat 8 Zeichen, zum Beispiel ABCD-2345."; return; }
      loginView("neu", now); $("#lp").focus(); return;
    }
    if (step === "neu" && pin !== $("#lq").value) { err.textContent = "Die beiden PINs sind nicht gleich."; return; }
    b.disabled = true; err.textContent = "";
    try { await api.pin(step === "neu" ? { art: "start", name: now.name, code: now.code, neu: pin } : { art: "pin", name: now.name, pin }); }
    catch (x) {
      console.error(x);
      // Der Server prüft den Code erst jetzt. Stimmt er nicht, zurück zur Eingabe.
      if (step === "neu" && x.message.includes("Startcode")) return loginView("code", now, x.message);
      err.textContent = x.message; b.disabled = false; return;
    }
    start();
  };
}
function msgView(t, btn, fn) { app.innerHTML = `<div class="login"><h1>Wochenplan</h1><p>${t}</p><button class="b p">${btn}</button></div>`; $("button", app).onclick = fn; }
const noAccess = () => msgView("Dein Login ist noch keiner Person im Plan zugeordnet.", "Abmelden", logout);
const retryView = () => msgView("Keine Verbindung zum Plan.", "Nochmal versuchen", () => start());
async function start() {
  if (!DEMO) {
    const { data } = await api.sb.auth.getSession();
    if (!data.session) return loginView();
    setKnown();
    if (push.can) { navigator.serviceWorker.register("sw.js").then(() => push.sub()).then((s) => s && push.save(s)).catch(console.warn); }
  }
  await refresh();
  if (S.me) { api.listen(() => refresh()); askPush(); }
}
if (!DEMO) api.sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT" && S.me) location.reload(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.me) refresh(); });
window.addEventListener("online", () => S.me && refresh());
// Sicherheitsnetz, falls der Sofort-Abgleich ausfällt. Deckt auch den Tageswechsel ab.
setInterval(() => { if (!document.hidden && S.me) refresh(); }, 60000);
start();
})();
