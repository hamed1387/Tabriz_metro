(() => {
"use strict";
const $ = s => document.querySelector(s);
const fa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const p2 = n => String(n).padStart(2, "0");
const hm = s => fa(p2(Math.floor(s / 3600) % 24) + ":" + p2(Math.floor(s % 3600 / 60)));
const cd = s => { s = Math.max(0, s); return fa(s >= 3600
  ? `${Math.floor(s / 3600)}:${p2(Math.floor(s % 3600 / 60))}:${p2(s % 60)}`
  : `${p2(Math.floor(s / 60))}:${p2(s % 60)}`); };
const RM = matchMedia("(prefers-reduced-motion: reduce)");
const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} }; // فقط روی لحظه‌ی commit
const nowSec = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); };

/* ---------- فنر (پارامترهای اپل: damping ratio + response) ----------
   همیشه از مقدار فعلی روی صفحه شروع می‌کند و سرعت را حفظ می‌کند => قابل قطع‌شدن */
function makeSpring(x0, apply) {
  let x = x0, v = 0, raf = 0, target = x0, k = 0, c = 0, last = 0, done = null;
  function step(ts) {
    const dt = Math.min(.05, Math.max(0, (ts - last) / 1000)); last = ts;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { v += (-k * (x - target) - c * v) * h; x += v * h; }
    if (Math.abs(x - target) < .15 && Math.abs(v) < 4) {
      x = target; v = 0; raf = 0; apply(x); if (done) done(); return;
    }
    apply(x); raf = requestAnimationFrame(step);
  }
  return {
    get x() { return x; },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    set(val) { cancelAnimationFrame(raf); raf = 0; x = val; v = 0; apply(x); },
    to(t, { velocity = v, damping = 1, response = .35, onDone } = {}) {
      cancelAnimationFrame(raf); target = t; v = velocity; done = onDone;
      k = (2 * Math.PI / response) ** 2; c = 2 * damping * Math.sqrt(k);
      last = performance.now(); raf = requestAnimationFrame(step);
    }
  };
}
const project = (v, d = .998) => (v / 1000) * d / (1 - d);                       // پیش‌بینی نقطه‌ی توقف (فرمول اپل)
const rubberband = (o, dim, c = .55) => (o * dim * c) / (dim + c * Math.abs(o)); // مقاومت تدریجی در لبه

/* ---------- وضعیت ---------- */
let names = [], data = null, err = false, loadId = 0, lastReload = 0;
let state = { from: 0, to: 17 };
try {
  const s = JSON.parse(localStorage.getItem("tm") || "null");
  if (s && s.from !== s.to && s.from >= 0 && s.to >= 0 && s.from < 18 && s.to < 18) state = s;
} catch (e) {}
const persist = () => { try { localStorage.setItem("tm", JSON.stringify(state)); } catch (e) {} };
const updateRoute = () => { $("#fromName").textContent = names[state.from]; $("#toName").textContent = names[state.to]; };

/* ---------- محاسبه و نمایش ---------- */
function load() {
  lastReload = Date.now();
  data = Schedule.nextTrains(state.from, state.to, nowSec());
  err = false; render();
}
function render() {
  const box = $("#trains");
  if (err || !names.length) {
    $("#dir").textContent = "";
    box.innerHTML = '<div class="card msg"><p>ارتباط با سرور برقرار نیست.</p><button class="pill press" id="retry" type="button">تلاش دوباره</button></div>';
    $("#retry").onclick = () => (names.length ? load() : init());
    return;
  }
  if (!data) return;
  $("#dir").textContent = "جهت: به سمت " + (data.to_nur ? names[17] : names[0]);
  const T = data.trains;
  if (!T.length) {
    box.innerHTML = `<div class="card msg"><p>امروز قطار دیگری نیست.</p><p class="sub">اولین قطار فردا از ${names[state.from]} حدود ساعت ${hm(data.first_tomorrow)} حرکت می‌کند.</p></div>`;
    return;
  }
  const [a, ...rest] = T;
  box.innerHTML =
    `<article class="card hero"><p class="eyebrow">قطار بعدی</p><div class="cd" data-dep="${a.dep}"></div>
     <dl class="meta"><div><dt>حرکت از ${names[state.from]}</dt><dd>${hm(a.dep)}</dd></div>
     <div><dt>رسیدن به ${names[state.to]}</dt><dd>حدود ${hm(a.arr)}</dd></div></dl></article>` +
    (rest.length ? `<article class="card list"><p class="eyebrow">قطارهای بعدی</p>${rest.map(t =>
      `<div class="row"><div><b>${hm(t.dep)}</b> <span class="sub">← حدود ${hm(t.arr)}</span></div><span class="cd s" data-dep="${t.dep}"></span></div>`
    ).join("")}</article>` : "");
  tick();
}
function tick() {
  const now = nowSec(), d = new Date();
  $("#clock").textContent = fa(p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()));
  document.querySelectorAll(".cd").forEach(el => { el.textContent = cd(el.dataset.dep - now); });
  const f = data && data.trains[0];
  if (f && f.dep < now && Date.now() - lastReload > 2000) load();   // قطار رفت؛ لیست را تازه کن
}

/* ---------- شیت انتخاب ایستگاه ---------- */
const sheet = $("#sheet"), scrim = $("#scrim"), grab = $("#grab"), app = $("#app");
let H = 0, which = "from";
const closedY = () => H + 60;
const measure = () => { H = sheet.offsetHeight - 120; };
function paint(y) {
  const p = H ? Math.min(1, Math.max(0, 1 - y / H)) : 0;
  if (RM.matches) { sheet.style.transform = "none"; sheet.style.opacity = p > .5 ? 1 : 0; app.style.transform = ""; }
  else { sheet.style.opacity = ""; sheet.style.transform = `translateY(${y}px)`; app.style.transform = `scale(${1 - .03 * p})`; } // پس‌زمینه عقب می‌رود
  scrim.style.opacity = p;
}
const sp = makeSpring(0, paint);
function buildList() {
  $("#list").innerHTML = names.map((n, i) =>
    `<li><button type="button" data-i="${i}" class="${i === state[which] ? "on" : ""}"><span class="dot"></span>${n}${i === state[which] ? '<span class="chk">✓</span>' : ""}</button></li>`).join("");
}
function openSheet(w) {
  which = w; measure(); buildList();
  $("#sheetTitle").textContent = w === "from" ? "انتخاب مبدأ" : "انتخاب مقصد";
  sheet.inert = false; sheet.removeAttribute("aria-hidden"); scrim.classList.add("on");
  if (RM.matches) sp.set(0); else sp.to(0, { damping: 1, response: .32 });   // بدون momentum => بدون bounce
}
function closeSheet(velocity = 0, damping = 1) {
  const fin = () => { sheet.inert = true; sheet.setAttribute("aria-hidden", "true"); scrim.classList.remove("on"); };
  if (RM.matches) { sp.set(closedY()); fin(); return; }
  sp.to(closedY(), { velocity, damping, response: .3, onDone: fin });
}
function choose(i) {
  buzz();
  const other = which === "from" ? "to" : "from";
  if (state[other] === i) state[other] = state[which];   // مبدأ و مقصد هیچ‌وقت یکی نمی‌شوند
  state[which] = i; persist(); updateRoute(); closeSheet(); load();
}
$("#list").addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (b) choose(+b.dataset.i); });
document.querySelectorAll(".stop").forEach(b => b.addEventListener("click", () => openSheet(b.dataset.which)));
scrim.addEventListener("click", () => closeSheet());
addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.inert) closeSheet(); });

// درگ ۱:۱ با Pointer Events + سرعتِ رهاکردن => فنر + پیش‌بینی مقصد
let drag = null;
grab.addEventListener("pointerdown", e => {
  if (sheet.inert) return;
  grab.setPointerCapture(e.pointerId); sp.stop();                       // وسط انیمیشن هم می‌شود گرفتش
  drag = { y0: sp.x, p0: e.clientY, hist: [[e.timeStamp, sp.x]] };
});
grab.addEventListener("pointermove", e => {
  if (!drag) return;
  const raw = drag.y0 + (e.clientY - drag.p0);                          // offset نقطه‌ی گرفتن حفظ می‌شود
  const y = raw < 0 ? -rubberband(-raw, H) : raw;
  sp.set(y);
  drag.hist.push([e.timeStamp, y]);
  while (drag.hist.length > 2 && e.timeStamp - drag.hist[0][0] > 100) drag.hist.shift();
});
const release = e => {
  if (!drag) return;
  const h = drag.hist, a = h[0], b = h[h.length - 1], dt = (b[0] - a[0]) / 1000;
  let v = dt > .01 ? (b[1] - a[1]) / dt : 0;
  if (e.timeStamp - b[0] > 80) v = 0;                                   // انگشت مکث کرده بود
  drag = null;
  const closing = sp.x + project(v) > H / 2;
  const damping = Math.abs(v) > 400 ? .8 : 1;                           // bounce فقط وقتی حرکت momentum داشت
  if (closing) closeSheet(v, damping); else sp.to(0, { velocity: v, damping, response: .3 });
};
grab.addEventListener("pointerup", release);
grab.addEventListener("pointercancel", release);

/* ---------- جابه‌جایی مبدأ/مقصد (چرخش: damping 0.8, response 0.4) ---------- */
let rot = 0;
const rotSp = makeSpring(0, v => { $("#swapIcon").style.transform = RM.matches ? "" : `rotate(${v}deg)`; });
$("#swap").addEventListener("click", () => {
  [state.from, state.to] = [state.to, state.from];
  rot += 180; if (!RM.matches) rotSp.to(rot, { damping: .8, response: .4 });
  buzz(); persist(); updateRoute(); load();
});

/* ---------- شروع ---------- */
function init() {
  names = Schedule.stations; updateRoute(); measure(); sp.set(closedY()); load();
}
addEventListener("resize", () => { if (sheet.inert) { measure(); sp.set(closedY()); } else measure(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && names.length) load(); });
setInterval(tick, 1000);
setInterval(() => { if (names.length) load(); }, 60000);
init();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
