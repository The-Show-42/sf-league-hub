// The Game Room (Show, Dec 22, 2026). Loaded with gameroom.css only when #game-room is opened, so the rest of the hub stays as fast as it was.
// This file draws, times and plays sounds. The day's puzzles, the runs, the matchups and the standings live on the hub server
// (hubapi/gameroom), and an answer never reaches the page before that game is over. The quick games run here, on the files in gr/.
// It uses the hub page's own helpers: API, APIOK, api, TOK, ME, MGR_LEAGUE, BUILD, esc, norm, store, toast, meLocalOut.
window.GR = (() => {
const RANK = false;      // Rank 'Em waits on Show's call: true puts it back on the shelf

/* ---------- small helpers ---------- */
const root = () => document.getElementById("gr"), $ = (s, r = root()) => r && r.querySelector(s), $$ = (s, r = root()) => r ? [...r.querySelectorAll(s)] : [];
const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const mix = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const any = a => a[Math.floor(Math.random() * a.length)], sum = a => a.reduce((x, y) => x + y, 0);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"), pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, guesses = n => `${n} ${n === 1 ? "guess" : "guesses"}`;
const plain = s => norm(s).replace(/-/g, " ").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();      // how a typed name is matched
const and = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const MG = MGR_LEAGUE, pic = (m, w) => { const st = w ? ` style="width:${w}px"` : ""; return MG.includes(m) ? `<img class="g-pic" src="img/m/${m}.jpg" alt=""${st}>` : `<i class="g-pic g-ini" aria-hidden="true"${st}>${esc(m.split(" ").map(x => x[0]).join(""))}</i>`; };
const CT = new Intl.DateTimeFormat("en-CA", {timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"});
let skew = 0;      // how far this device's clock is from the hub's: the hub decides what day it is
const central = () => { const p = Object.fromEntries(CT.formatToParts(new Date(Date.now() + skew)).map(x => [x.type, x.value])); return {date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute}; };
const utc = d => new Date(d + "T00:00:00Z"), addDays = (d, n) => new Date(+utc(d) + n * 864e5).toISOString().slice(0, 10), apart = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const say = (d, o = {weekday: "short", month: "short", day: "numeric"}) => utc(d).toLocaleDateString("en-US", {...o, timeZone: "UTC"}), short = d => say(d, {month: "short", day: "numeric"}), long = d => say(d, {weekday: "long", month: "long", day: "numeric"});

/* ---------- where we are, and what the server said last ---------- */
let D, team = null, nav = 0, at = {page: null, date: null, day: null}, busy = false, note = "", timer = null;
const wipe = () => { D = {room: {}, when: {}, play: {}, table: null, grid: null, mine: {}, top: {}}; };
const signed = () => !!(APIOK && TOK && ME), stop = () => { clearInterval(timer); timer = null; };
async function ask(action, b) {
  const body = JSON.stringify({action, token: TOK, ...b}); let r, j, tries = 0;
  // a dropped request is sent again: `rev` keeps the server from counting the same move twice
  for (;; tries++) try { r = await fetch(API.replace(/hub$/, "gameroom"), {method: "POST", headers: {"content-type": "application/json"}, body}); break; }
    catch (e) { if (tries === 3) throw new Error("Couldn't reach the hub. Check your connection and try again."); await new Promise(ok => setTimeout(ok, [400, 1200, 2500][tries])); }
  try { j = await r.json(); } catch (e) { j = {}; }
  if (r.status === 401 && TOK) meLocalOut();
  if (j.error || !r.ok) throw new Error(j.error || "The Game Room didn't answer. Try again in a minute.");
  if (tries) j.tries = tries;
  return j;
}
const F = {}, FP = {};      // the files the quick games are built from
const file = n => FP[n] || (FP[n] = fetch(`gr/${n}.json?v=${BUILD}`).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => F[n] = j).catch(() => { delete FP[n]; throw new Error("The league data didn't load. Check your connection and try again."); }));
async function getRoom(day = "") {
  const j = await ask("gr_room", day ? {day} : {}); if (j.now) skew = j.now - Date.now(); D.room[day] = j; D.when[day] = Date.now();
  if (j.best) { Object.assign(D.mine, j.best.mine); Object.assign(D.top, j.best.top); }
  return j;
}
// A day started before midnight stays "today" until 12:30, so nobody is moved to a new game halfway through one
const lateNight = R => { const c = central(); return c.min < 30 && addDays(R.today, 1) === c.date && !!R.me && R.me.done > 0 && R.me.done < 4; };
const current = R => !!R && !R.off && (R.today === central().date || lateNight(R));
async function theDay() {
  if (at.date) return at.date;
  const R = current(D.room[""]) ? D.room[""] : await getRoom(); if (R.off) throw new Error("The first puzzles aren't up yet. The quick games are open.");
  return R.today;
}
const today = () => D.room[""] && D.room[""].today || central().date;
// Links inside a day that is no longer today carry its date
const link = (page, day = at.date || (at.day && at.day !== central().date ? at.day : null)) => "#game-room" + (page ? "-" + page : "") + (day ? "-" + day : "");

/* ---------- a best score: the hub keeps it for a claimed team, this device keeps it for a guest ---------- */
const guest = () => { try { return JSON.parse(store("hub.gr.best") || "{}"); } catch (e) { return {}; } };
const bestOf = k => (signed() ? D.mine[k] : guest()[k]) || 0;
function best(k, v) {
  const up = v > bestOf(k);
  if (!signed()) { if (up) store("hub.gr.best", JSON.stringify({...guest(), [k]: v})); return up; }
  const first = k.startsWith("ps:"); if (first ? D.mine[k] !== undefined : !up) return up;
  D.mine[k] = v; ask("gr_best", {k, v}).then(j => { Object.assign(D.mine, j.mine); Object.assign(D.top, j.top); }).catch(() => { delete D.mine[k]; toast("That score didn't save. Check your connection."); });
  return up;
}
const lookUp = k => signed() && D.top[k] === undefined && (D.top[k] = null, ask("gr_best", {k}).then(j => { Object.assign(D.mine, j.mine); Object.assign(D.top, j.top); const el = $("[data-best]"); if (el && el.dataset.best === k) el.outerHTML = bestLine(k); }).catch(() => { delete D.top[k]; }));
const leader = k => { const t = D.top[k]; return !t || !t[0] ? "" : ` League best: ${t[0]}, ${t[1].length > 3 ? `${t[1].slice(0, 2).join(", ")} and ${t[1].length - 2} more` : and(t[1])}.`; };
const bestLine = k => `<span class="g-soft g-sm" data-best="${esc(k)}">${bestOf(k) ? `Your best: ${bestOf(k)}.` : "No best yet."}${leader(k)}</span>`;

/* ---------- sound: off until switched on ---------- */
let AC = null, snd = store("hub.gr.snd") === "1";
const tone = (f, t = 0, l = .12, v = .12, ty = "triangle") => { const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t; o.type = ty; o.frequency.value = f; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + l); o.connect(g).connect(AC.destination); o.start(s); o.stop(s + l); };
const noise = (l, v, f) => { const b = AC.createBuffer(1, AC.sampleRate * l, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 2; const s = AC.createBufferSource(), q = AC.createBiquadFilter(), g = AC.createGain(); q.type = "bandpass"; q.frequency.value = f; q.Q.value = .7; g.gain.value = v; s.buffer = b; s.connect(q).connect(g).connect(AC.destination); s.start(); };
const SFX = {tick: () => tone(520, 0, .05, .06, "square"), ok: () => { tone(660); tone(880, .09); }, no: () => tone(160, 0, .22, .12, "sawtooth"), crack: () => { noise(.09, .9, 1900); noise(1.6, .16, 700); },
  charge: () => [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, .25 + [0, .13, .26, .39, .62, .75][i], i === 5 ? .6 : .16, .11, "square")), k: () => { tone(220, 0, .2); tone(165, .2, .4); }};
const play = n => { if (!snd) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); SFX[n](); } catch (e) {} };

/* ---------- fireworks: a won day, a grand slam, a full grid and 22-0 only ---------- */
function fireworks(n = 7) {
  if (calm) return; const c = document.createElement("canvas"), x = c.getContext("2d"), col = ["#f2a516", "#f7f0dd", "#6db7ff", "#ff7a62", "#8fe0a4"]; let P = [], t = 0;
  document.getElementById("gfw")?.remove(); c.id = "gfw"; c.setAttribute("aria-hidden", "true"); c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const step = () => {
    x.clearRect(0, 0, c.width, c.height);
    if (t % 16 === 0 && t / 16 < n) { const X = c.width * (.15 + .7 * Math.random()), Y = c.height * (.12 + .35 * Math.random()), k = any(col); for (let i = 0; i < 54; i++) { const a = i / 54 * 6.283, s = 2 + Math.random() * 4; P.push([X, Y, Math.cos(a) * s, Math.sin(a) * s, 1, k]); } play("tick"); }
    P = P.filter(p => p[4] > .03); for (const p of P) { p[0] += p[2]; p[1] += p[3]; p[2] *= .97; p[3] = p[3] * .97 + .06; p[4] *= .965; x.globalAlpha = p[4]; x.fillStyle = p[5]; x.beginPath(); x.arc(p[0], p[1], 2.4, 0, 7); x.fill(); } t++;
    if (c.isConnected && (P.length || t < 20)) requestAnimationFrame(step); else c.remove();
  }; step();
}

/* ---------- the desk: written lines, one a day, no repeats for five weeks. {a} = your runs, {b} = theirs, {o} = the opponent ---------- */
const DN = {F: "Furnace Frank", P: "The Professor", S: "Coach Skip", D: "Dee", I: "The Intern", V: "Vinnie the Spoon"};
const close = m => m <= 3, rout = m => m >= 5, notSunday = (m, day) => utc(day).getUTCDay() !== 0, big = (m, day, a) => a >= 7, low = (m, day, a) => a < 7;      // some lines only fit some scores, or a week that isn't over
const WIN = [["F", "{O} GOT RUN OUT OF THE BUILDING! TURN THE LIGHTS OFF!", rout], ["P", "{a} to {b}. The margin is modest. The satisfaction should not be.", close], ["S", "Good clean ballgame. Now help {o} find the bus."], ["D", "I would put {o} on waivers tonight. No claims, either."], ["I", "{o} just texted asking if this counts. It counts."], ["V", "I heard {o} is blaming the scoreboard operator. You did not hear it from me."],
["F", "SOMEBODY CHECK ON {O}! ACTUALLY, DO NOT!"], ["P", "I ran the numbers on {o} today. I wish I had not."], ["S", "That is how you finish. {o} left early to beat traffic."], ["D", "{o} brought a lineup. You brought a memory. Different sports."], ["I", "I filed this one under “{o}, concerns.”"], ["V", "Three people already asked me for the box score. Two of them were {o}, hoping it changed."],
["F", "{a} RUNS! {O} CANNOT COUNT THAT HIGH!", rout], ["P", "History favors those who read it. {o} skimmed."], ["S", "You did the reading. It showed. {o} did not. That showed too."], ["D", "Cute effort from {o}. Really. Put it on the fridge."], ["I", "Do I send {o} the recap, or is that mean? I already sent it."], ["V", "Word is {o} wants a rematch. Word is also that tomorrow is a rematch.", notSunday],
["F", "I HAVE SEEN BATTING PRACTICE WITH MORE RESISTANCE THAN {O}!"], ["P", "A win is a win. {b} is also a number, I suppose, {o}."], ["S", "Ice your arm. {o} should ice everything else."], ["D", "{o} has been in this league how long? And still?"], ["I", "{o} asked for the answer key. I said it was called “the Record Book.”"], ["V", "{o} says it was a bad matchup. I agree. For {o}."],
["F", "PUT IT IN THE BOOKS AND PUT {O} IN THE CORNER!"], ["P", "I have updated my model. {o} has moved down in it."], ["S", "Win the inning, win the day. {o} won the parking lot."], ["D", "I am not saying {o} peaked. I am saying it was a while ago."], ["I", "That is one for you and a long drive home for {o}."], ["V", "You want to know what {o} said about you before the game? Ask me again after tomorrow."],
["F", "THAT IS A BEATING WITH A RECEIPT! {a} TO {b}!", rout], ["P", "One notes that {o} was present for these events and still missed them."], ["S", "Told {o} to study. {o} told me to relax."], ["D", "Give {o} the participation magnet."], ["I", "Final score is up. {o} has it muted."], ["V", "I would never tell {o} you laughed. I would tell everybody else, though."]];
const LOSE = [["F", "YOU LOST TO {O}! OUT LOUD! IN PUBLIC!"], ["P", "{b} to {a}. The record will show you attended."], ["S", "Shake hands with {o}. Look up while you do it."], ["D", "You let {o} have that? Generous. Weird, but generous."], ["I", "{o} asked me to print this one out. In color."], ["V", "{o} is not bragging. {o} is just calling people one at a time."],
["F", "THIS WAS YOUR OWN LEAGUE! YOU WERE THERE!"], ["P", "You were a witness to this history. An unreliable one."], ["S", "Run it off. Then go read the Record Book."], ["D", "I have dropped players for less, and they had injuries."], ["I", "On the bright side, {o} is having a great day."], ["V", "I told {o} you had a headache. You are welcome."],
["F", "{O} DID THAT TO YOU WITH A STRAIGHT FACE!"], ["P", "A small sample. I would still not show it to anyone."], ["S", "{o} wanted it more. {o} also knew more. That helps."], ["D", "That lineup of answers? Straight to the bench."], ["I", "Should I leave the lights on or do you want to sit in the dark?"], ["V", "People are saying nice things about {o}. I hate it too."],
["F", "I HAVE SEEN BETTER SWINGS AT A PIÑATA!"], ["P", "The archive is open all night. I merely mention it."], ["S", "Losing to {o} builds character. You must have plenty."], ["D", "You and that answer need to see other people."], ["I", "{o} said “good game.” It had a tone."], ["V", "Between us, {o} already changed the group chat name."],
["F", "{b} RUNS! TO {O}! CALL SOMEBODY!", rout], ["P", "I expected more. I have adjusted."], ["S", "Tomorrow, choke up and guess with a purpose."], ["D", "{o} did not even break a sweat. I checked."], ["I", "I saved you a seat next to the other people {o} beat."], ["V", "You did not lose. That is what I am telling people. They are not buying it."],
["F", "BURN THE TAPE! BURN THE BUILDING THE TAPE IS IN!", rout], ["P", "One could argue you were unlucky. One would need a grant."], ["S", "{o} came to play. You came."], ["D", "That was a keeper-deadline-at-midnight kind of effort."], ["I", "I put a little rain cloud next to your name. It felt right."], ["V", "{o} sent flowers. To me. To thank me for telling everyone."]];
const TIE = [["S", "A tie. Nobody bought a ticket for a tie."], ["P", "{a} to {b}. The universe declined to comment."], ["F", "A TIE?! GO BACK OUT THERE! BOTH OF YOU!"], ["D", "You two should get matching jackets."], ["I", "I wrote “to be continued.” Is that right? It felt unfinished."], ["V", "A tie. You know who loves a tie? Nobody I know."]];
const WAIT = [["F", "{a} ON THE BOARD! NOW {O} HAS TO LOOK AT IT ALL DAY!", big], ["P", "{a} runs, posted early. I do enjoy watching someone else sweat.", big], ["S", "Hit the showers. {o} still has to bat."], ["D", "I would not text {o} about it. I would let {o} find it.", big], ["I", "{o} is not done yet. Should I knock?"], ["V", "Word is {o} is studying. Nobody studies for {a}.", low],
["F", "SOMEBODY WAKE UP {O}! THERE IS A BALLGAME ON!"], ["P", "The lead is yours until it is not. Do savor it.", big], ["S", "You did your job. Now sit on your hands and look confident."], ["D", "{o} is stalling. I know stalling when I see it."], ["I", "I am refreshing the scoreboard so you do not have to. I am not okay."], ["V", "I got five bucks that says {o} waits until 11:58."],
["F", "{a}?! THAT IS NOT A SCORE, THAT IS A SHOE SIZE!", low], ["S", "Not much on the board. Hope {o} had a big lunch.", low], ["D", "I would open with an apology to your lineup. Then I would hope {o} forgets to play.", low]];
function desk(L, day, o, a, b) {
  const m = Math.abs(a - b), i0 = ((apart("2026-12-22", day) * 7 + 3) % L.length + L.length) % L.length; let k = 0; const l = () => L[(i0 + k) % L.length]; while (l()[2] && !l()[2](m, day, a)) k++;
  const [who, t] = l(), put = {"{o}": o, "{O}": o.toUpperCase(), "{a}": a, "{b}": b};
  return `<div class="g-desk"><img src="img/desk/${who}.jpg" alt=""><p><b>${DN[who]}</b>${esc(t.replace(/\{[oOab]\}/g, x => put[x]))}</p></div>`;
}
const verdict = (day, o, a, b) => desk(a > b ? WIN : a < b ? LOSE : TIE, day, o, a, b);

/* ---------- drawings ---------- */
const POS = {C: [50, 89], "1B": [79, 57], "2B": [66, 42], "3B": [21, 57], SS: [34, 42], LF: [16, 23], CF: [50, 12], RF: [84, 23], SP: [50, 61], RP: [86, 86]};
const spots = n => { let of = 0; return n.map(([p, ...r]) => [p === "OF" ? ["LF", "CF", "RF"][of++] : p, p, ...r]); };      // three outfielders, three places to stand
const FIELD = `<svg viewBox="0 0 100 92" preserveAspectRatio="none" aria-hidden="true"><path d="M50 90 0 40Q4 2 50 1 96 2 100 40Z" fill="#2c7a41"/><path d="M50 90 11 51Q18 24 50 23 82 24 89 51Z" fill="#348a4b"/><path d="M50 90 0 40Q4 2 50 1 96 2 100 40L96.5 38Q92 6 50 5 8 6 3.5 38Z" fill="#b9794a"/><path d="M50 88 19 57Q30 33 50 32 70 33 81 57Z" fill="#b9794a"/><path d="M50 82 27 59 50 38 73 59Z" fill="#3a9153"/><circle cx="50" cy="60" r="5" fill="#b9794a"/><circle cx="50" cy="86" r="6" fill="#b9794a"/><path d="M50 88 0 38M50 88 100 38" stroke="#fff" stroke-width=".5"/><g fill="#fff"><path d="M48.7 86h2.6v1.5L50 88.7l-1.3-1.2zM72 57.5l1.5 1.5L72 60.5 70.5 59zM28 57.5l1.5 1.5-1.5 1.5-1.5-1.5zM50 37l1.5 1.5L50 40l-1.5-1.5z"/></g></svg>`;
const man = (p, top, name, cls = "", delay = 0) => `<div class="g-pl ${cls}" style="left:${POS[p][0]}%;top:${POS[p][1]}%${delay ? `;animation-delay:${delay}s` : ""}"><small>${top}</small>${name}</div>`;
const BALL = (on = 1) => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="${on ? "#f7f0dd" : "#274469"}"/>${on ? '<path d="M6 5q4 7 0 14M18 5q-4 7 0 14" fill="none" stroke="#d2503c" stroke-width="1.6"/>' : ""}</svg>`;
const RAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12a10 9 0 0 1 20 0q-2.5-2-5 0-2.5-2-5 0-2.5-2-5 0-2.5-2-5 0z" fill="#6db7ff"/><path d="M12 11v8a2 2 0 0 1-4 0" fill="none" stroke="#f7f0dd" stroke-width="2"/></svg>';
// the crowd: rows of heads in three decks, drawn once
const CROWD = (() => { const r = rng(12), c = ["#f2a516", "#d2503c", "#dfe6ef", "#7f95b3", "#3f618f", "#2b4870", "#c7b58d"]; let o = ""; for (let k = 0; k < 11; k++) { const y = 250 + k * 17 + (k > 4 ? 18 : 0); for (let x = 6 + (k % 2) * 8; x < 1200; x += 17) { const cv = Math.pow((x - 600) / 600, 2) * 46; if (r() < .9) o += `<circle cx="${(x + r() * 5).toFixed(0)}" cy="${(y - cv + r() * 3).toFixed(0)}" r="5.5" fill="${c[Math.floor(r() * c.length)]}"/>`; } } return o; })();
// the ballpark, with one light tower lit for each inning played. `p` keeps the ids apart when two are on one page
const SCENE = (lit, p) => `<defs><linearGradient id="${p}sk" x2="0" y2="1"><stop stop-color="#050f22"/><stop offset=".6" stop-color="#183f6e"/><stop offset="1" stop-color="#c5713e"/></linearGradient><linearGradient id="${p}bm" x2="0" y2="1"><stop stop-color="#fff0b8" stop-opacity=".5"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient><radialGradient id="${p}gl"><stop stop-color="#fff6d0" stop-opacity=".9"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient></defs>
 <rect width="1200" height="640" fill="url(#${p}sk)"/><g fill="#dfe9f7">${Array.from({length: 46}, (_, i) => `<circle cx="${(i * 263) % 1200}" cy="${(i * 71) % 190}" r="${i % 5 ? 1.1 : 2}"/>`).join("")}</g><circle cx="905" cy="74" r="30" fill="#f7f0dd"/><circle cx="893" cy="68" r="27" fill="#0a1b36"/>
 <path d="M0 236h60v-40h44v26h36v-60h50v74h50v-34h70v34h60v-54h36v54h90v-30h60v30h100v-70h40v-20h22v90h70v-44h60v44h80v-60h52v60h60v-30h70v30h50v120H0z" fill="#0d2342"/><g fill="#f2c35c">${Array.from({length: 38}, (_, i) => `<rect x="${(i * 97) % 1180 + 8}" y="${206 + (i * 13) % 30}" width="4" height="6" opacity="${i % 3 ? .35 : .9}"/>`).join("")}</g>
 <path d="M0 214q600 92 1200 0v250H0z" fill="#10294c"/>${CROWD}<path d="M0 290q600 92 1200 0v14q-600 92-1200 0z" fill="#0a1a33"/><path d="M0 398q600 84 1200 0v52q-600 40-1200 0z" fill="#174f2c"/><path d="M0 398q600 84 1200 0v6q-600 84-1200 0z" fill="#f2a516"/>
 <path d="M0 430q600 60 1200 0v210H0z" fill="#2c7a41"/><g fill="#348a4b">${[0, 2, 4, 6, 8].map(i => `<path d="M${i * 130} 640 ${330 + i * 66} 462h64L${i * 130 + 130} 640z"/>`).join("")}</g><path d="M180 640q420-190 840 0z" fill="#b9794a"/><path d="M345 640q255-118 510 0z" fill="#3a9153"/><path d="M600 640 90 455M600 640l510-185" stroke="#fff" stroke-width="3"/>
 ${[70, 330, 870, 1130].map((x, i) => { const on = i < lit; return `<path d="M${x - 5} 120h10v190h-10z" fill="#071529"/><path d="M${x - 48} 34h96v84h-96z" fill="#071529"/>${on ? `<path d="M${x - 48} 80 ${x - 250 + (i > 1 ? -160 : 160)} 640h420L${x + 48} 80z" fill="url(#${p}bm)"/><circle cx="${x}" cy="76" r="120" fill="url(#${p}gl)" opacity=".55"/>` : ""}${Array.from({length: 12}, (_, k) => `<circle cx="${x - 34 + (k % 4) * 22.6}" cy="${50 + Math.floor(k / 4) * 26}" r="9" fill="${on ? "#fffbe6" : "#33496b"}"/>`).join("")}`; }).join("")}`;
const PARK = lit => `<svg viewBox="0 0 1200 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENE(lit, "gp")}</svg>`;
// how an inning ended: how far the ball went is how many runs it scored
const HIT = [["Struck out"], ["RBI single", "M600 520Q560 420 470 432", 470, 432], ["Two-run double", "M600 520Q700 250 905 408", 905, 408], ["Three-run homer", "M600 520Q700 -20 960 268", 960, 268], ["Grand slam!", "M600 520Q560 -210 330 150", 330, 150]];
const hit = (r, sub) => { const [w, p, x, y] = HIT[r]; return `<div class="g-hit"><svg viewBox="0 130 1200 430" aria-hidden="true">${SCENE(r, "gh")}${r ? `<path class="g-trail" pathLength="1" d="${p}" fill="none" stroke="#f7f0dd" stroke-width="5" opacity=".75"/><circle cx="${x}" cy="${y}" r="${r > 2 ? 13 : 10}" fill="#fff" stroke="#d2503c" stroke-width="2.5"/>` : '<text x="600" y="420" text-anchor="middle" font-family="Alfa Slab One" font-size="190" fill="#d2503c" stroke="#f7f0dd" stroke-width="6">K</text>'}</svg><div class="g-cap"><b>${w}</b><span>${sub}</span></div></div>`; };
const SIL = t => `<svg viewBox="0 0 90 120" aria-hidden="true"><g fill="#10203a"><path d="M27 35q0-20 19-20t19 19l12 3-1 4H28z"/><path d="M29 41h32q0 24-16 24T29 41z"/><path d="M4 120q0-42 26-48l15 10 15-10q26 6 26 48z"/><path d="M72 78 88 8l7 2-15 74z"/></g><text x="45" y="112" text-anchor="middle" font-family="Alfa Slab One" font-size="34" fill="#f2a516">${t}</text></svg>`;
const ICO = {higher: '<path d="M12 40V22h9v18M27 40V9h9v31" fill="#f2a516"/><path d="m27 9 4.5-6L36 9" fill="#f7f0dd"/>', minefield: '<circle cx="24" cy="27" r="13" fill="#d2503c"/><path d="M24 7v8M8 27H4M44 27h-4M12 14l4 4M36 14l-4 4" stroke="#f7f0dd" stroke-width="4"/>', steal: '<path d="M6 36h16l4-7h8l8 7v5H6z" fill="#f7f0dd"/><path d="M8 14h13M4 22h13" stroke="#f2a516" stroke-width="4"/>', rank: '<path d="M5 41V27h12v14M18 41V11h12v30M31 41V20h12v21" fill="#f2a516"/><path d="M22 17h3v10" fill="none" stroke="#10203a" stroke-width="3"/>', names: '<rect x="7" y="6" width="34" height="36" rx="4" fill="#f7f0dd"/><path d="M13 16h22M13 24h22M13 32h12" stroke="#10203a" stroke-width="3"/>'};
const ico = k => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICO[k]}</svg>`;

/* ---------- shared parts ---------- */
const DEF = {mystery: ["Mystery Player", "Mystery"], connections: ["Connections", "Connect"], three: ["Today's 3", "Today's 3"], detective: ["Trade Detective", "Trade"], nine: ["Whose Nine?", "Lineup"]};
// Draws a page. What the person was on keeps the focus, so a redraw never throws a keyboard or a screen reader back to the top.
function paint(html) {
  const el = root(); if (!el) return; const a = document.activeElement, mine = a && a !== el && el.contains(a), key = mine && (a.id ? "#" + CSS.escape(a.id) : a.dataset.gr ? `[data-gr="${CSS.escape(a.dataset.gr)}"]` : null);
  const typed = mine && a.id === "gin" ? a.value : ""; el.innerHTML = html; if (!mine) return;
  const b = key && el.querySelector(key), t = b && !b.disabled ? b : el.querySelector("[data-next]"); if (typed && b) b.value = typed; if (t) t.focus({preventScroll: true});
}
const stakes = n => `<span class="g-stake" role="img" aria-label="${pl(n, "run")} up for grabs"><span>Up for grabs</span>${[0, 1, 2, 3].map(i => BALL(i < n)).join("")}</span>`;
const shell = (title, how, body, right = "") => paint(`<section class="g-game"><div class="g-top"><a class="g-back" href="${link("")}">← Game Room</a>${right}</div><h2>${title}</h2>${how ? `<p class="g-how">${how}</p>` : '<div style="height:10px"></div>'}${body}</section>`);
const msg = t => `<div class="g-msg" id="gm" role="status">${t}</div>`;
const shareBtn = t => `<button type="button" class="g-btn g-alt" data-gr="share" data-t="${esc(t)}">Share</button>`;
const claim = t => `<div class="g-panel"><p class="g-qt">${t}</p><button type="button" class="g-btn" data-my="open">Claim your team to play</button></div>`;
const trouble = t => paint(`<section class="g-game"><div class="g-top"><a class="g-back" href="#game-room">← Game Room</a></div><p class="g-qt" role="status">${esc(t)}</p><button type="button" class="g-btn" data-gr="retry">Try again</button></section>`);
// Type a name, pick from up to six. `list` is [name, how it is matched, weight]
const ac = ph => `<div class="g-ac" id="gac"><input id="gin" type="text" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${esc(ph)}" aria-label="${esc(ph)}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="gul"><ul id="gul" role="listbox" aria-label="Players" hidden></ul></div>`;
function wireAc(list, pick) {
  const inp = $("#gin"), ul = $("#gul"); if (!inp) return; let hits = [], on = 0;
  const draw = () => { ul.hidden = !hits.length; inp.setAttribute("aria-expanded", String(!!hits.length)); if (hits.length) inp.setAttribute("aria-activedescendant", "go" + on); else inp.removeAttribute("aria-activedescendant"); ul.innerHTML = hits.map((h, i) => `<li role="option" id="go${i}" aria-selected="${i === on}" class="${i === on ? "g-on" : ""}" data-i="${i}">${esc(h[0])}</li>`).join(""); };
  const first = (x, v) => x[1].split(" ").some(w => w.startsWith(v)) || x[1].startsWith(v), take = i => { const n = hits[i][0]; hits = []; inp.value = ""; draw(); pick(n); };
  inp.addEventListener("input", () => { const v = plain(inp.value); hits = v.length < 2 ? [] : list.filter(x => x[1].includes(v)).sort((a, b) => first(b, v) - first(a, v) || b[2] - a[2] || (a[0] < b[0] ? -1 : 1)).slice(0, 6); on = 0; draw(); });
  inp.addEventListener("keydown", e => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (hits.length) { on = (on + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); } e.preventDefault(); } else if (e.key === "Enter") { e.preventDefault(); if (hits[on]) take(on); } else if (e.key === "Escape") { hits = []; draw(); } });
  ul.addEventListener("pointerdown", e => { if (e.target.closest("li")) e.preventDefault(); });      // keep the keyboard up while the list is tapped or scrolled
  ul.addEventListener("click", e => { const li = e.target.closest("li"); if (li) take(+li.dataset.i); });
}

/* ---------- the room ---------- */
const RULES = `<details class="g-rules"><summary>How it works</summary><ul>
 <li>Everybody gets the same four innings. New ones come up at midnight Central. Each inning is worth up to 4 runs.</li>
 <li>You play one manager all week, Monday to Sunday. Whoever scores more runs that week wins it, so one bad day never sinks you.</li>
 <li>You see your opponent's inning once you have played yours.</li>
 <li>In Today's 3 you hide the 2: the question you pick is worth 2 runs to your opponent and the other two are worth 1. Your opponent does the same to you.</li>
 <li>Only the day itself counts. If you have started by midnight, you have until 12:30 to finish. Older days stay open for fun.</li>
 <li>Standings go by record, then total runs, then grand slams (4-run innings). Best record on Draft Night is the Trivia Champion.</li>
 <li>One inning a day keeps a streak going. A missed day uses up a rain delay. You start with two, and every seven days you play earns one back.</li>
 <li>The Sunday Grid, The Perfect Season and the quick games are on the side. They don't count in the standings.</li>
 <li>Every question and answer comes from the hub's own records, through the 2026 season.</li></ul></details>`;
const QUICK = () => [["higher", "Higher or Lower", "Which season was bigger?", "in a row"], ["minefield", "Minefield", "Bank it before you hit a mine", "points"], ["steal", "Steal or Bust", "60 seconds of real draft picks", "right"], ["names", "Name 'Em All", "League lists against the clock", "named"], ...(RANK ? [["rank", "Rank 'Em", "Put five in order", "perfect in a row"]] : [])];
const bothIn = R => !!R.op && R.op.done === 4 && R.me.done === 4, counted = R => R.me.done - R.me.late.length;
function headline(R) {
  const {me, op, over, season: S} = R, n = me.done, k = counted(R), o = op && op.team, a = me.n, b = op ? op.n : 0, seen = op ? Object.keys(op.runs).length : 0, left = op ? 4 - op.done : 0;
  const warm = S && R.day < S.start ? ` <span class="g-soft2">Warm-up day: the season starts ${long(S.start)}.</span>` : "";
  if (R.phase === "past" && !k) return n === 4 ? `${pl(sum(Object.values(me.runs).map(x => x.n)), "run")}, for fun. This day was already over.` : n ? `Through ${n}, for fun. This day was already over, so it doesn't count.` : "This day is over. You can still play it, it just won't count.";
  if (!op) return n === 4 ? `${pl(a, "run")}. Nobody to beat today.` : `Practice day, nobody to beat. Up to 4 runs an inning.`;
  if (over || bothIn(R)) return (over && !op.done ? `<b>${o} never showed up. ${a ? `You win ${a}-0.` : "It ends 0-0."}</b>` : a > b ? `<b>Ballgame. You beat ${o} ${a}-${b}.</b>` : a < b ? `<b>${o} takes it, ${b}-${a}.</b>` : `<b>Tied at ${a}. Nobody is happy.</b>`) + warm;
  if (n === 4) return `<b>You're in the clubhouse with ${a}.</b> ${left === 4 ? `${o} hasn't batted yet.` : `${o} has ${b} with ${pl(left, "inning")} left.`}` + warm;
  if (n) return `Through ${n}: ` + (seen === n ? `you ${a}, ${o} ${b}.` : seen ? `you ${a}, ${o} ${b} with ${pl(n - seen, "inning")} still to match.` : `you have ${a}. ${o} hasn't batted in ${n === 1 ? "that one" : "those"} yet.`) + warm;
  return (left === 4 ? "Four innings, about eight minutes, up to 4 runs each." : left ? `${o} is through ${op.done}. Each inning shows up once you've played yours.` : `${o} is already done for the day. Each inning shows up once you've played yours.`) + warm;
}
const tileN = x => `${x.n}${x.maybe ? '<sup aria-label="or one more">+</sup>' : ""}`;
function room() {
  const R = D.room[at.date || ""], G = R.inn, me = R.me, op = R.op, S = R.season, nx = me && G && G.find(g => !me.runs[g]), o = op && op.team, champ = S && S.champ, last = !at.date && R.last, W = R.wk;
  const flip = D.flip && D.flip.day === R.day ? D.flip.game : null; D.flip = null;
  const final = me && op && counted(R) && (R.over || bothIn(R)), tot = me && !counted(R) && me.done ? sum(Object.values(me.runs).map(x => x.n)) : me ? me.n : 0;
  const mineT = g => { const r = me.runs[g], late = me.late.includes(g); return r ? `<a class="g-tile ${g === flip ? "g-new" : ""} ${late ? "g-late" : ""}" href="${link(g)}" aria-label="${DEF[g][0]}: ${pl(r.n, "run")}${late ? ", played late" : ""}">${tileN(r)}</a>` : `<a class="g-tile ${g === nx ? "g-now" : "g-e"}" href="${link(g)}" aria-label="Play ${DEF[g][0]}">${g === nx ? "▶" : "·"}</a>`; };
  const grid = !G ? "" : `<div class="g-ls"><span></span>${G.map(g => `<span class="g-hd">${DEF[g][1]}</span>`).join("")}<span class="g-hd">Runs</span>
   <div class="g-who">${me ? pic(me.team) : ""}<span>${me ? me.team : "You"}</span></div>${G.map(g => me ? mineT(g) : '<div class="g-tile g-e">·</div>').join("")}<div class="g-tile g-tot">${tot}</div>
   ${op || !me ? `<div class="g-who">${op ? pic(o) : ""}<span>${op ? o : "Rival"}</span></div>${G.map(g => op && op.runs[g] ? `<div class="g-tile">${tileN(op.runs[g])}</div>` : '<div class="g-tile g-e">·</div>').join("")}<div class="g-tile g-tot">${op ? op.n : 0}</div>` : ""}</div>`;
  const box = me && G ? `S&F Game Room, ${short(R.day)}\n${me.team}: ${G.map(g => me.runs[g] ? me.runs[g].n : "-").join(" ")} = ${tot}${op && op.done ? `\n${o}: ${G.map(g => op.runs[g] ? op.runs[g].n : "?").join(" ")} = ${op.n}` : op ? `\n${o} hasn't batted yet.` : ""}` : "";
  const msgs = !G ? `<p><b>No daily game right now.</b> The quick games below are always open.</p>` : !me ? `<p>Everybody plays the same four innings, against a different manager each week.</p><button type="button" class="g-btn" data-my="open">Claim your team to play</button>`
    : `<p>${headline(R)}</p>${nx ? `<a class="g-btn" href="${link(nx)}" data-next>${me.done ? `Next: ${DEF[nx][0]}` : "Play ball"}</a>` : me.late.length ? "" : shareBtn(box)}`;
  const chips = [me && R.streak && R.streak.n ? `<span>${BALL()}${R.streak.n}-day streak</span><span>${RAIN}${pl(R.streak.rain, "rain delay")} left</span>` : "", W && op && !at.date ? `<a href="#game-room-standings">This week: you ${W.me}, ${o} ${W.op}</a>` : ""].join("");
  const under = final ? verdict(R.day, o, me.n, op.n) : me && op && me.done === 4 && !me.late.length ? desk(WAIT, R.day, o, me.n, op.n) : last ? `<p class="g-last">${last.op === last.me ? `Last time out: ${last.me}-${last.op} against ${last.opp}.` : last.me > last.op ? `Last time out: you beat ${last.opp} ${last.me}-${last.op}.` : `Last time out: ${last.opp} beat you ${last.op}-${last.me}.`} <span>${long(last.day)}</span></p>${verdict(last.day, last.opp, last.me, last.op)}` : "";
  const prev = R.day > R.first ? addDays(R.day, -1) : null, next = R.day < R.today ? addDays(R.day, 1) : null, dayLink = (d, t, l) => d ? `<a href="#game-room${d === R.today ? "" : "-" + d}" aria-label="${l}">${t}</a>` : `<span aria-hidden="true">${t}</span>`;
  const Gd = R.grid, how = Gd && Gd.n >= 9 ? `Your score: ${Gd.score}.` : Gd && Gd.n ? `${Gd.score} points so far, ${guesses(9 - Gd.n)} left.` : "";
  paint(`<div class="g-bar"><div class="g-wrap"><h1>The Game Room</h1><button type="button" class="g-snd" data-gr="snd" aria-pressed="${snd}">Sound ${snd ? "on" : "off"}</button></div></div>
  <div id="gpk" class="g-wrap g-pk"></div>
  ${champ ? `<div class="g-champ"><div class="g-wrap">${champ.map(m => pic(m, 64)).join("")}<div><h2>${and(champ)}</h2><p>${champ.length > 1 ? "Trivia Champions" : "Trivia Champion"}, ${S.end.slice(0, 4)}. <a href="#game-room-standings">Final standings</a></p></div></div></div>` : ""}
  <section class="g-park">${PARK(me ? me.done : 0)}<div class="g-wrap">${R.grace && !at.date ? `<p class="g-last g-grace">Yesterday's game is still open until 12:30. <a href="#game-room-${R.grace}">Finish it</a></p>` : ""}<div class="g-board"><h2>${me && op ? `${me.team} vs. ${o}` : me ? me.team : "Today's game"}</h2>
   <div class="g-dayr">${dayLink(prev, "‹", "Previous day")}<span>${long(R.day)}</span>${dayLink(next, "›", "Next day")}</div>${grid}<div class="g-bmsg">${msgs}</div></div>
   ${under}${chips ? `<div class="g-strk">${chips}</div>` : ""}</div></section>
  <section class="g-shelf"><div class="g-wrap g-duo"><div class="g-big-card g-g"><div class="g-field" style="width:100%;max-width:none;margin:0;aspect-ratio:1.7">${FIELD}${[["CF", "Trout", "2013"], ["SS", "Witt Jr.", "2024"], ["1B", "Pujols", "2010"], ["LF", "?", "OF"], ["RF", "?", "OF"], ["SP", "?", "SP"]].map(p => man(p[0], p[2], p[1], p[1] === "?" ? "g-q" : "")).join("")}</div><div class="g-in"><h2>The Perfect Season</h2><p class="g-lead">Spin for a real S&amp;F team, keep one player, fill ten spots. Then your ten play a 22-week schedule. Go 22-0.</p><div class="g-row"><a class="g-btn" href="#game-room-perfect">Spin</a>${bestOf("perfect") ? `<b>Your best: ${bestOf("perfect")}-${22 - bestOf("perfect")}</b>` : ""}</div></div></div>
  ${Gd ? `<div class="g-big-card"><div class="g-peek"><div class="g-gd" aria-hidden="true"><span></span>${Gd.c.map(c => `<span class="g-h">${esc(c)}</span>`).join("")}${Gd.r.map((m, i) => `<span class="g-h g-rh">${pic(m, 40)}</span>${[0, 1, 2].map(j => { const f = Gd.f[i + "" + j]; return `<span class="g-cell ${f ? "g-ok" : ""}">${f ? esc(f[0]) : "+"}</span>`; }).join("")}`).join("")}</div></div><div class="g-in"><h2>Sunday Grid</h2><p class="g-lead">Nine squares, nine guesses, one new grid every Sunday. The more forgotten the player, the more he scores.</p><div class="g-row"><a class="g-btn" href="#game-room-grid">${Gd.n >= 9 ? "See the scores" : Gd.n ? "Back to the grid" : "Open the grid"}</a>${how ? `<b>${how}</b>` : ""}</div></div></div>` : ""}</div></section>
  <section class="g-shelf g-dk"><div class="g-wrap"><h2>Kill time</h2><div class="g-cards">${QUICK().map(c => `<a href="#game-room-${c[0]}">${ico(c[0])}<b>${c[1]}</b><small>${c[2]}</small>${bestOf(c[0]) ? `<span class="g-best">Best: ${bestOf(c[0])} ${c[3]}</span>` : ""}</a>`).join("")}</div>
  <div class="g-links"><a class="g-btn g-alt" href="#game-room-standings">Standings</a>${signed() ? `<a class="g-btn g-alt" href="#game-room-days">Past days</a><a class="g-btn g-alt" href="#game-room-numbers">Your numbers</a>` : ""}</div>${RULES}</div></section>`);
  const pk = $("#gpk"); if (window.pickemCard && !at.date) Promise.resolve(window.pickemCard(pk)).catch(() => {});
  // a win gets fireworks once: at the final out, or the next time the room is opened
  const won = final && !at.date ? [R.day, me.n - op.n] : last ? [last.day, last.me - last.op] : null;
  if (won && store("hub.gr.seen") !== ME + won[0]) { store("hub.gr.seen", ME + won[0]); if (won[1] > 0) setTimeout(() => { if (root()) { fireworks(9); play("charge"); } }, 700); else if (won[1] < 0) play("k"); }
}

/* ---------- the daily innings: the server holds the game, this draws what it sends ---------- */
const cur = () => D.play[at.day + at.page], DAILY = Object.keys(DEF);
function keep(a) { if (a.v.live) a.v.live.until = performance.now() + a.v.live.left; D.play[a.day + a.game] = a; return a; }
async function loadDaily() {
  if (!signed()) return true;
  const mine = nav, day = await theDay(); if (mine !== nav) return false; at.day = day;
  const inn = (D.room[at.date || ""] || {}).inn; if (inn && !inn.includes(at.page) && DAILY.includes(at.page)) at.page = inn[3];      // the fourth inning takes turns
  let a; try { a = await ask("gr_play", {day, game: at.page}); }
  catch (e) { if (!/isn't part/.test(e.message)) throw e; if (mine !== nav) return false; at.page = at.page === "nine" ? "detective" : "nine"; a = await ask("gr_play", {day, game: at.page}); }
  if (mine !== nav) return false;
  const old = cur(); if (old && old.rev === a.rev && old.phase === a.phase && JSON.stringify([old.r, old.op]) === JSON.stringify([a.r, a.op])) return false;
  keep(a); return true;
}
// One move. `after` runs on the answer; without it the page is just redrawn.
async function move(mv, after) {
  if (busy) return; const old = cur(), mine = nav; if (!old) return;
  if (!at.date && !current(D.room[""])) { reopen(); return; }      // the day turned over while this page sat open
  busy = true; note = ""; root().classList.add("g-busy");
  let a, err; try { a = await ask("gr_play", {day: old.day, game: old.game, rev: old.rev, mv}); } catch (e) { err = e.message; }
  busy = false; const el = root(); if (el) el.classList.remove("g-busy");
  if (a) {
    keep(a); if (a.no) note = a.no; else if (a.stale && !a.tries) note = "You have this game open somewhere else too, so here is where it stands.";
    if (a.r && !old.r) finished(a);
  } else note = err;
  if (mine !== nav || !el) return;
  if (a && after) after(a, old); else redraw();
}
// An inning is in the books: put it on the board now, so the room is right the moment it opens
function finished(a) {
  D.flip = {day: a.day, game: a.game}; D.table = null;
  for (const R of new Set([D.room[""], D.room[a.day]])) if (R && R.day === a.day && R.me && !R.me.runs[a.game]) {
    R.me.runs[a.game] = a.r; R.me.done++; if (a.late) R.me.late.push(a.game); else R.me.n += a.r.n;
    if (R.op && a.op && a.op.state === "in" && !R.op.runs[a.game]) { R.op.runs[a.game] = {n: a.op.n, ...(a.op.maybe ? {maybe: 1} : {})}; R.op.n += a.op.n; }
  }
  D.when = {};      // and fetch the real one when it does
  play(a.r.n === 0 ? "k" : a.r.n === 4 ? "charge" : "crack"); if (a.r.n === 4) fireworks(4);
}
const lateNote = a => a.phase === "past" && !a.r ? '<p class="g-hint">This day is over, so nothing here counts. Play it for fun.</p>' : "";
// the end of an inning: how far the ball went, what the opponent did with it, and the way to the next one
function endCard(a, body, marks) {
  const i = a.inn.indexOf(a.game), nth = ord(i + 1), o = a.opp, nx = a.inn.find(g => !a.runs[g]), P = a.op;
  const sub = a.late ? "This day was already over, so it doesn't count" : !P ? "Practice day, nobody to beat" : P.state === "in" ? `${o} put up ${P.n} in the ${nth}` : P.state === "out" ? `${o} never showed up` : `${o} hasn't batted in the ${nth} yet`;
  const more = a.r.maybe ? `<p class="g-hint">${o} hasn't hidden the 2 yet. If it was on one you got right, this turns into ${a.r.n + 1}.</p>` : "";
  shell(DEF[a.game][0], "", `${hit(a.r.n, sub)}${more}${body}<div class="g-row g-next">${nx ? `<a class="g-btn" href="${link(nx)}" data-next>Next: ${DEF[nx][0]}</a>` : `<a class="g-btn" href="${link("")}" data-next>${a.late || !P ? "Back to the board" : "See the board"}</a>`}${shareBtn(`S&F ${DEF[a.game][0]}, ${short(a.day)}: ${a.r.n} of 4\n${marks}`)}</div>`);
  if (at.over !== a.day + a.game) { at.over = a.day + a.game; if (root().getBoundingClientRect().top < 0) toTop(); }
}

/* ---------- Mystery Player ---------- */
function mystery() {
  const a = cur(), v = a.v;
  if (a.r) {
    const {n, f} = v.ans, [pos, y0, y1, mgrs, titles, trades, value, hof, best] = f;
    return endCard(a, `<div class="g-case"><div class="g-sil">${SIL(pos)}</div><div class="g-who1"><h3>${esc(n)}</h3><p>${y0 === y1 ? y0 : `${y0} to ${y1}`}. ${pl(titles, "title")}, traded ${pl(trades, "time")}, ${value} career S&amp;F value.${hof ? " S&amp;F Hall of Famer." : ""} Best season: ${best[2]} for ${esc(best[1])} in ${best[0]}.</p><div class="g-row">${mgrs.map(m => pic(m, 38)).join("")}</div></div></div>`, v.rows.map(r => r.n === n ? "🟩" : "⬜").join(""));
  }
  const known = x => `<span class="g-k">${x}</span>`, posK = v.rows.find(r => r.c[0][1] === 0), notPos = [...new Set(v.rows.map(r => r.c[0][0]))];
  // what the guesses have proved so far
  const span = (k, floor) => {
    let lo = floor === undefined ? null : floor - 1, hi = null; for (const r of v.rows) { const [n, dir] = r.c[k]; if (!dir) return known(n); if (dir > 0) lo = lo === null ? n : Math.max(lo, n); else hi = hi === null ? n : Math.min(hi, n); }
    return lo !== null && hi !== null ? hi - lo === 2 ? known(lo + 1) : `${lo + 1} to ${hi - 1}` : lo !== null && lo !== floor - 1 ? `over ${lo}` : hi !== null ? `under ${hi}` : "?";
  };
  const yes = new Set(), no = new Set(); v.rows.forEach(r => r.m.forEach(([m, x]) => (x ? yes : no).add(m))); if (v.had && yes.size === v.had) MG.forEach(m => { if (!yes.has(m)) no.add(m); });
  const gone = [...yes].filter(m => !MG.includes(m)), arrow = d => d > 0 ? ' ↑<span class="g-sr"> higher</span>' : d < 0 ? ' ↓<span class="g-sr"> lower</span>' : "";
  shell("Mystery Player", `Name the S&amp;F regular. Each guess fills in the file. ${F.mystery.length} players are in the pool, all with five or more S&amp;F seasons.`,
    `${lateNote(a)}<div class="g-case"><div class="g-sil">${SIL("?")}</div><div class="g-facts"><div><small>Position</small>${posK ? known(posK.c[0][0]) : notPos.length ? `not ${notPos.join(", ")}` : "?"}</div><div><small>First S&amp;F year</small>${span(1)}</div><div><small>Last S&amp;F year</small>${span(2)}</div><div><small>Titles</small>${span(3, 0)}</div><div><small>Times traded</small>${span(4, 0)}</div><div><small>Career value</small>${span(5)}</div></div>
    <div class="g-faces">${MG.map(m => `<div class="${yes.has(m) ? "g-yes" : no.has(m) ? "g-no" : "g-un"}">${pic(m)}${m}<span class="g-sr">${yes.has(m) ? " had him" : no.has(m) ? " never had him" : " unknown"}</span></div>`).join("")}</div>${v.had ? `<p class="g-sm g-wide">${pl(v.had, "manager")} had him${gone.length ? `. Former: ${esc(gone.join(", "))}.` : ", counting former ones."} Lit faces are confirmed, faded ones are ruled out.</p>` : ""}</div>
    ${ac("Type a player")}${msg(note ? esc(note) : `Guess ${v.rows.length + 1} of 8`)}
    ${v.best ? `<div class="g-hint"><b>Scouting report:</b> his best S&amp;F season was worth ${v.best[0]}, for ${esc(v.best[1])}.</div>` : ""}${v.ini ? `<div class="g-hint"><b>Initials:</b> ${esc(v.ini[0])} That best season was ${v.ini[1]}.</div>` : ""}
    <div class="g-gs">${v.rows.map((r, i) => { const shared = r.m.filter(x => x[1]).length; return `<div class="g-gu ${i === v.rows.length - 1 && at.fresh === r.n ? "g-in" : ""}"><h3>${esc(r.n)} <span>${shared} shared ${shared === 1 ? "manager" : "managers"}</span></h3><div class="g-gt">${["Pos", "First", "Last", "Titles", "Trades", "Value"].map((l, k) => { const [x, dir, near] = r.c[k]; return `<div class="${dir === 0 ? "g-g" : near ? "g-y" : ""}"><small>${l}</small>${dir === 0 ? "✓ " : near ? "≈ " : ""}${x}${arrow(dir)}</div>`; }).join("")}</div></div>`; }).reverse().join("")}</div>`, stakes(v.stake));
  at.fresh = null; const had = new Set(v.rows.map(r => r.n));
  wireAc(F.mystery.filter(n => !had.has(n)).map(n => [n, plain(n), 0]), g => move({g}, x => { at.fresh = g; if (!x.r && !x.no) play("tick"); redraw(); if (innerWidth > 700) $("#gin")?.focus(); }));
}

/* ---------- Connections ---------- */
let cx = {key: "", order: [], sel: [], pop: -1};
const SQ = ["🟨", "🟩", "🟦", "🟪"], bar = (i, g, c = "") => `<div class="g-sv g-c${i} ${c}"><b>${esc(g[0])}</b>${esc(g[1].join(", "))}</div>`;
function connections() {
  const a = cur(), v = a.v, key = a.day; if (cx.key !== key) cx = {key, order: [], sel: [], pop: -1};
  if (a.r) {
    const {all, d, cd, log} = v, fits = Object.entries(cd).map(([n, g]) => { const own = all.findIndex(z => z[1].includes(n)); return `${esc(n)} also fit “${g.filter(i => i !== own).map(i => esc(all[i][0])).join("” and “")}”`; });
    return endCard(a, `${d.map(i => bar(i, all[i])).join("")}${[0, 1, 2, 3].filter(i => !d.includes(i)).map(i => bar(i, all[i], "g-missed")).join("")}<div class="g-hint">${fits.length ? `<b>The decoys.</b> ${fits.join(". ")}.` : "No decoys on this board."}</div>`, log.map(l => [...l].map(i => SQ[i]).join("")).join("\n"));
  }
  if (cx.order.length !== v.names.length) { cx.order = cx.order.length ? cx.order.filter(n => v.names.includes(n)) : v.names; cx.sel = cx.sel.filter(n => v.names.includes(n)); }
  shell("Connections", `Four groups of four. ${v.nd ? `${v.nd} of these 16 ${v.nd === 1 ? "fits" : "fit"} more than one group, but only one split works.` : "No tricks today: every name fits just one group."} Stuck? Reveal a group's name for a run.`,
    `${lateNote(a)}${v.done.map(g => bar(g[0], [g[1], g[2]], g[0] === cx.pop ? "g-pop" : "")).join("")}${v.hints.map(h => `<div class="g-hint"><b>One group is:</b> ${esc(h)}</div>`).join("")}<div class="g-cx" id="gcx">${cx.order.map((n, i) => `<button type="button" data-gr="cx ${i}" aria-pressed="${cx.sel.includes(n)}">${esc(n)}</button>`).join("")}</div>${msg(esc(note))}
    <div class="g-row"><button type="button" class="g-btn" id="gsub" data-gr="cxgo" ${cx.sel.length === 4 ? "" : "disabled"}>Submit</button><button type="button" class="g-btn g-alt" data-gr="cxmix">Shuffle</button><button type="button" class="g-btn g-alt" data-gr="cxoff">Clear</button>${v.can ? '<button type="button" class="g-btn g-alt" data-gr="cxhint">Name a group (1 run)</button>' : ""}</div>`, stakes(v.stake)); cx.pop = -1;
}
const cxSay = a => {
  if (a.say === "yes") { const d = a.v.done || []; cx.pop = d.length ? d[d.length - 1][0] : -1; cx.sel = []; if (!a.r) play("ok"); }
  if (a.say === "one" || a.say === "no") { note = a.say === "one" ? "One away." : "Not a group."; if (!a.r) play("no"); }
  redraw(); if (!a.r && (a.say === "one" || a.say === "no")) $("#gcx").classList.add("g-shake");
};

/* ---------- Today's 3, with defense ---------- */
let q3 = {key: "", pick: null, shown: null};
const right3 = p => p.mine === p.a, worth = p => p.w || 1;
function options(o, cls = () => "", off = false) { const faces = o.every(m => MG.includes(m)); return `<div class="g-opts">${o.map((x, k) => `<button type="button" data-gr="ans ${k}" class="${cls(k)}" ${off ? "disabled" : ""}>${faces ? pic(x) : ""}${esc(x)}</button>`).join("")}</div>`; }
function three() {
  stop(); const a = cur(), v = a.v, o = a.opp, i = v.past.length; if (q3.key !== a.day) q3 = {key: a.day, pick: null, shown: null};
  const pot = 4 - sum(v.past.map(p => right3(p) ? 0 : worth(p)));
  if (q3.shown !== null) {      // the answer to the question just played
    const k = q3.shown, p = v.past[k], ok = right3(p), two = p.w === 2;
    shell("Today's 3", "", `<div class="g-panel"><p class="g-soft">Question ${k + 1} of 3: ${esc(v.cats[k])}</p><p class="g-qt">${esc(p.t)}</p>${options(p.o, j => j === p.a ? "g-r" : j === p.mine ? "g-w" : "", true)}
     <div class="g-msg" role="status">${ok ? p.w ? `Right. That one was worth ${p.w}.` : "Right." : p.mine < 0 ? "Time." : `No.${two ? ` ${o} had the 2 on that one.` : ""}`} <span class="g-plain">${esc(p.x)}</span></div><button type="button" class="g-btn" data-gr="nx3" data-next>${a.r ? "See the inning" : "Next question"}</button></div>`, a.r ? "" : stakes(pot)); return;
  }
  if (a.r) {
    const P = a.op && a.op.state === "in" ? a.op.mask : null, hid = v.df;
    return endCard(a, `<div class="g-rcp"><span class="g-h">Question</span><span class="g-h">You</span><span class="g-h">${a.op ? o : ""}</span>${v.past.map((p, k) => `<b>${esc(v.cats[k])}</b><span class="${right3(p) ? "g-ok" : "g-no"}">${right3(p) ? p.w ? "+" + p.w : "right" : p.w ? `missed, worth ${p.w}` : "missed"}</span><span class="${P ? P[k] ? "g-ok" : "g-no" : ""}">${P ? P[k] ? "+" + (hid === k ? 2 : 1) : `missed, worth ${hid === k ? 2 : 1}` : a.op && a.op.state === "waiting" ? hid === k ? "worth 2, not in yet" : "not in yet" : ""}</span>`).join("")}</div>
     ${v.past.map(p => `<div class="g-hint"><b>${esc(p.o[p.a])}.</b> ${esc(p.t)} <span class="g-soft">${esc(p.x)}</span></div>`).join("")}`, v.past.map(p => right3(p) ? p.w === 2 ? "✌️" : "✅" : "❌").join(""));
  }
  if (v.live && note && v.live.until <= performance.now()) return trouble("Time ran out while the hub was out of reach.");
  if (v.live) {
    shell("Today's 3", "", `<div class="g-panel"><p class="g-soft">Question ${i + 1} of 3: ${esc(v.cats[i])}</p><div class="g-fuse"><i></i></div><p class="g-qt">${esc(v.live.t)}</p>${options(v.live.o)}${msg(esc(note))}</div>`, stakes(pot));
    const tick = () => { const left = v.live.until - performance.now(), f = $(".g-fuse i"); if (!f || cur() !== a) return stop(); f.style.width = Math.max(0, left / 300) + "%"; f.classList.toggle("g-hot", left < 8000); if (left <= 0 && !busy) { stop(); answer(-1); } };
    tick(); if (!timer) timer = setInterval(tick, 100); return;
  }
  if (v.df === null && a.phase === "live") {
    const c = q3.pick, rate = k => { const x = a.rate && a.rate[v.cats[k]]; return !o ? "" : x ? `${o} is ${x[0]} for ${x[1]} on these` : `${o} hasn't seen one of these yet`; };
    shell("Today's 3", `Three questions, 4 runs. First, set your defense: one question is worth 2 to ${o || "your opponent"}, the others 1. Hide the 2 where ${o || "your opponent"} is weakest. ${o ? `${o} is doing the same to you.` : ""}`, `<div class="g-def">${v.cats.map((q, k) => `<button type="button" data-gr="def ${k}" aria-pressed="${c === k}"><b>${esc(q)}</b><small>${rate(k)}</small><i>${c === k ? 2 : 1}</i></button>`).join("")}</div><button type="button" class="g-btn" data-gr="defgo" ${c === null ? "disabled" : ""}>Lock it in</button>${msg(esc(note))}`, stakes(4)); return;
  }
  const got = sum(v.past.map(p => right3(p) ? worth(p) : 0));
  shell("Today's 3", "", `${lateNote(a)}<div class="g-panel"><p class="g-soft">Question ${i + 1} of 3</p><p class="g-qt">${esc(v.cats[i])}.${i ? ` ${pl(got, "run")} in so far.` : ""}</p><p class="g-soft g-gap">30 seconds, one try. The clock starts when you open it.</p><button type="button" class="g-btn" data-gr="open3" data-next>Open it</button>${msg(esc(note))}</div>`, stakes(pot));
}
const answer = k => { const i = cur().v.past.length; $$(".g-opts button").forEach((b, j) => { b.disabled = true; if (j === k) b.classList.add("g-sent"); }); return move({a: k}, a => { const p = a.v.past[i]; if (p) { q3.shown = i; play(right3(p) ? "ok" : "no"); } redraw(); }); };

/* ---------- Trade Detective ---------- */
let suspects = [];
function detective() {
  const a = cur(), v = a.v, over = !!a.r, paper = (title, list, foot = "") => `<div class="g-side">${title}<ul>${list.map(p => `<li>${esc(p)}</li>`).join("")}</ul>${foot}</div>`;
  const top = `<p class="g-f">${v.off ? "Off-season" : "In-season"} trade, ${v.y} season. The hub grades it ${v.g[0]} to ${v.g[1]} today.${v.d ? ` It happened ${esc(v.d)}.` : ""}${v.name && !over ? ` Manager A is ${esc(v.name)}.` : ""}</p>`;
  if (over) {
    suspects = []; return endCard(a, `<div class="g-desk-f">${top}<div class="g-sides">${v.s.map(([m, list, now, then]) => paper(`<div class="g-row">${pic(m)}<b>${esc(m)} got</b></div>`, list, `<p class="g-gap2"><span class="g-gr">${now}</span> grade today, ${then} that day</p>`)).join("")}</div><div class="g-stamp">${a.r.n ? "Solved" : "Cold case"}</div></div>`, a.r.n ? "🔎".repeat(v.lv + 1) : "🕳️");
  }
  suspects = suspects.filter(m => v.o.includes(m) && !v.out.includes(m));
  shell("Trade Detective", "A real S&amp;F trade with the names filed off. Pick the two managers. Another clue or a wrong guess costs a run.",
    `${lateNote(a)}<div class="g-desk-f">${top}<div class="g-sides">${paper("<b>Manager A got</b>", v.a)}${v.b ? paper("<b>Manager B got</b>", v.b) : `<div class="g-side g-hid"><p>Manager B's side<br>is sealed</p></div>`}</div></div>
    <div class="g-opts g-m">${v.o.map(m => `<button type="button" data-gr="who ${m}" class="${v.out.includes(m) ? "g-x" : ""}" ${v.out.includes(m) ? "disabled" : ""} aria-pressed="${suspects.includes(m)}">${pic(m)}${esc(m)}</button>`).join("")}</div>
    <div class="g-msg" role="status">${note ? `<p>${esc(note)}</p>` : ""}${v.tips.map(t => `<p>Either ${t[0]} or ${t[1]} was in it, not both.</p>`).join("")}</div>
    <div class="g-row"><button type="button" class="g-btn" id="gsub" data-gr="accuse" ${suspects.length === 2 ? "" : "disabled"}>Accuse them</button>${v.lv < 3 ? `<button type="button" class="g-btn g-alt" data-gr="more">${["Unseal the other side", "Show the date", "Name Manager A"][v.lv]} (1 run)</button>` : ""}</div>`, stakes(v.stake));
}

/* ---------- Whose Nine? ---------- */
let seenNine = {key: "", n: 0};
function nine() {
  const a = cur(), v = a.v, L = spots(v.n), nm = k => k.replace("|", " ");
  if (a.r) return endCard(a, `<div class="g-field">${FIELD}${L.map(x => man(x[0], `${x[1]}, ${x[3]}`, esc(x[2]))).join("")}</div><p><b>${esc(nm(v.k))}</b>, playing as “${esc(v.t)}”. They went ${v.r.join("-")} in categories and finished ${ord(v.f)}. The numbers are each player's S&amp;F value for that team.</p>`, a.r.n ? "⚾".repeat(v.lv + 1) : "🕳️");
  const n = L.filter(x => x[2]).length, was = seenNine.key === a.day ? seenNine.n : 0; seenNine = {key: a.day, n}; const why = {who: "Right manager, wrong year.", year: "Right year, wrong manager.", no: "Wrong manager, wrong year."};
  shell("Whose Nine?", "The best nine from one real S&amp;F team, forgettable names first. Name the manager and the year. More names or a wrong guess costs a run.",
    `${lateNote(a)}<div class="g-field">${FIELD}${L.map((x, i) => x[2] ? man(x[0], x[1], esc(x[2]), i >= was ? "g-in" : "", i >= was ? (i - was) * .12 : 0) : man(x[0], x[1], "?", "g-q")).join("")}</div>
    <div class="g-opts g-m g-six">${v.o.map((k, i) => `<button type="button" data-gr="nine ${i}" class="${v.out.includes(k) ? "g-x" : ""}" ${v.out.includes(k) ? "disabled" : ""}>${pic(k.split("|")[0])}${esc(nm(k))}</button>`).join("")}</div>
    <div class="g-msg" role="status">${note ? `<p>${esc(note)}</p>` : ""}${v.out.map((k, i) => `<p>${esc(nm(k))}: ${why[v.tips[i]]}</p>`).join("")}</div>${v.lv < 3 ? '<button type="button" class="g-btn g-alt" data-gr="more">Show two more (1 run)</button>' : ""}`, stakes(v.stake));
}

/* ---------- the Sunday Grid ---------- */
let sq = null;      // the square being filled, or looked at once the grid is done
async function loadGrid() { const mine = nav; await file("names"); const g = await ask("gr_grid"); if (mine !== nav) return false; const old = D.grid; D.grid = g; return !old || JSON.stringify(old) !== JSON.stringify(g); }
function grid() {
  const g = D.grid, v = g.v, over = v.n >= 9, on = signed(), cell = (i, j) => { const f = v.f[i + "" + j], id = i + "" + j; return `<button type="button" data-gr="sq ${id}" class="${f ? "g-ok" : ""}" aria-pressed="${sq === id}" ${f && !over ? "disabled" : ""} aria-label="${esc(v.r[i])}, ${esc(v.c[j])}${f ? `: ${esc(f[0])}, ${f[1]} points` : ""}">${f ? `<small>${f[1]}</small>${esc(f[0])}` : over ? `${v.k[i][j]} fit` : '<span class="g-plus">+</span>'}</button>`; };
  const under = !on ? `<div class="g-row"><button type="button" class="g-btn" data-my="open">Claim your team to play</button></div>` : sq && !over ? `<p><b>${esc(v.r[+sq[0]])}. ${esc(v.c[+sq[1]])}.</b> <span class="g-soft">${pl(v.k[+sq[0]][+sq[1]], "player").replace(/^1 player$/, "Only 1 player")} fit${v.k[+sq[0]][+sq[1]] === 1 ? "s" : ""}</span></p>${ac("Type a player")}`
    : over ? `<p class="g-soft">${sq ? `<b>${esc(v.r[+sq[0]])}, ${esc(v.c[+sq[1]])}:</b> ${esc(v.fit[+sq[0]][+sq[1]].join(", "))}${v.k[+sq[0]][+sq[1]] > 12 ? ` and ${v.k[+sq[0]][+sq[1]] - 12} more` : ""}.` : "Tap any square to see who fit."}</p>` : '<p class="g-soft">Tap a square to start.</p>';
  shell("Sunday Grid", "Name a player who fits the row and the column. Each player counts once. Stars score about 10, deep cuts up to 100.",
    `<div class="g-gd"><span></span>${v.c.map(c => `<span class="g-h">${esc(c)}</span>`).join("")}${v.r.map((m, i) => `<span class="g-h g-rh">${pic(m)}${esc(m)}</span>${[0, 1, 2].map(j => cell(i, j)).join("")}`).join("")}</div>
    <div class="g-under">${under}</div>${msg(esc(note))}${on ? `<div class="g-row"><span class="g-big">${v.score}</span><span class="g-soft">points. ${over ? "That's all nine guesses." : `${guesses(9 - v.n)} left.`}</span></div>` : ""}
    ${over ? `<div class="g-row g-next">${shareBtn(`S&F Sunday Grid, ${short(g.key)}: ${v.score} points\n${[0, 1, 2].map(i => [0, 1, 2].map(j => { const f = v.f[i + "" + j]; return f ? f[1] >= 60 ? "💎" : "🟩" : "⬛"; }).join("")).join("\n")}`)}</div>` : ""}
    ${g.board.length ? `<h3 class="g-h3">This week's grid</h3><table class="g-t"><tbody>${g.board.map(([t, s, n]) => `<tr class="${t === ME ? "g-u" : ""}"><td>${pic(t)}${t}</td><td>${n < 9 ? `${n} of 9` : ""}</td><td>${s}</td></tr>`).join("")}</tbody></table>` : ""}
    <p class="g-how">${g.prev ? `Last week: ${and(g.prev.top.map(x => x[0]))} won with ${g.prev.top[0][1]}. ` : ""}${g.next ? `The next grid opens ${long(g.next)}.` : ""}</p>`);
  if (sq && !over && on) wireAc(F.names.map(x => [x[0], plain(x[0]), x[1]]), guessGrid);
}
async function guessGrid(n) {
  if (busy) return; const g = D.grid, mine = nav, c = sq; busy = true; note = ""; root().classList.add("g-busy"); let a, err;
  try { a = await ask("gr_grid", {key: g.key, rev: g.rev, mv: {c, n}}); } catch (e) { err = e.message; }
  busy = false; root()?.classList.remove("g-busy");
  if (a) {
    D.grid = a; D.when = {}; D.table = null; const f = a.v.f[c];
    if (a.no) note = a.no; else if (a.say === "yes" || a.tries && f && f[0] === n) { note = `${n}: ${f[1]} points.${f[1] >= 60 ? " Deep cut." : ""}`; play("ok"); sq = null; if (Object.keys(a.v.f).length === 9) { fireworks(12); play("charge"); } } else if (a.stale && !a.tries) { note = "You have this grid open somewhere else too, so here is where it stands."; sq = null; } else { note = `${n} doesn't fit there.`; play("no"); sq = null; }
  } else note = err;
  if (mine === nav && root()) redraw();
}

/* ---------- The Perfect Season ---------- */
let PS = null, psMode = "day", old = false;
const SLOTS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "SP", "RP"], need = x => ["LF", "CF", "RF"].includes(x) ? "OF" : x;
const openFor = p => Object.values(PS.f).some(x => x[0] === p[0]) ? [] : [...new Set(p[1].filter(q => SLOTS.some(s => need(s) === q && !PS.f[s])))];
// Weeks 1 to 11 are one real season from each manager. Then come the all-time tens, with the best season anyone has had slotted in by
// strength. Show's all-time ten (175.5) sits out: the best team you can spin is worth less, so nobody could ever go 22-0.
function newPS(mode) {
  const day = today(), r = mode === "day" ? rng(+day.replaceAll("-", "") * 31 + 7) : Math.random, T = F.teams, best1 = T.reduce((a, b) => b[3] > a[3] ? b : a);
  const one = mix([...new Set(F.dreams.map(d => d[0]))].sort(), r).map(m => { const l = T.filter(t => t[0] === m), x = l[Math.floor(r() * l.length)]; return [m, String(x[1]), x[3], 0]; });
  PS = {mode, day, r, f: {}, team: 1, year: 1, used: [], S: [...one, ...[...F.dreams.filter(d => d[0] !== "Show").map(d => [d[0], "all-time", d[1], d[2]]), [best1[0], String(best1[1]), best1[3], 0]].sort((a, b) => a[2] - b[2])]}; spin();
}
function spin(m) {
  const T = m ? F.teams.filter(t => t[0] === m && t[1] !== PS.t[1]) : F.teams; let t, n = 0; do { t = T[Math.floor(PS.r() * T.length)]; n++; } while (n < 400 && (PS.used.includes(t[0] + t[1]) || !t[2].some(p => openFor(p).length)));
  PS.used.push(t[0] + t[1]); PS.t = t; PS.roll = 1; PS.order = t[2].slice().sort((a, b) => a[0] < b[0] ? -1 : 1);
}
async function perfect() {
  if (!PS || PS.mode === "day" && PS.day !== today() && !Object.keys(PS.f).length) newPS(psMode);
  const me = PS, n = Object.keys(PS.f).length, done = n === 10, v = +sum(Object.values(PS.f).map(x => x[2])).toFixed(1), ps = "ps:" + today(), top = D.top[ps];
  const fld = `<div class="g-field">${FIELD}${SLOTS.map(s => { const x = PS.f[s]; return man(s, x ? done ? `${need(s)}, ${x[2]}` : `${x[4]} ${x[5]}` : need(s), x ? esc(x[0]) : "open", x ? PS.last === s && !done ? "g-in" : "" : "g-q"); }).join("")}</div>`;
  const right = `<span class="g-soft g-sm">${PS.mode === "day" ? "Today's spins, same for everyone" : "Free play"}</span>`;
  if (done) {
    const W = PS.S.filter(o => v > o[2]).length, all = W === 22, first = PS.mode === "day" && D.mine[ps];
    shell("The Perfect Season", "", `<div class="g-rec" id="grec">0-0</div><p class="g-qt g-mid" id="gvd" role="status">&nbsp;</p><div class="g-sched" id="gsc">${PS.S.map((o, i) => `<button type="button" data-gr="wk ${i}" aria-label="Week ${i + 1}: ${o[0]} ${o[1]}">${i + 1}${pic(o[0], 28)}<span>${o[1] === "all-time" ? "Best 10" : o[1]}</span></button>`).join("")}</div><div class="g-hint" id="gwk">Your ten are worth ${v} S&amp;F value. Tap a week to see who you played. Show's all-time ten sits out, because nobody could beat it.</div><div class="g-gap2"></div>${fld}
     ${signed() && PS.mode === "day" ? `<p class="g-how">${first !== undefined && first !== W ? `Your first try today is the one that counts: ${first}-${22 - first}.` : "This one counts as your try for today."}${top && top[0] ? ` Best today: ${top[0]}-${22 - top[0]}, ${and(top[1])}.` : ""}</p>` : ""}
     <div class="g-row g-next"><button type="button" class="g-btn" data-gr="psfree" data-next>Spin a new team</button><button type="button" class="g-btn g-alt" data-gr="psday">Replay today's spins</button>${shareBtn(`S&F Perfect Season${PS.mode === "day" ? `, ${short(PS.day)}` : ""}: ${W}-${22 - W}${old ? " (Old School)" : ""}\n${PS.S.map((o, i) => (v > o[2] ? "🟩" : "🟥") + (i === 10 ? "\n" : "")).join("")}`)}</div>`, right);
    const B = $$("#gsc button"); let w = 0, l = 0;
    for (let i = 0; i < 22; i++) { if (!me.shown) await wait(i < 11 ? 130 : 210); if (!B[0].isConnected) return; const ok = v > me.S[i][2]; ok ? w++ : l++; B[i].classList.add(ok ? "g-W" : "g-L"); if (!me.shown) { B[i].classList.add("g-now"); play(ok ? "tick" : "no"); } $("#grec").textContent = `${w}-${l}`; }
    $("#gvd").textContent = all ? "Perfect. Only Show, in 2017, has done that for real, and Travis won the title anyway." : W >= 19 ? "One bat away. Maybe two." : W >= 15 ? "That is a title contender." : W >= 11 ? "You handled the real seasons. The all-time tens are another league." : W >= 7 ? "Bubble team." : "That is a long summer.";
    if (!me.shown) { me.shown = 1; best("perfect", W); if (me.mode === "day" && me.day === central().date) best("ps:" + me.day, W); if (all) { fireworks(14); play("charge"); } } return;
  }
  const picks = PS.order.map(p => [p, openFor(p)]).sort((a, b) => !!b[1].length - !!a[1].length);
  shell("The Perfect Season", "Every spin deals a real S&amp;F team. Take one player for one open spot. Ten picks, then 22 weeks: a real season from each rival, then their all-time tens.",
    `<div class="g-chips"><button type="button" data-gr="psold" aria-pressed="${old}">Old School: hide the stats</button></div><div class="g-mini" aria-hidden="true">${SLOTS.map(s => `<span class="${PS.f[s] ? "g-on" : ""}"><i>${need(s)}</i>${PS.f[s] ? esc(PS.f[s][0].replace(/ (Jr\.|II|III)$/, "").split(" ").slice(1).join(" ")) : ""}</span>`).join("")}</div>
    <div class="g-two g-ps"><div class="g-bigf">${fld}</div><div><div class="g-reel" id="greel">${pic(PS.t[0])}<div><b>${esc(PS.t[0])} ${PS.t[1]}</b><span>Pick ${n + 1} of 10</span></div></div><div class="g-row g-gap">${PS.team ? '<button type="button" class="g-btn g-alt" data-gr="psteam">New team</button>' : ""}${PS.year ? `<button type="button" class="g-btn g-alt" data-gr="psyear">Another ${esc(PS.t[0])} year</button>` : ""}${PS.team || PS.year ? '<span class="g-soft g-sm">one each per game</span>' : ""}</div>
    <div class="g-pick" id="gpick">${picks.map(([p, o]) => `<div class="${o.length ? "" : "g-no"}"><span><b>${esc(p[0])}</b><small>${o.length ? "" : Object.values(PS.f).some(x => x[0] === p[0]) ? "Already on your team. " : p[1].join("/") + " is filled. "}${old ? p[1].join("/") : esc(p[3])}</small></span><span class="g-row g-pos">${o.map(q => `<button type="button" data-gr="pspick ${PS.t[2].indexOf(p)} ${q}" aria-label="${esc(p[0])} at ${q}">${q}</button>`).join("")}</span></div>`).join("")}</div></div></div>`, right);
  if (PS.roll && !calm) {      // the reel spins through a few teams before it stops
    PS.roll = 0; const R = $("#greel"), P = $("#gpick"), t = PS.t, b = $("b", R); R.classList.add("g-spin"); P.style.visibility = "hidden";
    for (let i = 0; i < 7; i++) { const z = any(F.teams); b.textContent = `${z[0]} ${z[1]}`; const im = $("img.g-pic", R); if (im && MG.includes(z[0])) im.src = `img/m/${z[0]}.jpg`; play("tick"); await wait(60 + i * 12); if (!R.isConnected) return; }
    b.textContent = `${t[0]} ${t[1]}`; const w = document.createElement("div"); w.innerHTML = pic(t[0]); $(".g-pic", R).replaceWith(w.firstChild); R.classList.remove("g-spin"); P.style.visibility = "";
  }
}

/* ---------- Higher or Lower ---------- */
const HD = [["Home runs", "homers for that team"], ["Steals", "steals for that team"], ["Strikeouts", "strikeouts for that team"], ["S&F value", "S&F value that season"]], HK = [1, 2, 3, 0]; let HL = null;
// the gap allowed between the two seasons starts wide and closes as the streak grows
const hlNext = a => { const deck = F.decks[HK[HL.k]], [wide, tight] = [[18, 6], [22, 6], [80, 25], [9, 3]][HL.k], w = Math.max(tight, wide - HL.s * wide / 16); let b, n = 0; do { b = any(deck); n++; } while (n < 600 && (b[2] === a[2] || b[0] === a[0] || Math.abs(b[2] - a[2]) > w)); return b; };
const newHL = k => { HL = {k, s: 0}; HL.a = any(F.decks[HK[k]]); HL.b = hlNext(HL.a); lookUp("hl" + k); };
function higher() {
  if (!HL) newHL(0); const k = "hl" + HL.k, card = (x, show, cls = "") => `<div class="g-hc ${cls}"><h3>${esc(x[0])}</h3><p class="g-row g-tight">${pic(x[3], 32)}<span>${x[1]}, for ${esc(x[3])}</span></p>${show ? `<span class="g-v">${x[2]}</span><small>${esc(HD[HL.k][1])}</small>` : '<span class="g-v">?</span><button type="button" class="g-btn" data-gr="hl 1">Higher</button><button type="button" class="g-btn" data-gr="hl 0">Lower</button>'}</div>`;
  shell("Higher or Lower", "Did the season on the right beat the one on the left? The gap shrinks as your streak grows.", `<div class="g-chips g-four">${HD.map((d, i) => `<button type="button" data-gr="deck ${i}" aria-pressed="${i === HL.k}">${esc(d[0])}</button>`).join("")}</div><div class="g-row g-gap"><span class="g-big">${HL.s}</span><span>in a row<br>${bestLine(k)}</span></div><div class="g-hl">${card(HL.a, 1)}${card(HL.b, HL.over || HL.show, HL.over ? "g-no" : HL.show ? "g-ok" : "")}</div>
   ${HL.over ? `<p class="g-msg" role="status">Streak ends at ${HL.s}.${HL.nb && HL.s ? " New best." : ""}</p><div class="g-row"><button type="button" class="g-btn" data-gr="deck ${HL.k}" data-next>Go again</button>${HL.s ? shareBtn(`S&F Higher or Lower (${HD[HL.k][0]}): ${HL.s} in a row`) : ""}</div>` : ""}`);
}

/* ---------- Minefield ---------- */
let MF = null; const newMF = () => { const b = any(F.mines.filter(m => !MF || m[0] !== MF.l)), g = mix(b[1]).slice(0, 10), x = mix(b[2].filter(n => !g.includes(n))).slice(0, 6); MF = {l: b[0], t: mix([...g.map(n => [n, 1]), ...x.map(n => [n, 0])]), hit: [], p: 0, over: 0}; };
function minefield() {
  if (!MF) newMF(); const nxt = MF.hit.length + 1;
  shell("Minefield", "Ten names fit, six are mines. Each safe pick is worth one more than the last. Hit a mine before you bank and you lose it all.", `<div class="g-panel g-gap"><p class="g-qt g-flat">${esc(MF.l)}</p></div><div class="g-mf">${MF.t.map(([n, g], i) => `<button type="button" data-gr="mf ${i}" ${MF.over || MF.hit.includes(i) ? "disabled" : ""} class="${MF.boom === i ? "g-boom" : MF.hit.includes(i) ? "g-ok" : MF.over && !g ? "g-was" : ""}">${esc(n)}</button>`).join("")}</div>
   <div class="g-row g-next" role="status"><span class="g-big">${MF.over === 2 ? 0 : MF.p}</span><span class="g-soft">${MF.over === 2 ? `Boom. ${pl(MF.p, "point")} gone.` : MF.over ? "Banked." : `${MF.p === 1 ? "point" : "points"} at risk. Next safe pick: +${nxt}`}</span></div><div class="g-row g-next">${MF.over ? '<button type="button" class="g-btn" data-gr="mfnew" data-next>New field</button>' : `<button type="button" class="g-btn" data-gr="bank" ${MF.hit.length ? "" : "disabled"}>Bank ${MF.p}</button><button type="button" class="g-btn g-alt" data-gr="mfnew">Different field</button>`}${bestLine("minefield")}</div>${MF.over ? '<p class="g-how">Dark red tiles were the other mines. Green ones were safe.</p>' : ""}`);
}

/* ---------- Steal or Bust ---------- */
let SB = null;
function steal() {
  if (!SB || SB.done) {
    shell("Steal or Bust", "A real S&amp;F draft pick, and what that slot usually returns. Did he beat it that season? You have 60 seconds.", `${SB ? `<p class="g-rec g-left">${SB.ok}</p><p class="g-qt">right, ${SB.no} wrong.${SB.nb ? " New best." : ""}</p>${SB.log.slice(-6).reverse().map(l => `<div class="g-hint">${l}</div>`).join("")}` : ""}<div class="g-row g-next"><button type="button" class="g-btn" data-gr="sbgo" data-next>${SB ? "Run it back" : "Start the clock"}</button>${SB ? shareBtn(`S&F Steal or Bust: ${SB.ok} right, ${SB.no} wrong in 60 seconds`) : ""}${bestLine("steal")}</div>`); return;
  }
  const c = SB.c; shell("Steal or Bust", "", `<div class="g-fuse"><i></i></div><div class="g-hc g-one-c"><p>${c[0]} draft, pick ${c[1]}</p><h3>${esc(c[4])}</h3><p class="g-row g-tight">${pic(c[3], 36)}<span>Taken by ${esc(c[3])}. That slot usually returns ${c[6]} value.</span></p><div class="g-hl"><button type="button" class="g-btn" data-gr="sb 1">Steal</button><button type="button" class="g-btn" data-gr="sb 0">Bust</button></div></div><div class="g-msg" role="status">${SB.log[SB.log.length - 1] || ""}</div>`, `<span class="g-big g-28">${SB.ok}</span>`);
  const tick = () => { const left = SB.until - performance.now(), f = $(".g-fuse i"); if (f) f.style.width = Math.max(0, left / 600) + "%"; if (left <= 0) { stop(); SB.done = 1; SB.nb = best("steal", SB.ok); if (at.page === "steal" && root()) steal(); } };
  tick(); if (!timer && !SB.done) timer = setInterval(tick, 100);
}

/* ---------- Rank 'Em: behind the RANK switch at the top ---------- */
let RK = null; const RT = [["homers in his best S&F power season", "hr", 5], ["weekly wins, all time", "managers", 4, x => x[2]], ["trades made, all time", "managers", 8, x => x[3]], ["playoff trips", "managers", 1, x => x[4]], ["steals in his best S&F running season", "sb", 5], ["career S&F value", "names", 14, x => x[1]]];
function rkPool(t) {
  if (t[1] === "managers") return [F.managers, t[3], x => t[3](x)]; const stars = F.names.filter(x => x[1] > 45); if (t[1] === "names") return [stars, t[3], x => t[3](x)];
  const big = new Set(stars.map(x => x[0])), m = new Map(); F.decks[t[1] === "hr" ? 1 : 2].forEach(x => { if (big.has(x[0]) && (!m.has(x[0]) || m.get(x[0])[2] < x[2])) m.set(x[0], x); }); return [[...m.values()], x => x[2], x => `${x[2]}, ${x[1]}`];
}
const newRK = () => { for (;;) { const t = any(RT.filter(t => !RK || t !== RK.t)), [pool, f, sh] = rkPool(t), c = []; for (const x of mix(pool)) { if (c.every(y => Math.abs(f(y) - f(x)) >= t[2])) c.push(x); if (c.length === 5) break; } if (c.length === 5) { RK = {t, c, f, sh, o: [], s: RK ? RK.s : 0}; return; } } };
function rank() {
  if (!RK) newRK(); const right = RK.c.slice().sort((a, b) => RK.f(b) - RK.f(a)), done = RK.o.length === 5, n = RK.o.filter((x, i) => x === right[i]).length, ok = n === 5, faces = RK.t[1] === "managers";
  if (done && !RK.scored) { RK.scored = 1; if (ok) { RK.s++; best("rank", RK.s); play("ok"); } else { RK.was = RK.s; RK.s = 0; play("no"); } }
  shell("Rank 'Em", `Tap all five, most to least: <b>${esc(RK.t[0])}</b>.`, `<div class="g-opts g-one">${(done ? right : RK.c).map((x, i) => { const p = RK.o.indexOf(x); return `<button type="button" data-gr="rk ${i}" ${done || p >= 0 ? "disabled" : ""} class="${done ? RK.o[i] === x ? "g-r" : "g-w" : ""}" aria-pressed="${p >= 0 && !done}"><b class="g-no1">${done ? i + 1 : p >= 0 ? p + 1 : ""}</b>${faces ? pic(x[0]) : ""}<span class="g-grow">${esc(x[0])}</span>${done ? `<span>${RK.sh(x)}</span>` : ""}</button>`; }).join("")}</div>${msg(done ? ok ? `Perfect. ${RK.s} in a row.` : `${n} of 5 in the right spot.${RK.was ? ` Run ends at ${RK.was}.` : ""}` : "")}<div class="g-row">${done ? '<button type="button" class="g-btn" data-gr="rknew" data-next>Next five</button>' : '<button type="button" class="g-btn g-alt" data-gr="rkundo">Undo</button>'}${bestLine("rank")}</div>`);
}

/* ---------- Name 'Em All ---------- */
let NM = null; const clock = () => { const s = Math.max(0, Math.ceil(NM.on ? (NM.until - performance.now()) / 1000 : F.lists[NM.i][1])); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const newNM = i => { stop(); NM = {i, got: [], on: 0, over: 0}; lookUp("nm:" + F.lists[i][0]); };
const bare = n => plain(n).replace(/ (jr|ii|iii)$/, ""), last = n => bare(n).split(" ").slice(1).join(" ") || bare(n);
function names() {
  if (!NM) newNM(0); const [title, , list] = F.lists[NM.i], k = "nm:" + title;
  shell("Name 'Em All", "Last names count.", `<div class="g-row g-gap"><label class="g-sm g-soft" for="gls">List</label><select id="gls">${F.lists.map((x, i) => `<option value="${i}" ${i === NM.i ? "selected" : ""}>${esc(x[0])} (${x[2].length})</option>`).join("")}</select></div><div class="g-row g-apart"><span class="g-big" id="gct">${NM.got.length} of ${list.length}</span><span class="g-big" id="gck">${clock()}</span></div>
   ${NM.over ? "" : `<div class="g-row g-next">${NM.on ? '<div class="g-ac g-grow"><input id="gin" type="text" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Type a name" aria-label="Name"></div>' : ""}<button type="button" class="g-btn ${NM.on ? "g-alt" : ""}" data-gr="nmgo">${NM.on ? "Give up" : "Start the clock"}</button>${NM.on ? "" : bestLine(k)}</div>`}
   <div class="g-slots">${list.map((x, i) => `<div class="${NM.got.includes(i) ? "g-on" : NM.over ? "g-ms" : ""}" data-s="${i}"><small>${esc(x[1])}</small><span>${NM.got.includes(i) || NM.over ? esc(x[0]) : "&nbsp;"}</span></div>`).join("")}</div>${NM.over ? `<div class="g-row g-next"><button type="button" class="g-btn" data-gr="nmnew" data-next>Try it again</button>${shareBtn(`S&F Name 'Em All, ${title}: ${NM.got.length} of ${list.length}`)}${bestLine(k)}</div>` : ""}`);
  const inp = $("#gin"); if (!inp) return; if (NM.fresh) { NM.fresh = 0; inp.focus({preventScroll: true}); }
  // found names fill in where they are, so the keyboard never drops
  inp.addEventListener("input", () => {
    const v = plain(inp.value); if (v.length < 2) return; const same = new Set(list.filter(x => last(x[0]) === v).map(x => x[0])).size, hits = list.map((x, i) => i).filter(i => !NM.got.includes(i) && (bare(list[i][0]) === v || plain(list[i][0]) === v || last(list[i][0]) === v && same === 1)); if (!hits.length) return;
    NM.got.push(...hits); inp.value = ""; play("ok"); hits.forEach(i => { const el = $(`[data-s="${i}"]`); el.className = "g-on"; el.lastElementChild.textContent = list[i][0]; }); $("#gct").textContent = `${NM.got.length} of ${list.length}`; if (NM.got.length === list.length) endNM();
  });
  if (!timer) timer = setInterval(() => { const c = $("#gck"); if (c) c.textContent = clock(); if (performance.now() >= NM.until) endNM(); }, 250);
}
function endNM() { stop(); const [title, , list] = F.lists[NM.i]; NM.over = 1; NM.on = 0; best("nm:" + title, NM.got.length); best("names", NM.got.length); if (NM.got.length === list.length) { fireworks(8); play("charge"); } if (at.page === "names" && root()) names(); }

/* ---------- standings, past days, your numbers: one answer from the server feeds all three ---------- */
async function loadTable() { const mine = nav, [t] = await Promise.all([ask("gr_table"), current(D.room[""]) ? null : getRoom()]); if (mine !== nav) return false; const old = D.table; D.table = t; D.when.table = Date.now(); return JSON.stringify(old) !== JSON.stringify(t); }
const row = (t, cells) => `<tr class="${t === ME && signed() ? "g-u" : ""}"><td>${pic(t)}${t}</td>${cells.map(x => `<td>${x}</td>`).join("")}</tr>`, table = (head, rows) => `<table class="g-t"><tbody><tr>${head.map(h => `<th scope="col">${h}</th>`).join("")}</tr>${rows}</tbody></table>`;      // no thead: the hub sorts any table that has one
function standings() {
  const X = D.table, S = X.season, t = X.t, M = X.mine; if (X.off || !S) return shell("Standings", "The season hasn't been set yet. Check back soon.", RULES);
  const w = t.week, before = w < 0, done = w >= S.weeks, ties = t.rows.some(r => r.t), my = M && !before && !done ? M.sched[w] : null;
  const days = my ? Array.from({length: 7}, (_, i) => { const d = addDays(S.start, w * 7 + i), x = M.days.find(y => y.d === d), b = my.by && my.by[i]; return `<tr class="${d === X.today ? "g-u" : ""}"><td>${say(d)}</td><td>${b ? b[0] : x ? x.me.n : "–"}</td><td>${b ? b[1] : x && x.me.done === 4 ? x.op.n : "–"}</td></tr>`; }) : [];
  const res = {w: "Won", l: "Lost", t: "Tied"};
  shell("Standings", before ? `The season starts ${long(S.start)} and runs ${pl(S.weeks, "week")}, to Draft Night, ${long(S.end)}. Until then every day is a warm-up.` : `A new manager every Monday. The week goes to whoever scores more runs. Best record on Draft Night, ${long(S.end)}, is the Trivia Champion.`,
    `${t.champ ? `<div class="g-desk"><span class="g-row">${t.champ.map(m => pic(m, 56)).join("")}</span><p><b>${S.end.slice(0, 4)} ${t.champ.length > 1 ? "Trivia Champions" : "Trivia Champion"}</b>${and(t.champ)}</p></div>` : ""}
    ${my ? `<h3 class="g-h3">Week ${w + 1}: you and ${my.o}</h3>${table(["Day", ME, my.o], days.join("") + `<tr class="g-sum"><td>Through last night</td><td>${my.me || 0}</td><td>${my.op || 0}</td></tr>`)}` : ""}
    ${!before && !done && t.now.length ? `<h3 class="g-h3">Around the league, through last night</h3><div class="g-games">${t.now.filter(x => !(M && x.includes(ME))).map(([a, b, x, y]) => `<div>${pic(a)}<span>${a}</span><b>${x}</b><i>–</i><b>${y}</b><span>${b}</span>${pic(b)}</div>`).join("")}</div>` : ""}
    ${before ? "" : `<h3 class="g-h3">The season</h3>${table(["Manager", "W", "L", ...(ties ? ["T"] : []), "Runs", "Slams"], t.rows.map(r => row(r.team, [r.w, r.l, ...(ties ? [r.t] : []), r.runs, r.slams])).join(""))}<p class="g-how g-sm">Runs and slams count through last night. A slam is a 4-run inning.</p>`}
    ${M && M.sched.length ? `<h3 class="g-h3">Your schedule</h3>${table(["Week of", "Against", "Runs", ""], M.sched.map(x => `<tr class="${x.w === w ? "g-u" : ""}"><td>${short(addDays(S.start, x.w * 7))}</td><td>${pic(x.o)}${x.o}</td><td>${x.me === undefined ? "" : `${x.me}-${x.op}`}</td><td>${x.res ? res[x.res] : x.w === w ? "Now" : ""}</td></tr>`).join(""))}` : ""}
    ${X.grids.length ? `<h3 class="g-h3">Sunday Grid winners</h3>${table(["Grid", "Winner", "Points"], X.grids.map(x => `<tr><td>${short(x.key)}</td><td>${and(x.top)}</td><td>${x.score}</td></tr>`).join(""))}` : ""}${RULES}`);
}
function days() {
  const X = D.table, M = X.mine; if (!M) return shell("Past days", "", claim("Your days show up here once you've played."));
  const by = Object.fromEntries(M.days.map(x => [x.d, x])), months = []; for (let d = X.first.slice(0, 8) + "01"; d <= X.today; d = addDays(d.slice(0, 8) + "28", 5).slice(0, 8) + "01") months.push(d);
  const cell = d => {
    if (d < X.first || d > X.today) return `<span class="g-day g-dim">${+d.slice(8)}</span>`; const x = by[d], k = x ? x.me.done - x.me.late.length : 0, o = x && x.o, fin = x && k && o && (x.over || x.me.done === 4 && x.op.done === 4), r = fin ? x.me.n > x.op.n ? "win" : x.me.n < x.op.n ? "loss" : "tie" : x ? "part" : "";
    return `<a class="g-day ${r ? "g-" + r : ""}" href="#game-room${d === X.today ? "" : "-" + d}" aria-label="${long(d)}${fin ? `, ${{win: "won", loss: "lost", tie: "tied"}[r]} ${x.me.n} to ${x.op.n}` : x ? ", played" : ""}">${+d.slice(8)}${fin ? `<b>${x.me.n}-${x.op.n}</b>` : ""}</a>`;
  };
  shell("Past days", "Green is a win, red is a loss, a gold ring means you played some of it. Tap any day to play what you missed. Only the day itself counts in the standings.", months.reverse().map(m => { const n = utc(addDays(m, 31).slice(0, 8) + "01"), len = Math.round((n - utc(m)) / 864e5); return `<h3 class="g-h3">${say(m, {month: "long", year: "numeric"})}</h3><div class="g-cal-g">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(x => `<i>${x}</i>`).join("")}${"<span></span>".repeat((utc(m).getUTCDay() + 6) % 7)}${Array.from({length: len}, (_, i) => cell(addDays(m, i))).join("")}</div>`; }).join(""));
}
function numbers() {
  const X = D.table, M = X.mine; if (!M) return shell("Your numbers", "", claim("Your numbers show up here once you've played."));
  const all = M.days, fin = all.filter(x => x.o && x.me.done > x.me.late.length && (x.over || x.me.done === 4 && x.op.done === 4)), R = D.room[""] || {}, color = ["#d2503c", "#c7b58d", "#97d3a4", "#9cc4ee", "#f2a516"];
  const games = DAILY.map(g => [g, all.map(x => x.me.runs[g]).filter(Boolean).map(r => r.n)]).filter(x => x[1].length), rate = Object.entries(M.rate).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1] || b[1][1] - a[1][1]), big = (n, t) => `<div><span class="g-big">${n}</span><br>${t}</div>`;
  shell("Your numbers", "", !games.length ? `<p class="g-qt">Nothing yet. Play an inning and it shows up here.</p><a class="g-btn" href="#game-room">Go to today's game</a>`
    : `<div class="g-row g-stats">${big(`${fin.filter(x => x.me.n > x.op.n).length}-${fin.filter(x => x.me.n < x.op.n).length}`, "days won and lost")}${big(R.streak ? R.streak.n : 0, "day streak")}${big(sum(games.map(x => x[1].filter(n => n === 4).length)), "grand slams")}${big(Math.max(...all.map(x => x.me.n)), "best day, of 16")}</div>
    <h3 class="g-h3">Runs by game</h3><div class="g-dist">${games.map(([g, r]) => `<div><b>${DEF[g][0]}</b><br><small class="g-soft">${(sum(r) / r.length).toFixed(1)} a game</small></div><div class="g-b">${[4, 3, 2, 1, 0].map(n => { const c = r.filter(x => x === n).length; return c ? `<i style="flex:${c};background:${color[n]}" title="${pl(n, "run")}, ${pl(c, "time")}">${n}</i>` : ""; }).join("")}</div>`).join("")}</div><p class="g-how g-sm">Each bar is every time you have played that game, sorted by runs scored, from 4 down to 0.</p>
    ${rate.length ? `<h3 class="g-h3">Today's 3, by subject</h3>${table(["Subject", "Right", "Asked"], rate.map(([c, [a, b]]) => `<tr><td>${esc(c)}</td><td>${a}</td><td>${b}</td></tr>`).join(""))}<p class="g-how g-sm">Your opponents see this record when they decide where to hide the 2.</p>` : ""}`);
}

/* ---------- pages, and the one listener behind every button ---------- */
const files = (...n) => ({ready: () => n.every(x => F[x]), load: async () => { const had = n.every(x => F[x]); await Promise.all(n.map(file)); if (signed() && !D.room[""] && !D.asked) { D.asked = 1; getRoom().then(() => { if (!timer && root() && at.page !== "perfect") redraw(); }).catch(() => {}); } return !had; }});
const dailyPage = (draw, n) => ({draw: () => signed() ? draw() : shell(DEF[at.page][0], "", claim("Everybody plays the same four innings, against a different manager each week.")), ready: () => !signed() || !!(at.day && cur() && (!n || F[n])), load: async () => { if (n && signed()) await file(n); return loadDaily(); }}), tablePage = draw => ({draw, ready: () => !!D.table, load: loadTable});
const PAGES = {room: {draw: room, ready: () => !!D.room[at.date || ""] && (!!at.date || current(D.room[""])), load: async () => { const k = at.date || "", old = JSON.stringify(D.room[k]); if (D.when[k] > Date.now() - 15000 && old) return false; const j = await getRoom(k); return JSON.stringify(j) !== old; }},
  mystery: dailyPage(mystery, "mystery"), connections: dailyPage(connections), three: dailyPage(three), detective: dailyPage(detective), nine: dailyPage(nine), grid: {draw: grid, ready: () => !!D.grid && !!F.names, load: loadGrid},
  perfect: {draw: perfect, ...files("teams", "dreams")}, higher: {draw: higher, ...files("decks")}, minefield: {draw: minefield, ...files("mines")}, steal: {draw: steal, ...files("drafts")}, names: {draw: names, ...files("lists")}, ...(RANK ? {rank: {draw: rank, ...files("names", "managers", "decks")}} : {}),
  standings: tablePage(standings), days: tablePage(days), numbers: tablePage(numbers)};
const redraw = () => PAGES[at.page].draw();
async function show() {
  const mine = nav, P = PAGES[at.page]; if (P.ready()) P.draw(); else paint('<p class="g-load" role="status">Loading&hellip;</p>');
  let changed; try { changed = await P.load(); } catch (e) { if (mine === nav && root() && !PAGES[at.page].ready()) trouble(e.message); return; }
  if (changed && mine === nav && root()) redraw();
}
function off() { nav++; stop(); note = ""; busy = false; if (NM && NM.on) NM = null; if (SB && !SB.done) SB = null; if (PS) PS.roll = 0; }
function open(h) {
  const m = /^game-room(?:-([a-z]+))?(?:-(\d{4}-\d\d-\d\d))?$/.exec(h) || [], page = m[1] && Object.hasOwn(PAGES, m[1]) ? m[1] : "room", who = signed() ? ME : ""; let same = at.page === page && at.date === (m[2] || null) && !at.shut;
  if (team !== who) { team = who; wipe(); cx = {key: "", order: [], sel: [], pop: -1}; q3 = {key: "", pick: null, shown: null}; suspects = []; seenNine = {key: "", n: 0}; same = false; }
  if (same) return;      // the hub is only redrawing itself: leave the game alone
  off(); suspects = []; sq = null; q3.shown = null; at = {page, date: m[2] || null, day: m[2] || (current(D.room[""]) ? D.room[""].today : null)};
  show(); requestAnimationFrame(up);
}
// phones: a game starts at its own top edge, with the hub's search and logo just above it
const up = () => { const g = root(); if (g && !at.shut && at.page !== "room" && scrollY < 4 && matchMedia("(max-width:760px)").matches) scrollTo(0, Math.round(g.getBoundingClientRect().top + scrollY)); };
const toTop = () => { scrollTo(0, 0); up(); };
const reopen = () => { off(); at = {page: at.page, date: at.date, day: at.date}; show(); };
const shut = () => { if (at.shut || !at.page) return false; off(); at.shut = 1; document.getElementById("gfw")?.remove(); return true; };
const free = () => { PS = null; perfect(); };
const ACT = {
  retry: reopen, snd: (v, b) => { snd = !snd; store("hub.gr.snd", snd ? "1" : "0"); b.textContent = `Sound ${snd ? "on" : "off"}`; b.setAttribute("aria-pressed", String(snd)); play("crack"); },
  // the words first, then where they go
  share: (v, b) => { const box = document.createElement("div"), t = b.dataset.t; box.className = "g-hint g-shr"; box.innerHTML = `<pre>${esc(t)}</pre><div class="g-row">${signed() ? '<button type="button" class="g-btn" data-gr="post">Post to League Chat</button>' : ""}<button type="button" class="g-btn ${signed() ? "g-alt" : ""}" data-gr="copy">Copy</button></div>`; box.dataset.t = t; b.closest(".g-row, .g-bmsg").after(box); b.remove(); $("button", box).focus({preventScroll: true}); },
  post: async (v, b) => { const box = b.closest(".g-shr"), r = b.parentNode; $$("button", r).forEach(x => { x.disabled = true; }); try { await api("chat_post", {room: "league", body: box.dataset.t}); r.innerHTML = '<span role="status">Posted in <a href="#talk" data-tkgo="league">League Chat</a>.</span>'; } catch (e) { $$("button", r).forEach(x => { x.disabled = false; }); toast(e.message); } },
  copy: async (v, b) => { try { await navigator.clipboard.writeText(b.closest(".g-shr").dataset.t); b.textContent = "Copied"; } catch (e) { const s = getSelection(), r = document.createRange(); r.selectNodeContents($("pre", b.closest(".g-shr"))); s.removeAllRanges(); s.addRange(r); b.textContent = "Press and hold the words to copy"; } },
  cx: (v, b) => { const n = cx.order[+v]; if (cx.sel.includes(n)) cx.sel = cx.sel.filter(x => x !== n); else if (cx.sel.length < 4) cx.sel.push(n); play("tick"); b.setAttribute("aria-pressed", String(cx.sel.includes(n))); $("#gsub").disabled = cx.sel.length !== 4; },
  cxgo: () => move({four: cx.sel.slice()}, cxSay), cxmix: () => { cx.order = mix(cx.order); redraw(); }, cxoff: () => { cx.sel = []; note = ""; redraw(); }, cxhint: () => move({hint: 1}, a => { play("tick"); redraw(); }),
  def: v => { q3.pick = +v; play("tick"); redraw(); }, defgo: () => move({def: q3.pick}), open3: () => move({open: cur().v.past.length}, a => { redraw(); }), ans: v => { stop(); answer(+v); }, nx3: () => { q3.shown = null; note = ""; redraw(); },
  who: (v, b) => { suspects = suspects.includes(v) ? suspects.filter(x => x !== v) : [...suspects, v].slice(-2); play("tick"); $$(".g-opts button").forEach(z => z.setAttribute("aria-pressed", String(suspects.includes(z.dataset.gr.slice(4))))); $("#gsub").disabled = suspects.length !== 2; },
  accuse: () => { const w = suspects; move({who: w}, a => { suspects = []; if (!a.r) { if (a.say === "no") note = `Not ${w[0]}, and not ${w[1]}.`; play("no"); } redraw(); }); }, more: () => move({more: 1}, () => { play("tick"); redraw(); }), nine: v => move({pick: cur().v.o[+v]}, a => { if (!a.r) play("no"); redraw(); }),
  sq: v => { sq = v; note = ""; redraw(); $("#gin")?.focus(); },
  psold: () => { old = !old; PS.roll = 0; redraw(); }, psteam: () => { PS.team = 0; spin(); redraw(); }, psyear: () => { PS.year = 0; spin(PS.t[0]); redraw(); }, psfree: () => { psMode = "free"; free(); toTop(); }, psday: () => { psMode = "day"; free(); toTop(); },
  pspick: v => { const [i, q] = v.split(" "), p = PS.t[2][+i], s = SLOTS.find(s => need(s) === q && !PS.f[s]); if (!p || !s) return; PS.f[s] = [p[0], p[1], p[2], p[3], PS.t[0], PS.t[1]]; PS.last = s; play("ok"); if (Object.keys(PS.f).length < 10) spin(); redraw(); if (Object.keys(PS.f).length < 10) [$(".g-mini"), $("#greel")].find(x => x && x.offsetParent)?.scrollIntoView({block: "nearest"}); else toTop(); },
  wk: (v, b) => { const i = +v, o = PS.S[i], mine = +sum(Object.values(PS.f).map(x => x[2])).toFixed(1); $$("#gsc button").forEach(z => z.setAttribute("aria-pressed", String(z === b))); $("#gwk").innerHTML = `<b>Week ${i + 1}, ${esc(o[0])} ${o[1] === "all-time" ? "all-time ten" : o[1]}: ${o[2]} to your ${mine}.</b> ${o[3] ? o[3].map(p => `${esc(p[1])} ${p[2]}`).join(", ") + "." : "The best ten off that roster."}`; },
  deck: v => { newHL(+v); redraw(); },
  hl: v => { if (HL.show || HL.over) return; if ((HL.b[2] > HL.a[2]) === (v === "1")) { HL.s++; HL.show = 1; play("ok"); redraw(); const h = HL; setTimeout(() => { if (HL !== h) return; HL.a = HL.b; HL.b = hlNext(HL.a); HL.show = 0; if (at.page === "higher" && !at.shut && root()) redraw(); }, 800); } else { HL.over = 1; play("no"); HL.nb = best("hl" + HL.k, HL.s); best("higher", HL.s); redraw(); } },
  mf: v => { const i = +v; if (MF.t[i][1]) { MF.hit.push(i); MF.p += MF.hit.length; play("tick"); if (MF.hit.length === 10) { MF.over = 1; best("minefield", MF.p); fireworks(6); play("charge"); } } else { MF.boom = i; MF.over = 2; play("no"); } redraw(); }, bank: () => { MF.over = 1; play("ok"); best("minefield", MF.p); redraw(); }, mfnew: () => { newMF(); redraw(); },
  sbgo: () => { const a = mix(F.drafts.filter(d => d[5] > d[6])), b = mix(F.drafts.filter(d => d[5] < d[6])); SB = {ok: 0, no: 0, log: [], until: performance.now() + 60000, nx: () => Math.random() < .5 ? a.pop() : b.pop()}; SB.c = SB.nx(); redraw(); },
  sb: v => { const c = SB.c, is = c[5] > c[6], ok = is === (v === "1"); ok ? SB.ok++ : SB.no++; play(ok ? "ok" : "no"); SB.log.push(`${ok ? "Right." : "Wrong."} ${esc(c[4])} ${c[0]}: ${is ? "steal" : "bust"}, ${c[5]} value from a ${c[6]} slot.`); SB.c = SB.nx(); redraw(); },
  rk: v => { RK.o.push(RK.c[+v]); play("tick"); redraw(); }, rkundo: () => { RK.o.pop(); redraw(); }, rknew: () => { newRK(); redraw(); },
  nmgo: () => { if (NM.on) return endNM(); NM.on = 1; NM.fresh = 1; NM.until = performance.now() + F.lists[NM.i][1] * 1000; redraw(); }, nmnew: () => { newNM(NM.i); redraw(); },
};
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#gr [data-gr]"); if (!b || b.disabled) return; const [k, ...v] = b.dataset.gr.split(" "); if (Object.hasOwn(ACT, k)) ACT[k](v.join(" "), b); });
document.addEventListener("change", e => { if (e.target.id === "gls") { newNM(+e.target.value); redraw(); } });
// back from another app: today's board may have moved on, and so may the day
document.addEventListener("visibilitychange", () => {
  if (document.hidden || at.shut || !at.page || !root() || busy) return; const daily = DAILY.includes(at.page) && signed();
  if (!at.date && daily && D.room[""] && !current(D.room[""])) reopen(); else if (at.page === "room" || at.page === "standings") { nav++; show(); }
});
return {open, shut};
})();
