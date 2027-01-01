// Lockout Pick'em (docket D13; Show, Dec 22, 2026). Loaded only when #pickem or its card is opened, so Home stays fast. Rules, dates,
// players and points come from pickem.json; the picks, the locks and all the scoring come from the hub server ("pickem" actions).
// This file only draws. It uses the hub page's own helpers: api, esc, ME, TOK, MYCM, PH, DESK, dkFace, crestOnly, toast, go, store.
window.PK = (() => {
const CSS = `
.pk{--pk-od:#1f5fbf;--pk-odi:#fff}:root[data-theme=dark] .pk{--pk-od:#6ea8ff;--pk-odi:#06142b}
.pk *,.pk-d *{min-width:0}.pk p,.pk-d p{margin:0}.pk h2,.pk-d h2{font:800 26px/1.05 var(--font-display);margin:0}.pk h3{font:700 20px/1.1 var(--font-display);margin:0}
.pk section{margin-top:24px}.pk button,.pk-d button{font:inherit;color:inherit;cursor:pointer}
.pk :focus-visible,.pk-d :focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.pk-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 4px}.pk-tabs button{min-height:44px;padding:6px 16px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-weight:700}.pk .pk-tabs button[aria-selected=true]{background:var(--gold);border-color:var(--gold);color:var(--gold-ink)}
.pk-hd{display:flex;justify-content:space-between;align-items:end;gap:6px 20px;flex-wrap:wrap;margin-bottom:12px}.pk-n{font-size:14px;color:var(--muted)}.pk-hd .pk-n{font-weight:600}
.pk-pan{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px}
.pk-av{width:28px;height:28px;border-radius:50%;object-fit:cover;flex:none;display:block;background:var(--navy);color:#fff;font:700 13px/28px var(--font-display);text-align:center}
.pk-cr{flex:none;display:block;width:44px}.pk-cr svg{width:100%;height:auto;display:block}
.pk .pk-go,.pk-d .pk-go,.pk-gc .pk-go{min-height:46px;border-radius:9px;padding:0 18px;font:700 15px var(--font-body);border:0;background:var(--gold);color:var(--gold-ink);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.pk-gh{min-height:46px;border-radius:9px;padding:0 14px;font-weight:600;border:1px solid var(--line);background:var(--surface)}.pk .pk-gh[aria-pressed=true],.pk-d .pk-gh[aria-pressed=true]{background:var(--gold);color:var(--gold-ink);border-color:var(--gold)}
.pk button[disabled]{opacity:.45;cursor:default}
.pk-tm{border-radius:7px;color:#fff;font:800 17px/30px var(--font-display);text-align:center;width:46px;display:inline-block;flex:none;box-shadow:inset 0 0 0 1px #ffffff40}
.pk-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.pk .pk-c{position:relative;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;justify-content:space-between}.pk .pk-c:hover{border-color:var(--gold)}
.pk-c>span{display:flex;gap:10px;align-items:center}.pk-c strong{font:700 20px/1.05 var(--font-display);display:block}.pk-c small{font-size:13px;color:var(--muted);display:block;margin-top:2px}
.pk-c .big{font:800 26px/46px var(--font-display);width:68px;border-radius:9px}.pk-c .no{background:var(--surface-2);border:2px dashed var(--line);font:700 17px/42px var(--font-display);width:100%;justify-content:center;border-radius:9px}
.pk-c .bk{font-size:13px;color:var(--muted);line-height:1.25;display:block}.pk-c .bk b{color:var(--ink);font-size:15px}.pk-x2{position:absolute;top:-8px;right:-6px;background:var(--gold);color:var(--gold-ink);font:800 16px/26px var(--font-display);padding:0 8px;border-radius:7px}
.pk-mode{display:flex;gap:8px;flex-wrap:wrap}.pk .pk-mode>button{min-height:52px;border-radius:10px;border:2px solid var(--line);background:var(--surface);padding:6px 14px;text-align:left;line-height:1.2;font-size:14px}.pk-mode b{display:block;font:800 21px/1.1 var(--font-display)}.pk .pk-mode>button[aria-pressed=true]{border-color:var(--c)}.pk-mode i{display:inline-block;width:11px;height:11px;border-radius:3px;background:var(--c);margin-right:6px}
.pk-nav{display:flex;gap:8px;margin-left:auto}.pk-nav button{width:46px;padding:0;font-size:22px}
.pk-cal{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;margin-top:12px;padding-bottom:6px;scrollbar-width:thin}
.pk-mo{flex:0 0 calc((100% - 24px)/3);scroll-snap-align:start;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px}
.pk-gr{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin-top:8px}.pk-gr span{text-align:center;font-size:13px;color:var(--muted)}.pk-gr button{height:40px;border:0;border-radius:7px;background:none;padding:0;font-size:15px;font-variant-numeric:tabular-nums}.pk-gr button:not([disabled]):hover{background:var(--surface-2)}.pk-gr .ev{background:var(--sel);font-weight:700}
.pk .pk-gr .e,.pk .pk-gr .o{opacity:1;font-weight:800}.pk .pk-gr .e{background:var(--gold);color:var(--gold-ink)}.pk .pk-gr .o{background:var(--pk-od);color:var(--pk-odi)}.pk .pk-gr .e.o{background:linear-gradient(135deg,var(--gold) 50%,#6ea8ff 50%);color:#0b1f3a}
.pk-mo ul{list-style:none;margin:8px 0 0;padding:0;font-size:14px;color:var(--muted)}.pk-mo li b{color:var(--ink)}
.pk-gl{display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap}.pk-gl h2{flex:1 1 100%}.pk-gl output{font:800 44px/1 var(--font-display);min-width:72px;text-align:center}.pk-gl .sq{width:46px;padding:0;font-size:24px}.pk-gl p{flex:1 1 260px}
.pk-odds{display:grid;gap:10px}.pk-sp{display:flex;height:52px;border-radius:9px;overflow:hidden;font:800 24px/1 var(--font-display);gap:2px}.pk-sp span{display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden}.pk-sp .f{background:#2a7a3b;color:#fff}.pk-sp .s{background:var(--gold);color:var(--gold-ink)}.pk-sp .z{background:#a52a1d;color:#fff}.pk-key{display:flex;justify-content:space-between;gap:10px;font-size:14px;font-weight:600}
.pk-bar{position:sticky;bottom:0;background:var(--navy);color:#fff;border-top:3px solid var(--gold);border-radius:12px 12px 0 0;z-index:3;display:flex;align-items:center;gap:10px;padding:10px 14px;margin-top:24px}.pk-bar span{flex:1;font-weight:600;line-height:1.2}.pk .pk-bar .pk-gh{background:none;color:#fff;border-color:#48607f}
.pk-d{border:0;padding:0;color:var(--ink);background:var(--surface);border-radius:16px;width:min(620px,100%);max-width:100%;max-height:94dvh;overflow:auto;box-shadow:0 20px 60px #0009;font-family:var(--font-body)}.pk-d::backdrop{background:#050d19cc}
.pk-sh{background:var(--navy);color:#fff;padding:14px 16px;display:flex;gap:14px;align-items:center;position:sticky;top:0;z-index:2}.pk-sh p{font-size:14px;color:#b9c4d3}.pk-d .xx{margin-left:auto;width:44px;height:44px;border:1px solid #48607f;border-radius:9px;background:none;color:#fff;font-size:22px;flex:none}
.pk-sb{padding:12px 16px 0}.pk-fit{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.pk-fit button{min-height:44px;border:1px solid var(--line);background:var(--surface-2);border-radius:9px;padding:4px 10px 4px 5px;display:flex;align-items:center;gap:8px;font-size:14px;text-align:left}
.pk-dv{display:grid;grid-template-columns:84px repeat(5,minmax(0,1fr));gap:6px;margin-top:6px;align-items:center;font-weight:600;font-size:14px}.pk-d .pk-dv button{position:relative;height:48px;border:0;border-radius:8px;color:#fff;font:800 20px/1 var(--font-display);padding:0;box-shadow:inset 0 0 0 1px #ffffff40}.pk-d .pk-dv button.on{outline:4px solid var(--gold);outline-offset:-1px;padding-bottom:14px}.pk-dv em{position:absolute;left:0;right:0;bottom:0;background:var(--gold);color:var(--gold-ink);font:700 13px/16px var(--font-body);border-radius:0 0 6px 6px}
.pk-ft{display:flex;gap:8px;padding:14px 16px;position:sticky;bottom:0;background:var(--surface);border-top:1px solid var(--line);margin-top:12px}.pk-ft .pk-go{margin-left:auto}
.pk-vt{display:grid;grid-template-columns:46px minmax(0,1fr);gap:8px;align-items:center;margin-top:8px}.pk-fs{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.pk-fs em{font-style:normal;font-size:13px;font-weight:700;color:var(--good)}
.pk-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.pk-sw{position:relative;margin-top:10px;border-bottom:3px solid var(--ink)}.pk-sw button{position:absolute;border:0;padding:0;background:none;border-radius:50%;box-shadow:0 0 0 2px var(--surface)}.pk-sw u{position:absolute;top:0;bottom:0;border-left:2px dashed var(--pk-od);text-decoration:none;font-size:13px;font-weight:600;color:var(--pk-od);padding-left:5px;line-height:1.2;white-space:nowrap}.pk-ax{position:relative;height:22px;font-size:13px;color:var(--muted)}.pk-ax span{position:absolute;transform:translateX(-50%)}
.pk-in{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.pk-in li{display:flex;gap:10px;align-items:center;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 10px}.pk-in small{display:block;color:var(--muted);font-size:13px}.pk-in .ok small{color:var(--good);font-weight:700}
.pk-two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px;align-items:start}.pk-stick{position:sticky;top:12px}
.pk-w{list-style:none;margin:0;padding:0}.pk-w li{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:10px}.pk-w .top{display:flex;gap:12px;align-items:center}.pk-w time{font-size:14px;color:var(--muted)}.pk-w h3{font-size:22px}.pk-f{display:flex;gap:8px;align-items:center;margin-top:8px;font-size:14px;flex-wrap:wrap}
.pk-you{display:inline-block;margin-top:10px;font-weight:700;font-size:14px;padding:4px 10px;border-radius:7px;background:var(--surface-2)}.pk-you.y{background:var(--good-bg);color:var(--good)}
.pk-st{list-style:none;margin:10px 0 0;padding:0}.pk-st button{width:100%;border:0;border-bottom:1px solid var(--line);background:none;display:grid;grid-template-columns:24px 28px minmax(0,1fr) 26px 44px;gap:9px;align-items:center;padding:6px 8px;text-align:left;min-height:44px}.pk .pk-st .me{background:var(--sel);font-weight:700}.pk-st b{font:800 22px/1 var(--font-display);text-align:right}.pk-st em{font:800 19px/1 var(--font-display)}
.pk-ch{background:var(--navy);color:#fff;border-radius:14px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 18px;align-items:center;padding:20px;border:3px solid var(--gold);margin:16px 0 20px}.pk-ch .pk-av{width:112px;height:112px;border:4px solid var(--gold);font-size:50px;line-height:104px}.pk-ch h2{font-size:clamp(34px,5vw,54px);line-height:.95}.pk-ch .n{font:800 clamp(48px,8vw,84px)/.9 var(--font-display);color:var(--gold);text-align:right}.pk-ch .n small{display:block;font:600 14px/1.2 var(--font-body);color:#b9c4d3}.pk-ch p{color:#d4dce7}.pk-ch .tk{grid-column:1/-1;display:flex;flex-direction:row;gap:12px;align-items:center;border-top:1px solid #36506f;padding-top:12px;margin-top:8px}
.pk-sc{padding:8px 16px 16px}.pk-sc div{display:grid;grid-template-columns:minmax(0,1fr) auto auto 44px;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:7px 0;font-size:15px}.pk-sc b{font:800 20px/1 var(--font-display);text-align:right}.pk-sc .z{color:var(--muted)}.pk-sc .hit{color:var(--good)}
.pk-ru{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 28px;margin:0}.pk-ru dt{font:700 20px/1.1 var(--font-display)}.pk-ru dd{margin:3px 0 0;color:var(--muted);font-size:15px}
.pk-form{display:grid;gap:14px}.pk-form label{display:grid;gap:4px;font-weight:600;font-size:14px}.pk-form input,.pk-form select{font:inherit;font-size:16px;min-height:44px;padding:6px 10px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);max-width:100%}.pk-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pk-sg{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr);gap:8px 12px;align-items:center;border-top:1px solid var(--line);padding-top:10px}.pk-sg small{display:block;color:var(--muted)}
.pk-err{color:var(--bad);font-weight:600}
.pk-gc{background:var(--navy);color:#fff;border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:10px;font-family:var(--font-body)}.pk-gc h2{font:800 30px/1 var(--font-display);margin:0}.pk-gc p{color:#d4dce7;font-size:15px;margin:0}.pk-gc .pk-go{align-self:start;margin-top:4px}.pk-gc .pk-av{border:2px solid var(--navy);width:32px;height:32px}
@media(max-width:960px){.pk-g4,.pk-in{grid-template-columns:repeat(2,minmax(0,1fr))}.pk-two,.pk-g3{grid-template-columns:minmax(0,1fr)}.pk-stick{position:static}.pk-two.fin .pk-stick{order:-1}.pk-mo{flex-basis:calc((100% - 12px)/2)}}
@media(max-width:700px){.pk-bar{bottom:calc(60px + var(--sab))}}
@media(max-width:600px){.pk-mo{flex-basis:min(310px,88%)}.pk-ru,.pk-row{grid-template-columns:minmax(0,1fr)}.pk-tabs button{padding:6px 12px}.pk-g4{gap:10px}.pk .pk-c{padding:10px}.pk-c>span:first-of-type{align-items:flex-start;gap:8px}.pk-c .pk-cr{width:36px}.pk-c strong{font-size:18px}.pk-c .big{width:56px;font-size:22px;line-height:40px}
.pk-bar .pk-go,.pk-bar .pk-gh{padding:0 11px!important;white-space:nowrap}.pk-bar span{font-size:14px}.pk-d{margin:auto 0 0;border-radius:16px 16px 0 0;width:100%}.pk-dv{grid-template-columns:44px repeat(5,minmax(0,1fr));gap:5px;font-size:13px;line-height:1.1}.pk-ft .pk-gh{padding:0 10px}
.pk-ch{grid-template-columns:auto minmax(0,1fr);padding:16px}.pk-ch .pk-av{width:84px;height:84px;line-height:76px}.pk-ch .n{grid-column:1/-1;text-align:left;display:flex;align-items:end;gap:10px}.pk-sp{font-size:20px}.pk-sg{grid-template-columns:repeat(2,minmax(0,1fr))}.pk-sg>span{grid-column:1/-1}}`;
const NONE = "none", KEYS = ["end", "od", "gl"], LAB = {end: "Lockout ends", od: "First real game", gl: "Games lost"}, DV = {AE: "AL East", AC: "AL Central", AW: "AL West", NE: "NL East", NC: "NL Central", NW: "NL West"};
let C = null, S = null, D = null, tab = null, mode = "end", cur = -1, busy = false, fail = "", calX = null, F = null, loadP = null;
const q = s => document.querySelector(s), day = s => new Date(s + "T12:00:00"), n0 = s => Math.round(Date.parse(s + "T12:00:00Z") / 864e5);
const today = () => new Date().toLocaleDateString("en-CA", {timeZone: "America/Chicago"});
const f = (s, e) => !s ? e || "Tap a day" : s === NONE ? "No season" : day(s).toLocaleDateString("en-US", {month: "short", day: "numeric"});
const when = (iso, o) => new Date(iso).toLocaleDateString("en-US", {weekday: "long", month: "short", day: "numeric", timeZone: "America/Chicago", ...o});
const ord = n => n + (["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th");
const av = n => PH[n] ? `<img class="pk-av" src="${PH[n]}" alt="${esc(n)}" title="${esc(n)}">` : `<span class="pk-av" title="${esc(n)}">${esc(n[0])}</span>`;
const chip = (t, c) => `<span class="pk-tm${c ? " " + c : ""}" style="background:${C.teams[t][1]}" title="${esc(C.teams[t][0])}">${t}</span>`;
const crest = p => `<span class="pk-cr">${crestOnly(p.name, p.last)}</span>`;
const owner = p => ((cache.players || []).find(r => r.name === p.name) || {}).mgr || "";
const own = p => owner(p) ? owner(p) + "'s player" : "Unowned in S&amp;F";
const blank = () => ({end: null, od: null, gl: null}), full = d => !!d && KEYS.every(k => d[k] !== null && d[k] !== undefined);
const key = () => "hub.pk." + (ME || "guest"), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clean = s => ({p: Object.fromEntries(C.players.map(p => [p.id, (s && s.p || {})[p.id]]).filter(x => x[1] && x[1][0])), d: s && s.d || null});
const saved = () => ({sign: clean(S.mine && S.mine.sign), dates: {...blank(), ...(S.mine && S.mine.dates)}, two: {...blank(), ...(S.mine && S.mine.two)}});
const which = () => S.open.two ? "two" : "dates", dt = () => D[which()];   // the date calls being edited: the first ones, or the second call once it's open
const dirty = () => { const b = saved(), L = []; if (S.open.sign && !same(clean(D.sign), b.sign)) L.push("sign"); if (S.open.dates && !same(D.dates, b.dates)) L.push("dates"); if (S.open.two && !same(D.two, b.two)) L.push("two"); return L; };
const keep = () => { if (dirty().length) store(key(), JSON.stringify(D)); else try { localStorage.removeItem(key()); } catch (e) {} };
function take(j){   // a fresh answer from the hub: keep any picks he hasn't sent yet
  const pend = S && D && D.k === key() && dirty().length ? D : null; S = j; const b = saved(); let x = pend;
  if (!x) try { x = JSON.parse(store(key()) || "null"); } catch (e) {}
  D = {k: key(), sign: S.open.sign && x && x.sign ? {p: {...x.sign.p}, d: x.sign.d || null} : b.sign, dates: S.open.dates && x && x.dates ? {...blank(), ...x.dates} : b.dates, two: S.open.two && x && x.two ? {...blank(), ...x.two} : b.two};
  for (const k of ["dates", "two"]) if (D[k].end && D[k].end !== NONE && D[k].end < today() && !same(D[k], b[k])) D[k].end = null;   // an unsent date that has passed
}
function load(force){
  if (loadP && !force) return loadP;
  if (!q("#pkCss")) { const s = document.createElement("style"); s.id = "pkCss"; s.textContent = CSS; document.head.appendChild(s); }
  if (!CREST) loadCrest();
  return (loadP = Promise.all([C || fetch("pickem.json?t=" + Date.now(), {cache: "no-cache"}).then(r => { if (!r.ok) throw new Error("Lockout Pick'em didn't load. Refresh to try again."); return r.json(); }), api("pickem")])
    .then(([c, s]) => { C = c; take(s); return S; }).catch(e => { loadP = null; throw e; })); }

// ---------- my picks ----------
function vDates(){
  const k = which(), d = dt(), t = today(), lo = mode === "od" ? C.opener : t, two = k === "two", first = S.mine && S.mine.dates;
  if (!S.open.dates && !S.open.two) { const m = S.mine && S.mine.dates, w = S.mine && S.mine.two, row = x => KEYS.map(z => `<div class="pk-pan"><h3>${LAB[z]}</h3><p style="font:800 28px/1.1 var(--font-display)">${z === "gl" ? x[z] ?? "No call" : f(x[z], "No call")}</p></div>`).join("");
    return `<section><div class="pk-hd"><h2>How does it end?</h2><span class="pk-n">Date calls are locked.</span></div>${m ? `<div class="pk-g3">${row(m)}</div>` : `<p class="pk-n">${TOK ? "You didn't make any date calls." : "Claim your team to see yours."}</p>`}${w ? `<h3 style="margin:16px 0 8px">Your second call, for half points</h3><div class="pk-g3">${row(w)}</div>` : ""}${S.late || S.over ? "" : `<p class="pk-n" style="margin-top:8px">If they're still locked out ${when(C.two.open, {weekday: undefined})}, you can redo all three for half points.</p>`}</section>`; }
  const ms = []; let [y, m] = t.slice(0, 7).split("-").map(Number); const [ly, lm] = C.last.split("-").map(Number);
  for (; y < ly || (y === ly && m <= lm); m === 12 ? (y++, m = 1) : m++) { const mm = `${y}-${String(m).padStart(2, "0")}`, n = new Date(y, m, 0).getDate(), b = new Date(y, m - 1, 1).getDay();
    let c = [..."SMTWTFS"].map(x => `<span aria-hidden="true">${x}</span>`).join("") + "<span></span>".repeat(b);
    for (let i = 1; i <= n; i++) { const x = `${mm}-${String(i).padStart(2, "0")}`, ev = C.days[x], cl = [ev ? "ev" : "", d.end === x ? "e" : "", d.od === x ? "o" : ""].filter(Boolean).join(" ");
      c += `<button type="button" data-pk="day|${x}"${x < lo ? " disabled" : ""}${cl ? ` class="${cl}"` : ""} aria-label="${f(x)}${ev ? ", " + esc(ev) : ""}${d.end === x ? ", your lockout date" : ""}${d.od === x ? ", your first game" : ""}">${i}</button>`; }
    ms.push(`<div class="pk-mo" data-mo="${mm}"><h3>${new Date(y, m - 1, 1).toLocaleDateString("en-US", {month: "long"})}</h3><div class="pk-gr">${c}</div><ul>${Object.entries(C.days).filter(e => e[0].startsWith(mm)).map(([a, v]) => `<li><b>${+a.slice(8)}</b> ${esc(v)}</li>`).join("")}</ul></div>`); }
  const risk = d.od && d.od !== NONE ? Math.min(C.games, Math.max(0, Math.round((n0(d.od) - n0(C.full)) * C.games / C.span))) : null, P = C.points, no = d.od === NONE;
  return `<section><div class="pk-hd"><h2>${two ? "Your second call" : "How does it end?"}</h2><span class="pk-n">${two ? `Half points, and it replaces your first calls. Open through ${when(C.two.close)}.` : `Closest call wins. Lockout date is worth ${P.end[0]} for the closest, down to ${P.end[P.end.length - 1]}. The other two start at ${P.od[0]}.`}</span></div>
    ${two && first ? `<p class="pk-n" style="margin-bottom:10px">Your first calls: ${KEYS.map(z => `${LAB[z].toLowerCase()} <b>${z === "gl" ? first[z] ?? "none" : f(first[z], "none")}</b>`).join(", ")}. Leave this alone to keep them at full value.</p>` : ""}
    <div class="pk-mode"><button type="button" data-pk="mode|end" style="--c:var(--gold)" aria-pressed="${mode === "end" && !no}"><i></i>Lockout ends<b>${f(d.end)}</b></button><button type="button" data-pk="mode|od" style="--c:var(--pk-od)" aria-pressed="${mode === "od" && !no}"><i></i>First real game<b>${f(d.od)}</b></button><button type="button" data-pk="none" style="--c:#d0452f" aria-pressed="${no}"><i></i>Call all three<b>No ${C.opener.slice(0, 4)} season</b></button><span class="pk-nav"><button type="button" class="pk-gh" data-pk="cal|-1" aria-label="Earlier months">&lsaquo;</button><button type="button" class="pk-gh" data-pk="cal|1" aria-label="Later months">&rsaquo;</button></span></div>
    <div class="pk-cal" id="pkCal" tabindex="0" aria-label="Calendar">${ms.join("")}</div>
    <p class="pk-n" style="margin-top:6px" aria-live="polite">${mode === "od" ? `Tapping sets the first real game, ${f(C.opener)} or later.` : "Tapping sets the day the lockout ends."} In 1990 and 2022 the first game came three to four weeks after the deal, and all 162 were still played.</p></section>
  <section class="pk-pan pk-gl"><h2>Games lost per team</h2><button type="button" class="pk-gh sq" data-pk="g|-1" aria-label="One fewer">&minus;</button><output>${d.gl === null ? "?" : d.gl}</output><button type="button" class="pk-gh sq" data-pk="g|1" aria-label="One more">+</button>${[0, 20, 40, 80].map(x => `<button type="button" class="pk-gh" data-pk="gs|${x}" aria-pressed="${d.gl === x}">${x || "None"}</button>`).join("")}<p class="pk-n">${no ? `No season means all ${C.games}.` : risk === null ? "Pick a first game to see how many are at risk." : risk ? `Starting ${f(d.od)} skips about ${risk} games per team. MLB can make some of those up.` : `Starting ${f(d.od)} costs nobody a game.`}</p></section>`; }
const seg = p => `<div class="pk-sp">${p.map((x, i) => x ? `<span class="${"fsz"[i]}" style="flex:${x}" title="${["Full season", "Some games lost", "No season"][i]}">${x}%</span>` : "").join("")}</div>`;
const KEY = `<div class="pk-key"><span>Full season</span><span>Some games lost</span><span>No season</span></div>`;
const mkt = () => `<p class="pk-n">${esc(C.odds.by)}, <a href="${esc(C.odds.url)}" target="_blank" rel="noopener">${esc(C.odds.src)}</a>.</p>`;
function vPicks(){
  const P = C.points;
  return `<section style="margin-top:16px"><div class="pk-hd"><h2>Where do they sign?</h2><span class="pk-n">${S.open.sign ? `First choice ${P.first} points, backup ${P.backup}. Only one to call it? ${P.alone} extra. Double one player.` : "Signings are closed."}</span></div>
    <div class="pk-g4">${C.players.map((p, i) => { const [a, b] = D.sign.p[p.id] || [];
      return `<button type="button" class="pk-c" id="pkc${i}" data-pk="open|${i}"${S.open.sign ? "" : " disabled"}>${String(D.sign.d) === String(p.id) ? '<span class="pk-x2">2x</span>' : ""}<span>${crest(p)}<span style="display:block"><strong>${esc(p.name)}</strong><small>${esc(p.pos)} &middot; ${own(p)}</small></span></span>${a ? `<span>${chip(a, "big")}<span class="bk">${b ? `Backup<br><b>${esc(C.teams[b][0])}</b>` : S.open.sign ? "Add a backup" : "No backup"}</span></span>` : `<span class="no">${S.open.sign ? "Pick his team" : "No pick"}</span>`}</button>`; }).join("")}</div></section>
  ${vDates()}${S.open.dates || S.open.two ? `<section class="pk-pan pk-odds"><h3>What the betting market thinks</h3>${seg(C.odds.p)}${KEY}${mkt()}</section>` : ""}${S.open.sign ? bar() : ""}`; }
function bar(){ const a = Object.keys(clean(D.sign).p).length, dd = dt(), c = KEYS.filter(k => dd[k] !== null).length, N = C.players.length, on = S.open.dates || S.open.two, L = dirty(), had = S.mine && (Object.keys(S.mine.sign.p || {}).length || S.mine.dates);
  return `<div class="pk-bar"><span>${fail ? `<span role="alert">${esc(fail)}</span>` : `${a} of ${N} players${on ? `, ${c} of 3 dates` : ""}${!L.length && had ? ". Sent." : L.length && had ? ". Changes not sent." : ""}`}</span>${a < N || (S.open.dates && c < 3) ? `<button type="button" class="pk-gh" data-pk="fill">Fill the rest</button>` : ""}${!TOK ? `<button type="button" class="pk-go" data-my="open">Claim team to send</button>` : L.length || !had ? `<button type="button" class="pk-go" data-pk="send"${busy || !L.length ? " disabled" : ""}>${busy ? "Sending" : had ? "Send changes" : "Send picks"}</button>` : `<button type="button" class="pk-go" data-pk="tab|league">See the league</button>`}</div>`; }
function sheet(i){ cur = i; const p = C.players[i], [a, b] = D.sign.p[p.id] || [], dbl = String(D.sign.d) === String(p.id);
  dlg(p.name, `<div class="pk-sh">${crest(p)}<div><h2>${esc(p.name)}</h2><p>${esc(p.pos)}, last with the ${esc(C.teams[p.last][0])}. ${owner(p) ? `On ${esc(owner(p))}'s S&amp;F roster.` : "Unowned in S&amp;F."}</p></div><button type="button" class="xx" data-pk="close" aria-label="Close">&times;</button></div>
    <div class="pk-sb"><b aria-live="polite">${!a ? "Tap his next team." : !b ? "Now tap a backup." : `${esc(C.teams[a][0])}, then ${esc(C.teams[b][0])}.`}</b>${p.fits.length ? `<div class="pk-fit">${p.fits.map(([t, s]) => `<button type="button" data-pk="tm|${t}" data-f="f${t}">${chip(t)}<span>${esc(s)}</span></button>`).join("")}</div>` : `<p class="pk-n">No report we checked names a team for him.</p>`}
    ${Object.entries(DV).map(([k, l]) => `<div class="pk-dv"><span>${l}</span>${Object.entries(C.teams).filter(x => x[1][2] === k).map(([t, x]) => `<button type="button" data-pk="tm|${t}" data-f="t${t}" style="background:${x[1]}"${t === a || t === b ? ' class="on"' : ""} aria-pressed="${t === a || t === b}" aria-label="${esc(x[0])}${t === a ? ", first choice" : t === b ? ", backup" : ""}">${t}${t === a ? "<em>1st</em>" : t === b ? "<em>Backup</em>" : ""}</button>`).join("")}</div>`).join("")}</div>
    <div class="pk-ft"><button type="button" class="pk-gh" data-pk="dbl" data-f="dbl" aria-pressed="${dbl}">${dbl ? "Doubled" : "Double him"}</button><button type="button" class="pk-gh" data-pk="clear" data-f="clear">Clear</button><button type="button" class="pk-go" data-pk="next" data-f="next">${i < C.players.length - 1 ? "Next player" : "Done"}</button></div>`); }
function dlg(label, html){ let d = q("#pkDlg"); if (!d) { d = document.createElement("dialog"); d.id = "pkDlg"; d.className = "pk-d"; document.body.appendChild(d); d.addEventListener("click", e => { if (e.target === d) d.close(); }); }
  d.setAttribute("aria-label", label); const k = document.activeElement && d.contains(document.activeElement) && document.activeElement.dataset.f; d.innerHTML = html; if (!d.open) { d.showModal(); d.scrollTop = 0; } if (k) { const b = d.querySelector(`[data-f="${k}"]`); if (b) b.focus({preventScroll: true}); } }
const shut = () => { const d = q("#pkDlg"); if (d && d.open) d.close(); };

// ---------- the league ----------
const eff = n => { const w = S.two && S.two[n]; return w && (S.late || S.over) ? w : (S.dates || {})[n] || null; };   // the calls that count for a manager: his second call if he made one
const names = () => S.in.filter(x => x.p || x.d || x.two).map(x => x.team);
function vLeague(){
  const inn = S.in, N = C.players.length, ds = S.dates, all = names();
  let h = "";
  if (!ds) { const done = inn.filter(x => x.p === N && x.d === 3).length;
    return `<section style="margin-top:16px"><div class="pk-hd"><h2>Who's in</h2><span class="pk-n">${done} of ${inn.length} have everything in. Date calls show here once they lock ${when(C.lock)}; signings show once there's a deal.</span></div><ul class="pk-in">${inn.map(x => `<li${x.p === N && x.d === 3 ? ' class="ok"' : ""}>${av(x.team)}<span>${esc(x.team)}<small>${!x.p && !x.d ? "Not in yet" : x.p === N && x.d === 3 ? "All in" : `${x.p} of ${N} players, ${x.d} of 3 dates`}</small></span></li>`).join("")}</ul></section>`; }
  const L = all.map(eff).filter(Boolean), g = L.map(x => x.gl).filter(x => x !== null && x !== undefined);
  if (L.length) h += `<section style="margin-top:16px"><div class="pk-hd"><h2>The dates</h2><span class="pk-n" id="pkWho" aria-live="polite">Tap a face for the exact call.</span></div><div class="pk-g3">${KEYS.map(k => `<div class="pk-pan"><h3>${k === "gl" ? "Games lost per team" : LAB[k]}</h3><div class="pk-sw" data-k="${k}"></div><div class="pk-ax"></div></div>`).join("")}</div>${S.open.two ? `<p class="pk-n" style="margin-top:8px">Second calls are open and stay hidden until ${when(C.two.close)}.</p>` : ""}</section>`;
  else h += `<section style="margin-top:16px"><p class="pk-n">Nobody made a date call.</p></section>`;
  if (g.length) { const pc = t => Math.round(g.filter(t).length / g.length * 100), a = pc(x => x === 0), z = pc(x => x === C.games);
    h += `<section class="pk-pan pk-odds"><h3>S&amp;F against the market</h3><b>S&amp;F says</b>${seg([a, 100 - a - z, z])}<b>The market says</b>${seg(C.odds.p)}${KEY}${mkt()}</section>`; }
  if (S.picks) h += `<section><div class="pk-hd"><h2>The signings</h2><span class="pk-n">First choices. &ldquo;Alone&rdquo; is worth ${C.points.alone} extra if it hits.</span></div><div class="pk-g4">${C.players.map(p => { const v = {}; all.forEach(n => { const t = ((S.picks[n] || {}).p || {})[p.id]; if (t) (v[t[0]] = v[t[0]] || []).push(n); });
      return `<div class="pk-pan"><h3>${esc(p.name)}</h3>${Object.entries(v).sort((x, y) => y[1].length - x[1].length).map(([t, l]) => `<div class="pk-vt">${chip(t)}<span class="pk-fs">${l.map(av).join("")}${l.length === 1 ? "<em>Alone</em>" : ""}</span></div>`).join("") || `<p class="pk-n">Nobody picked him.</p>`}</div>`; }).join("")}</div></section>`;
  else h += `<section class="pk-pan"><h3>The signings are still hidden</h3><p class="pk-n" style="margin-top:4px">Everyone's teams show up here the moment there's a deal, so nobody can copy.</p></section>`;
  return h; }
function swarm(el){ const k = el.dataset.k, W = el.clientWidth, ax = el.nextElementSibling, z = 28, g = k === "gl", y = C.opener.slice(0, 4), a0 = n0(y + "-01-01"), R = W * .84; if (!W) return;
  const X = v => g ? v / C.games * (W - z) + z / 2 : v === NONE ? W - z / 2 - 4 : Math.max(0, Math.min((n0(v) - a0) / 212, 1)) * R + z / 2;
  const pts = names().map(n => [n, (eff(n) || {})[k]]).filter(x => x[1] !== null && x[1] !== undefined).map(([n, v]) => [n, X(v), v]).sort((a, b) => a[1] - b[1]), rows = [];
  for (const p of pts) { let r = 0; while (rows[r] !== undefined && p[1] - rows[r] < z + 3) r++; rows[r] = p[1]; p[3] = r; }
  const H = (rows.length || 1) * (z + 3) + (g ? 6 : 26); el.style.height = H + "px";
  const say = p => `${p[0]}: ${g ? p[2] + " games" : f(p[2])}${S.two && S.two[p[0]] ? " (second call)" : ""}`;
  el.innerHTML = (g ? "" : `<u style="left:${X(k === "end" ? y + "-03-10" : C.opener)}px">${k === "end" ? "2022" : "Scheduled"}</u>`) + pts.map(p => `<button type="button" data-pk="who|${esc(say(p))}" aria-label="${esc(say(p))}" style="left:${p[1] - z / 2}px;top:${H - (p[3] + 1) * (z + 3)}px">${av(p[0])}</button>`).join("");
  ax.innerHTML = (g ? [[0, "0"], [40, "40"], [81, "81"], [120, "120"], [C.games, C.games]] : [["-01-01", "Jan"], ["-03-01", "Mar"], ["-05-01", "May"], ["-07-01", "Jul"], [NONE, "None"]].map(x => [x[0] === NONE ? NONE : y + x[0], x[1]])).map(([v, t]) => `<span style="left:${Math.max(10, Math.min(W - 16, X(v)))}px">${t}</span>`).join(""); }
const ro = new ResizeObserver(es => es.forEach(e => swarm(e.target)));

// ---------- results ----------
const grade = (t, top) => { const p = top ? t / top * 100 : 0, g = C.grades.find(x => p >= x[0]); return g ? g[1] : "F"; };
const faces = (l, a) => a.length ? `<div class="pk-f"><b>${l}</b><span class="pk-fs">${a.map(av).join("")}</span></div>` : "";
const part = (n, k) => { const r = S.table.find(x => x.team === n); return r && r.parts[k] !== undefined ? r.parts[k] : null; };
function vResults(){
  if (!S.over) return `<section style="margin-top:16px" class="pk-pan"><h2>Nothing's settled yet</h2><p class="pk-n" style="margin-top:6px">Scoring starts the day there's a deal. After that, every signing counts on its own from the League Wire.</p><dl class="pk-ru" style="margin-top:14px"><div><dt>${when(C.lock)}</dt><dd>${S.open.dates ? "Date calls lock at 11:59 PM Central." : "Date calls locked."}</dd></div><div><dt>${when(C.two.open)}</dt><dd>If they're still locked out, everyone can redo all three dates for half points until ${when(C.two.close)}.</dd></div><div><dt>The day it's ratified</dt><dd>Signing picks close, everybody's picks go public, and the lockout date is scored.</dd></div><div><dt>First real game</dt><dd>That date is scored. Anyone still unsigned after that day pays nobody.</dd></div></dl></section>`;
  const T = S.table, me = T.find(r => r.team === ME), A = S.act, none = S.over.how === "none", you = k => { const v = ME ? part(ME, k) : null; return v === null ? "" : `<span class="pk-you${v ? " y" : ""}">You: +${v}</span>`; }, W = [];
  const best = k => { const t = Math.max(0, ...T.map(r => r.parts[k] || 0)); return t ? T.filter(r => r.parts[k] === t).map(r => r.team) : []; };
  if (none) W.push(["9", `<li><h3>No ${C.opener.slice(0, 4)} season</h3><p class="pk-n">All three calls are settled, and the signings pay nobody.</p>${faces("Closest", best("end"))}${me ? `<span class="pk-you y">You: +${KEYS.reduce((a, k) => a + (me.parts[k] || 0), 0)}</span>` : ""}</li>`]);
  else { W.push([A.end, `<li><time>${f(A.end)}</time><h3>The lockout is over</h3>${faces("Closest", best("end"))}${you("end")}</li>`]);
    if (A.od && today() >= A.od) W.push([A.od + "a", `<li><time>${f(A.od)}</time><h3>The first real game</h3>${faces("Closest", best("od"))}${you("od")}</li>`]); else if (A.od) W.push([A.end + "a", `<li><time>Set for ${f(A.od)}</time><h3>The first real game has a date</h3>${faces("Closest", best("od"))}${you("od")}</li>`]);
    if (A.gl !== null) W.push([(A.od && today() >= A.od ? A.od : A.end) + "b", `<li><h3>${A.gl ? `${A.gl} game${A.gl === 1 ? "" : "s"} lost per team` : "No games lost"}</h3>${faces("Closest", best("gl"))}${you("gl")}</li>`]);
    for (const p of C.players) { const r = S.res[p.id]; if (!r) continue;
      if (!r.team) { W.push([(A.od || "9") + "c", `<li><div class="top">${crest(p)}<div><h3>${esc(p.name)} pays nobody</h3><p class="pk-n">He hadn't signed by the first real game.</p></div></div></li>`]); continue; }
      const at = j => names().filter(n => (((S.picks[n] || {}).p || {})[p.id] || [])[j] === r.team), h = at(0), b = at(1);
      W.push([r.date + "0", `<li><div class="top">${crest(p)}<div><time>${f(r.date)} &middot; ${own(p)}</time><h3>${esc(p.name)} to the ${esc(C.teams[r.team][0])}</h3></div></div>${faces(h.length === 1 ? "Alone on it" : "First choice", h)}${faces("Backup", b)}${!h.length && !b.length ? `<p class="pk-n" style="margin-top:8px">Nobody had it.</p>` : ""}${you(p.id)}</li>`]); } }
  W.sort((a, b) => a[0] < b[0] ? 1 : -1);
  const wait = none ? [] : [...C.players.filter(p => !S.res[p.id]).map(p => p.name), A.od ? "" : "first real game", A.gl === null ? "games lost" : ""].filter(Boolean), top = T[0], last = T[T.length - 1], ch = S.final && top ? T.filter(r => r.place === 1) : [];
  const c = "FDPSVI"[(top ? top.total : 0) % 6], quote = ch.length ? [`Everybody guessed. ${top.team} knew. ${T.length > 1 ? `${last.team} was also there.` : ""}`, `${top.total} points off a labor dispute. ${top.team} should be running the next one.`, `Hand ${top.team} the trophy and take ${T.length > 1 ? last.team : "everyone else"}'s calculator away.`][top.total % 3] : "";
  return `${ch.length ? `<div class="pk-ch">${av(ch[0].team)}<div><p>Lockout Pick'em champion${ch.length > 1 ? "s" : ""}</p><h2>${ch.map(r => esc(r.team)).join(" and ")}</h2>${me && me.place > 1 ? `<p>You finished ${ord(me.place)} with ${me.total}.</p>` : ""}</div><div class="n">${top.total}<small>points</small></div>${DESK && DESK.cast && DESK.cast[c] ? `<div class="tk">${dkFace(c, 1)}<p><b>${esc(DESK.cast[c].name)}</b><br>${esc(quote)}</p></div>` : ""}</div>` : ""}
    <div class="pk-two${ch.length ? " fin" : ""}" style="margin-top:16px"><div><div class="pk-hd"><h2>What's settled</h2></div>${wait.length ? `<p class="pk-n" style="margin:-4px 0 12px">Still to come: ${esc(wait.join(", "))}.</p>` : ""}<ul class="pk-w">${W.map(x => x[1]).join("")}</ul></div>
    <div class="pk-pan pk-stick"><div class="pk-hd" style="margin:0"><h2>Standings</h2><span class="pk-n">Tap a name for the scorecard</span></div>${T.length ? `<ol class="pk-st">${T.map(r => `<li><button type="button" data-pk="card|${esc(r.team)}"${r.team === ME ? ' class="me"' : ""}><span>${r.place}</span>${av(r.team)}<span>${esc(r.team)}${r.team === ME ? " (you)" : ""}</span><em>${S.final ? grade(r.total, top.total) : ""}</em><b>${r.total}</b></button></li>`).join("")}</ol>` : `<p class="pk-n" style="margin-top:8px">Nobody made picks.</p>`}${S.final && T.length ? `<p class="pk-n" style="margin-top:8px">Letter grades compare each score to the winner's.</p>` : ""}</div></div>`; }
function card(n){ const r = S.table.find(x => x.team === n), x = (S.picks || {})[n] || {p: {}}, w = S.two && S.two[n], d = eff(n) || {}, b = k => { const v = r.parts[k]; return `<b class="${v ? "hit" : "z"}">${v === undefined ? "" : "+" + v}</b>`; };
  dlg(n + "'s scorecard", `<div class="pk-sh"><span>${av(n)}</span><div><h2>${esc(n)}</h2><p>${ord(r.place)}, ${r.total} points${S.final ? "" : " so far"}</p></div><button type="button" class="xx" data-pk="close" aria-label="Close">&times;</button></div><div class="pk-sc">${C.players.map(p => { const [a, z] = x.p[p.id] || []; return `<div><span>${esc(p.name)}${String(x.d) === String(p.id) ? " <strong>2x</strong>" : ""}</span>${a ? chip(a) : "<span>No pick</span>"}<span style="opacity:.7">${z ? chip(z) : ""}</span>${b(p.id)}</div>`; }).join("")}${KEYS.map(k => `<div><span>${LAB[k]}${w ? " (second call)" : ""}</span><span></span><span>${k === "gl" ? d[k] ?? "No call" : f(d[k], "No call")}</span>${b(k)}</div>`).join("")}</div>`); }

// ---------- the rules, written from pickem.json ----------
function vRules(){ const P = C.points, y = C.opener.slice(0, 4), L = [
  ["Signings", `Pick a first choice (${P.first} points) and a backup (${P.backup}) for each player. If you're the only one with the right first choice, it's ${P.alone} extra. They stay open until there's a deal, and changes made after it's ratified don't count.`],
  ["One doubled player", `His points count ${P.double === 2 ? "twice" : P.double + " times"}, first choice or backup.`],
  [`Date calls lock ${when(C.lock)}`, "11:59 PM Central. Everybody's calls go public right after."],
  ["Closest call wins", `Each date is a race among everyone who plays, so somebody always scores. Lockout date: ${P.end.join(", ")}. First real game and games lost: ${P.od.join(", ")}. Ties get the same points.`],
  [`One second call, ${when(C.two.open, {weekday: undefined})}`, `If they're still locked out, you can redo all three dates for ${C.two.share === .5 ? "half" : Math.round(C.two.share * 100) + "% of the"} points until ${when(C.two.close)}. It replaces your first calls. Anyone who joined late can use it too.`],
  [`No ${y} season`, `A legal call. It sets all three, with all ${C.games} games lost. If it happens, the signings pay nobody.`],
  ["Unsigned after the first real game's day?", "He pays nobody. Minor league deals count as signings."],
  ["What counts as the end", "The day the deal is ratified by both sides. Games lost means canceled, not postponed."],
  ["Who keeps score", "Signings score themselves from the League Wire. The commissioner enters the ratification, the first game and the games lost. Not even the commissioner can see hidden picks."],
  ["Tied at the top", "The closer first call on the lockout date wins it."]];
  return `<section class="pk-pan" style="margin-top:16px"><dl class="pk-ru">${L.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join("")}</dl></section><section><p class="pk-n">The reports beside each player were checked ${esc(C.sources.asof)}: ${C.sources.links.map(l => `<a href="${esc(l[1])}" target="_blank" rel="noopener">${esc(l[0])}</a>`).join(", ")}.</p></section>`; }

// ---------- commissioner ----------
const loc = iso => { if (!iso) return ""; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
function vCm(){ const c = S.commish; if (!F) F = {how: c.how || "", over_at: loc(c.over_at), first_game: c.first_game || "", games_lost: c.games_lost ?? "", signs: JSON.parse(JSON.stringify(c.signs))};
  const o = (v, l, s) => `<option value="${v}"${String(s) === v ? " selected" : ""}>${l}</option>`;
  return `<section class="pk-pan" style="margin-top:16px"><form class="pk-form" id="pkForm"><div><h2>How it ended</h2><p class="pk-n" style="margin-top:4px">Only you see this tab. You can't see hidden picks here either. Phones buzz about 10 to 20 minutes after you save, so there's time to fix a typo.</p></div>
    <div class="pk-row"><label>Where it stands<select name="how">${o("", "Still locked out", F.how)}${o("deal", "Deal ratified", F.how)}${o("none", `No ${C.opener.slice(0, 4)} season`, F.how)}</select></label>${F.how ? `<label>${F.how === "deal" ? "Ratified" : "Called off"} (your time)<input type="datetime-local" name="over_at" value="${esc(F.over_at)}" required></label>` : ""}</div>
    ${F.how === "deal" ? `<div class="pk-row"><label>First real game<input type="date" name="first_game" value="${esc(F.first_game)}" min="${C.opener}" max="${C.last}"></label><label>Games lost per team<input type="number" name="games_lost" value="${esc(F.games_lost)}" min="0" max="${C.games}" inputmode="numeric"></label></div><p class="pk-n">Leave either blank until MLB announces it.</p>
    <div><h3>Signings</h3><p class="pk-n">These fill in from the League Wire. Change one only if the Wire got it wrong.</p></div>${C.players.map(p => { const v = F.signs[p.id], w = c.wire[p.id];
      return `<div class="pk-sg"><span><b>${esc(p.name)}</b><small>${w ? `Wire: ${esc(C.teams[w.team][0])}, ${f(w.date)}` : "Wire: nothing yet"}</small></span><select name="s${p.id}" aria-label="${esc(p.name)}'s team">${o("", "Use the Wire", v ? "x" : "")}${o("-", "Didn't sign", v && !v.team ? "-" : "")}${Object.entries(C.teams).map(([t, x]) => o(t, esc(x[0]), v ? v.team : "")).join("")}</select>${v && v.team ? `<input type="date" name="d${p.id}" aria-label="Day ${esc(p.name)} signed" value="${esc(v.date || "")}" required>` : "<span></span>"}</div>`; }).join("")}` : ""}
    <p class="pk-err" id="pkErr" role="alert"></p><div><button class="pk-go" type="submit"${busy ? " disabled" : ""}>${busy ? "Saving" : "Save"}</button></div></form></section>`; }
function readForm(){ const v = Object.fromEntries(new FormData(q("#pkForm"))); for (const k of ["how", "over_at", "first_game", "games_lost"]) if (k in v) F[k] = v[k];
  for (const p of C.players) { const t = v["s" + p.id]; if (t === undefined) continue; if (!t) delete F.signs[p.id]; else F.signs[p.id] = {team: t === "-" ? "" : t, date: t === "-" ? null : v["d" + p.id] || (F.signs[p.id] || {}).date || ""}; } }

// ---------- drawing ----------
const TABS = () => [["picks", "My picks"], ["league", "The league"], ["results", "Results"], ["rules", "Rules"], ...(S.commish ? [["cm", "Commissioner"]] : [])];
function draw(top){ const w = q("#pkWrap"); if (!w || !S) return; if (!tab || !TABS().some(t => t[0] === tab)) tab = S.over ? "results" : "picks";
  const ae = document.activeElement, fk = ae && w.contains(ae) ? ae.id ? "#" + ae.id : ae.dataset.pk ? `[data-pk="${CSS_(ae.dataset.pk)}"]` : ae.name ? `[name="${ae.name}"]` : "" : "";
  w.innerHTML = `<div class="pk"><div class="pk-tabs" role="tablist" aria-label="Lockout Pick'em">${TABS().map(([k, l]) => `<button type="button" role="tab" data-pk="tab|${k}" aria-selected="${tab === k}">${l}</button>`).join("")}</div>${{picks: vPicks, league: vLeague, results: vResults, rules: vRules, cm: vCm}[tab]()}</div>`;
  const c = q("#pkCal"); if (c) { if (calX === null) { const m = c.querySelector(`[data-mo="${C.opener.slice(0, 7)}"]`); calX = m ? m.offsetLeft - c.children[0].offsetLeft : 0; } c.scrollLeft = calX; c.addEventListener("scroll", () => { calX = c.scrollLeft; }, {passive: true}); }
  ro.disconnect(); w.querySelectorAll(".pk-sw").forEach(s => ro.observe(s));
  if (fk && !(q("#pkDlg") || {}).open) { const b = w.querySelector(fk); if (b) b.focus({preventScroll: true}); }
  if (top) w.scrollIntoView({block: "start"}); }
const CSS_ = s => String(s).replace(/["\\]/g, "\\$&");
const leadT = () => !C ? "Call how the lockout ends." : !S || !S.over ? C.news : S.final ? "It's settled. Here's who called it." : "There's a deal. Signings score as they happen.";
function lead(){ return `<div class="sec-head"><div><h1>Lockout Pick'em</h1><p id="pkLead">${esc(leadT())}</p></div></div>`; }
function page(){ const w = q("#pkWrap"); if (!w) return;
  if (!APIOK) { w.innerHTML = `<section class="panel"><p class="empty">Lockout Pick'em is on the live hub: <a href="${HUB_URL}#pickem" target="_blank" rel="noopener">open it here</a>.</p></section>`; return; }
  if (S && D && D.k !== key()) { S = D = tab = F = null; loadP = null; }   // signed in or out since the last look
  if (S) draw();
  const first = !w.dataset.on; w.dataset.on = 1;
  (S && Date.now() - (load.at || 0) < 20000 ? Promise.resolve() : load(true).then(() => { load.at = Date.now(); const l = q("#pkLead"); if (l) l.textContent = leadT(); if (tab !== "cm" || !F) draw(); }))
    .catch(e => { if (!S && first) w.innerHTML = `<p class="my-err">${esc(/fetch|load failed|network/i.test(e.message) ? "Can't reach the hub right now. Check your connection and refresh." : e.message)}</p>`; }); }
// the featured card for the Game Room: before you play, picks in, results
function paint(el){ const L = S.in.filter(x => x.p || x.d || x.two), me = S.in.find(x => x.team === ME), got = me && (me.p || me.d), N = C.players.length, ok = me && me.p === N && (me.d === 3 || !S.open.dates); let h, p, b, t = "", x = "";
  if (S.over) { const T = S.table, m = T.find(r => r.team === ME), c = T.filter(r => r.place === 1).map(r => r.team).join(" and "); h = S.final && c ? `${esc(c)} won it` : "Results are coming in"; p = S.final ? `Lockout Pick'em is over${T[0] ? `, ${T[0].total} points at the top` : ""}.${m && m.place > 1 ? ` You finished ${ord(m.place)}.` : ""}` : `${C.players.filter(z => S.res[z.id] && S.res[z.id].team).length} of ${N} free agents have signed.${m ? ` You're ${ord(m.place)} with ${m.total}.` : ""}`; b = S.final ? "See the results" : "Watch the standings"; t = "results"; }
  else if (S.open.two && !(me && me.two)) { h = "Want a second call?"; p = `They're still locked out. Redo all three dates for half points through ${when(C.two.close)}.`; b = "Make a second call"; t = "picks"; }
  else if (got && ok) { const e = S.mine && (S.mine.two || S.mine.dates); h = "Your picks are in"; p = `${e && e.end ? (e.end === NONE ? "You say there's no season. " : `You say it ends <b>${f(e.end)}</b>. `) : ""}You can still change any signing until there's a deal.`; b = "See the league"; t = "league"; }
  else { h = "Lockout Pick'em"; p = `${N} free agents, three dates, one champion. ${S.open.dates ? `Date calls lock ${when(C.lock)}.` : "Date calls are locked, but the signings are open until there's a deal."}`; b = got ? "Finish my picks" : "Make my picks"; t = "picks"; }
  if (!S.over) x = `<div class="pk-fs">${L.map(z => av(z.team)).join("")}<span style="font-size:14px">${L.length} of ${S.in.length} ${L.length === 1 ? "is" : "are"} in</span></div>`;
  el.innerHTML = `<div class="pk-gc"><h2>${h}</h2><p>${p}</p>${x}<a class="pk-go" href="#pickem" data-pkt="${t}">${b}</a></div>`; }
const cardIn = el => load().then(() => { if (D.k !== key()) { S = D = tab = null; return load(true); } }).then(() => paint(el)).catch(() => { el.innerHTML = ""; });

// ---------- taps ----------
function setDay(x){ const d = dt(); if (d.od === NONE) Object.assign(d, blank()); d[mode] = x;
  if (mode === "end") { if (d.od && d.od < x) d.od = null; if (!d.od) mode = "od"; } else { if (d.end && d.end > x) d.end = null; if (!d.end) mode = "end"; } }
function fill(){ const r = a => a[Math.floor(Math.random() * a.length)], all = Object.keys(C.teams), add = (s, n) => new Date(Date.parse(s + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  for (const p of C.players) { const [a, b] = D.sign.p[p.id] || [], L = [...new Set([...p.fits.map(x => x[0]), p.last])], x = a || r(L), z = b || r(L.filter(t => t !== x).length ? L.filter(t => t !== x) : all.filter(t => t !== x)); D.sign.p[p.id] = [x, z]; }
  if (S.open.dates) { const d = D.dates, y = C.opener.slice(0, 4), lo = [today(), y + "-02-01"].sort()[1]; if (d.end === null) { d.end = add(lo, Math.floor(Math.random() * 90)); if (d.od && d.end > d.od) d.end = today(); } if (d.od === null) d.od = [C.opener, add(d.end, 25)].sort()[1]; if (d.gl === null) d.gl = Math.min(C.games, Math.max(0, Math.round((n0(d.od) - n0(C.full)) * C.games / C.span))); } }
async function send(){ const L = dirty(); if (!L.length || busy) return; busy = true; fail = ""; draw(); const b = {}; for (const k of L) b[k] = k === "sign" ? clean(D.sign) : D[k];
  try { const j = await api("pickem_put", b); busy = false; try { localStorage.removeItem(key()); } catch (e) {} D = null; take(j); window.PKS = j; const a = Object.keys(D.sign.p).length, left = C.players.length - a + (S.open.dates && !full(D.dates) ? 1 : 0); toast(left ? "Sent. You still have some to make." : "Your picks are in"); if (!left && tab === "picks" && !S.open.two) { tab = "league"; draw(true); } else draw(); }
  catch (e) { busy = false; fail = e.message; draw(); if (/lock|closed|open/i.test(e.message)) load(true).then(() => draw()).catch(() => {}); } }
document.addEventListener("click", e => {
  const l = e.target.closest("[data-pkt]"); if (l) { tab = l.dataset.pkt || null; return; }
  const b = e.target.closest("[data-pk]"); if (!b || !S) return; const [k, ...r] = b.dataset.pk.split("|"), v = r.join("|"), d = dt();
  if (k !== "send") fail = "";
  if (k === "tab") { if (tab === v) return; tab = v; F = null; return draw(b.closest(".pk-bar")); }
  if (k === "send") return void send();
  if (k === "who") { q("#pkWho").textContent = v; return; }
  if (k === "close") return shut(); if (k === "card") return card(v); if (k === "open") return sheet(+v);
  if (k === "cal") { const c = q("#pkCal"), w = c.children[1].offsetLeft - c.children[0].offsetLeft; c.scrollBy({left: +v * w * Math.max(1, Math.round(c.clientWidth / w)), behavior: "smooth"}); return; }
  if (["tm", "dbl", "clear", "next"].includes(k)) { const id = C.players[cur].id, p = (D.sign.p[id] || ["", ""]).slice();
    if (k === "next") { if (cur < C.players.length - 1) { sheet(cur + 1); q("#pkDlg").scrollTop = 0; } else shut(); return; }
    if (k === "tm") { if (p[0] === v) { p[0] = p[1]; p[1] = ""; } else if (p[1] === v) p[1] = ""; else if (!p[0]) p[0] = v; else p[1] = v; }
    if (k === "clear") { p[0] = p[1] = ""; if (String(D.sign.d) === String(id)) D.sign.d = null; }
    if (k === "dbl") D.sign.d = String(D.sign.d) === String(id) ? null : String(id);
    if (p[0]) D.sign.p[id] = p; else delete D.sign.p[id]; keep(); draw(); return sheet(cur); }
  if (k === "mode") { if (d.od === NONE) Object.assign(d, blank()); mode = v; } else if (k === "none") Object.assign(d, d.od === NONE ? blank() : {end: NONE, od: NONE, gl: C.games}); else if (k === "day") setDay(v);
  else if (k === "g" || k === "gs") { if (d.od === NONE) Object.assign(d, blank()); d.gl = k === "gs" ? +v : Math.min(C.games, Math.max(0, (d.gl || 0) + +v)); } else if (k === "fill") fill(); else return;
  keep(); draw(); });
document.addEventListener("change", e => { if (e.target.closest("#pkForm")) { readForm(); draw(); } });
document.addEventListener("submit", async e => { if (e.target.id !== "pkForm") return; e.preventDefault(); readForm(); busy = true; draw();
  try { const j = await api("pickem_result", {...F, over_at: F.over_at ? new Date(F.over_at).toISOString() : null}); busy = false; take(j); F = null; tab = S.over ? "results" : "cm"; toast("Saved"); draw(true); }
  catch (x) { busy = false; draw(); q("#pkErr").textContent = x.message; } });
window.addEventListener("hashchange", shut);
return {page, card: cardIn, lead};
})();
