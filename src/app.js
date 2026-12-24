/* Port of reference/maaz-online-prototype.html. Structure, numbers and behaviour follow the prototype;
   data comes from the content build instead of being hard-coded. */
import * as THREE from "three";
import profileData from "./generated/profile.json";
import projectsData from "./generated/projects.json";
import showreelData from "./generated/showreel.json";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BufferGeometryUtils } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CSSCOL, esc, gridHTML, reelChapters, toProject } from "./site/templates";

/* ===================================================================== */
const PROJECTS = projectsData.map(toProject);
const PROFILE = profileData;
const SHORT = PROFILE.shortName || PROFILE.name.split(" ")[0];
const EMAIL = PROFILE.email;
const MAILTO = EMAIL ? "mailto:" + EMAIL : "#";
const GITHUB = PROFILE.github;
const CV_URL = PROFILE.cvPath || "";
const SHOWREEL = { ...showreelData, chapters: reelChapters(showreelData) };
const SPECIALS = [
  { kind: "about", name: "About me", sub: "My studio", color: "#FFD24A" },
  { kind: "contact", name: "Contact", sub: "Radio tower", color: "#7EE08F" },
];
const TOUR = ["wahm", "kingdomland", "mars-simulation", "scifi-sim-escape", "island-of-deceit", "hack-and-slash-arpg", "contact"];
function stopInfo(i) {
  if (i < PROJECTS.length) { const p = PROJECTS[i]; return { name: p.name, sub: p.engineLabel || "Details coming soon", color: CSSCOL[p.engine], role: p.role }; }
  const sp = SPECIALS[i - PROJECTS.length]; return { name: sp.name, sub: sp.sub, color: sp.color, role: "" };
}
const REVIEWS = PROFILE.reviews;

/* ===================================================================== */
const COLORS = { unity: 0x4DB6FF, unreal: 0xFF8A3D, tbd: 0xC7A6FF };
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const app = $("app");
["cvLink", "cvLink2", "cvLink3"].forEach((id) => { if (CV_URL) $(id).href = CV_URL; else $(id).addEventListener("click", (e) => e.preventDefault()); });
if (window.matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");

/* canvas text needs the web fonts loaded first */
const fontsReady = Promise.all(
  ['400 40px "Russo One"', "500 40px Rajdhani", "600 40px Rajdhani", "700 40px Rajdhani", '400 20px "IBM Plex Mono"'].map((f) => document.fonts.load(f)),
).then(() => document.fonts.ready, () => document.fonts.ready);

let view = "drive", look = "day", cardIndex = -1;
let hooks = { onView: null, onLook: null, travel: null };
if (/[?&]debug\b/.test(location.search)) window.__ui = { openTheater, indexOf: (id) => PROJECTS.findIndex((p) => p.id === id) };

/* ---------- remembered "tried" options (per viewer) ---------- */
let tried = {};
try { tried = JSON.parse(localStorage.getItem("maaz-tried") || "{}") || {}; } catch (e) { tried = {}; }
function markTried(k) { tried[k] = true; try { localStorage.setItem("maaz-tried", JSON.stringify(tried)); } catch (e) {} refreshDots(); }
const optionButtons = () => [...document.querySelectorAll("[data-view],[data-look]")];
function refreshDots() {
  const mb = document.getElementById("menuBtn");
  if (mb) mb.classList.toggle("new", ["drive", "spectate", "simple", "day", "night", "bp"].some((k) => !tried[k]));
  optionButtons().forEach((b) => {
    const k = b.dataset.view || b.dataset.look;
    b.classList.toggle("new", !tried[k] && b.getAttribute("aria-pressed") !== "true");
  });
}

/* ---------- card ---------- */
function cine(i) {
  if (view === "simple") return;
  const st = stopInfo(i);
  $("lowT").textContent = st.name; $("lowS").textContent = [st.sub, st.role].filter(Boolean).join(" — "); $("lowBar").style.background = st.color;
  document.body.classList.add("cine"); hideHint(); $("drawer").classList.remove("open"); $("menuBtn").setAttribute("aria-expanded", "false");
}
let arrivedIdx = -1;
function showDetails(i) { if (i < PROJECTS.length) openCard(i); else openSpecial(SPECIALS[i - PROJECTS.length].kind); document.body.classList.add("paneled"); }
function leaveArrival() { arrivedIdx = -1; endTheater(); document.body.classList.remove("cine", "arrived", "paneled"); }
/* theater: a banner's video played large, with the project panel beside it */
let theaterIdx = -1, theaterMode = false;   /* mode: the visitor is watching; survives a project with no video while paging */
function openTheater(i) {
  const p = i < PROJECTS.length ? PROJECTS[i] : null;
  if (hooks.tour && document.body.classList.contains("touring")) hooks.tour.stop();
  if (view === "simple" || !p || !p.media.video) { const keep = view !== "simple" && theaterMode; endTheater(); theaterMode = keep; showDetails(i); return; }
  document.body.classList.add("theater"); theaterIdx = i; theaterMode = true;
  showDetails(i); hooks.onTheater?.();
  const v = $("thVid");
  if (v.dataset.i !== String(i)) { v.src = p.media.video; v.poster = p.media.poster || ""; v.dataset.i = String(i); }
  v.play().catch(() => {});
  v.focus({ preventScroll: true });   /* keyboard and screen-reader users land on the player */
}
function endTheater() {
  theaterIdx = -1; theaterMode = false;
  if (!document.body.classList.contains("theater")) return;
  const hadFocus = $("theater").contains(document.activeElement);
  document.body.classList.remove("theater"); $("thVid").pause();
  /* give focus back to the action bar (or the city) only if it was in the player, so view buttons keep theirs */
  if (hadFocus) { const btn = [...$("act").querySelectorAll(".btn")].find((x) => x.offsetParent !== null); (btn || $("scene")).focus({ preventScroll: true }); }
}
function actBtn(label, fn, primary, href) {
  const el = document.createElement(href ? "a" : "button"); el.className = "btn" + (primary ? " primary" : "");
  if (href) { el.href = href; if (/^http/.test(href)) { el.target = "_blank"; el.rel = "noopener"; } } else { el.type = "button"; el.addEventListener("click", fn); }
  el.textContent = label; return el;
}
/* arriving at a building: the 3D banner carries the content; a small action bar offers more */
function arrive(i) {
  if (view === "simple") { showDetails(i); return; }
  arrivedIdx = i; if (i < PROJECTS.length && typeof markVisited === "function") markVisited(i);
  cine(i); document.body.classList.add("arrived"); document.body.classList.remove("paneled");
  const act = $("act"); act.innerHTML = "";
  if (i < PROJECTS.length) {
    const p = PROJECTS[i], nx = (i + 1) % PROJECTS.length;
    if (p.media.video) { act.append(actBtn("▶ Watch the video", () => openTheater(i), true)); act.append(actBtn("Project details", () => showDetails(i))); }
    else act.append(actBtn("See full project details", () => showDetails(i), true));
    if (p.links.length) act.append(actBtn(p.links[0].label, null, false, p.links[0].href));
    if (!document.body.classList.contains("touring")) act.append(actBtn("Next: " + PROJECTS[nx].name + " →", () => goTo(nx)));
  } else if (SPECIALS[i - PROJECTS.length].kind === "about") {
    act.append(actBtn("Read more about me", () => showDetails(i), true));
    act.append(actBtn("Download CV", null, false, CV_URL || "#"));
    act.append(actBtn("Contact me →", () => { if (hooks.driveTo) hooks.driveTo(PROJECTS.length + 1); }));
  } else {
    act.append(actBtn("Email me", null, true, MAILTO));
    act.append(actBtn("Start a project", null, false, MAILTO + "?subject=New%20project"));
    act.append(actBtn("GitHub", null, false, GITHUB));
  }
  const leave = document.createElement("button"); leave.type = "button"; leave.className = "btn"; leave.textContent = "Keep exploring"; leave.addEventListener("click", leaveArrival); act.append(leave);
}
function openStop(i) { arrive(i); }
function openSpecial(kind) {
  cardIndex = -1; let h = "";
  if (kind === "about") {
    $("cTitle").textContent = "About me"; $("cMeta").textContent = "Game developer, Unity and Unreal Engine, " + PROFILE.yearsExperience + "+ years";
    h += '<p class="note">I build gameplay systems and real-time worlds, then make them run fast on PC, mobile and the web. I have shipped mobile games, a WebGL metaverse, Unreal simulations and open-world city projects.</p>';
    h += '<div class="meta">What I work with</div><div class="sv-chips"><span>Unity</span><span>Unreal Engine 5</span><span>C#</span><span>C++</span><span>Blueprints</span><span>WebGL</span><span>iOS and Android</span><span>Multiplayer</span><span>Firebase</span><span>AWS S3</span></div>';
    const edu = PROFILE.education[0];
    if (edu) h += '<dl class="facts"><dt>Education</dt><dd>' + esc(edu.degree + ", " + edu.school + ", " + edu.period.split(/\s*[–-]\s*/).pop()) + "</dd></dl>";
    const r = REVIEWS[0]; if (r) h += '<div class="meta">What a client said</div><p class="note">“' + esc(r.short) + "” <br>★★★★★ " + esc(r.source) + "</p>";
    h += '<div class="card-actions"><a class="btn primary" href="' + (CV_URL || "#") + '">Download CV</a><a class="btn" href="' + esc(MAILTO) + '">Email me</a></div>';
  } else {
    $("cTitle").textContent = "Contact"; $("cMeta").textContent = "Freelance projects and full-time roles";
    h += '<p class="note">Building a game in Unity or Unreal? Tell me what you are making and where you are stuck.</p>';
    h += '<div class="card-actions"><a class="btn primary" href="' + esc(MAILTO) + '?subject=New%20project">Start a project</a><a class="btn" href="' + esc(MAILTO) + '">Email me</a><a class="btn" href="' + esc(GITHUB) + '" target="_blank" rel="noopener">GitHub</a></div>';
  }
  $("cBody").innerHTML = h; $("card").classList.add("show"); $("shade").classList.add("show");
  cine(PROJECTS.length + SPECIALS.findIndex((x) => x.kind === kind));
}
function openCard(i) {
  const p = PROJECTS[i]; cardIndex = i; if (typeof markVisited === "function") markVisited(i); cine(i);
  const bp = look === "bp";
  $("cTitle").textContent = p.name;
  $("cMeta").textContent = [p.engineLabel, p.platform, p.company, p.year].filter(Boolean).join(", ") || "Details coming soon";
  let h = "";
  if (p.visibility === "pending") h += '<p class="note">In development. Footage and details will be shared once the studio approves them.</p>';
  else if (!p.role && !p.built.length) h += '<p class="note">Details for this project are coming soon.</p>';
  else if (bp) {
    h += '<dl class="facts"><dt>Role</dt><dd>' + esc(p.role) + "</dd></dl>";
    if (p.stack.length) h += '<div class="meta">How I built it, top layer first</div><div class="stack">' + p.stack.map((s) => "<div><b>" + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>").join("") + "</div>";
  } else {
    if (view !== "simple" && theaterIdx === i) h += "";
    else if (p.media.video) h += '<div class="media"><video src="' + esc(p.media.video) + '" ' + (p.media.poster ? 'poster="' + esc(p.media.poster) + '" ' : "") + "controls playsinline preload=\"metadata\"></video></div>";
    else if (p.media.poster) h += '<div class="media"><img src="' + esc(p.media.poster) + '" alt="' + esc(p.name) + ' screenshot"></div>';
    else h += '<div class="media">Footage coming soon</div>';
    if (p.summary) h += '<p class="note">' + esc(p.summary) + "</p>";
    h += '<dl class="facts"><dt>My role</dt><dd>' + esc(p.role) + "</dd>" + (p.results ? "<dt>Results</dt><dd>" + esc(p.results) + "</dd>" : "") + "</dl>";
    if (p.built.length) h += '<div class="meta">What I built</div><ul>' + p.built.map((b) => "<li>" + esc(b) + "</li>").join("") + "</ul>";
    if (p.links.length) h += '<div class="card-actions">' + p.links.map((l) => '<a class="btn" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + "</a>").join("") + "</div>";
  }
  $("cBody").innerHTML = h;
  $("card").classList.add("show"); $("shade").classList.add("show");
}
function closeCard() {
  const hadPanel = $("card").classList.contains("show");
  $("card").classList.remove("show"); $("shade").classList.remove("show"); cardIndex = -1; document.body.classList.remove("paneled"); endTheater();
  if (!hadPanel || view === "simple" || arrivedIdx < 0) leaveArrival();
}
function goTo(i) {
  if (view === "drive" && hooks.driveTo) hooks.driveTo(i);
  else { if (theaterIdx >= 0 || theaterMode) openTheater(i); else openCard(i); if (view === "spectate" && hooks.focus) hooks.focus(i); }
}
$("cClose").addEventListener("click", closeCard);
$("cNext").addEventListener("click", () => goTo((Math.max(cardIndex, 0) + 1) % PROJECTS.length));
$("cPrev").addEventListener("click", () => goTo((Math.max(cardIndex, 0) - 1 + PROJECTS.length) % PROJECTS.length));
$("c3d").addEventListener("click", () => { const i = cardIndex; setView("drive"); if (hooks.travel) hooks.travel(i, true); });

/* ---------- simple view (2D site): markup is pre-rendered at build time; this wires it up ---------- */
let filter = "all";
function renderGrid() { $("sGrid").innerHTML = gridHTML(PROJECTS, filter); watchSimpleVideos(); }
const svMore = $("svMore");
if (svMore) svMore.addEventListener("click", (e) => {
  const box = $("svReview"); box.classList.toggle("open"); const o = box.classList.contains("open");
  e.target.setAttribute("aria-expanded", String(o)); e.target.textContent = o ? "Show less" : "Read full review";
});
document.querySelectorAll(".filters button").forEach((b) => b.addEventListener("click", () => {
  filter = b.dataset.f;
  document.querySelectorAll(".filters button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderGrid();
}));
$("simple").addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]"), op = e.target.closest("[data-open]"), d3 = e.target.closest("[data-3d]"), card = e.target.closest("[data-card]");
  if (go) { const t = $(go.dataset.go); if (t) t.scrollIntoView({ block: "start" }); }
  if (op) openCard(+op.dataset.open);
  if (d3) enter3D(+d3.dataset["3d"]);
  if (card) enter3D(+card.dataset.card);
  const ch = e.target.closest("[data-ch]");
  if (ch) { const c = SHOWREEL.chapters[+ch.dataset.ch], v = $("svReelVid"), i = PROJECTS.findIndex((p) => p.id === c.id);
    if (v && c.at != null) { v.currentTime = c.at; v.play().catch(() => {}); } else if (i >= 0) enter3D(i); }
});
$("shade").addEventListener("click", () => closeCard());

/* 1-page site videos: featured videos autoplay (muted) while on screen; project cards play on hover like YouTube,
   or, on touch screens, while the card is mostly in view */
const coarse = window.matchMedia("(pointer: coarse)").matches;
function cardVideo(media, on) {
  let v = media.querySelector("video.hover");
  if (on && !v) {
    v = document.createElement("video"); v.className = "hover"; v.src = media.dataset.hover; v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
    v.addEventListener("playing", () => v.classList.add("on")); media.append(v);
  }
  if (!v) return;
  if (on) v.play().catch(() => {}); else { v.classList.remove("on"); v.pause(); v.remove(); }
}
/* a plain on-screen check, run on scroll, resize and view changes: no reliance on IntersectionObserver timing */
function shownRatio(el) {
  const r = el.getBoundingClientRect(); if (!r.height) return 0;
  return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
}
function watchSimpleVideos() {
  const on = (el) => view === "simple" && shownRatio(el) >= 0.6;
  document.querySelectorAll("#simple video[data-auto]").forEach((v) => { if (on(v)) { if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); });
  if (coarse) document.querySelectorAll("#sGrid .sv-media[data-hover]").forEach((m) => cardVideo(m, on(m)));
}
let svTick = 0;
$("simple").addEventListener("scroll", () => { clearTimeout(svTick); svTick = setTimeout(watchSimpleVideos, 120); }, { passive: true });
window.addEventListener("resize", () => { clearTimeout(svTick); svTick = setTimeout(watchSimpleVideos, 120); });
$("sGrid").addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse") return;
  const m = e.target.closest(".sv-card")?.querySelector(".sv-media[data-hover]"); if (m && !m.contains(e.relatedTarget)) cardVideo(m, true);
});
$("sGrid").addEventListener("pointerout", (e) => {
  if (e.pointerType !== "mouse") return;
  const card = e.target.closest(".sv-card"); if (!card || card.contains(e.relatedTarget)) return;
  const m = card.querySelector(".sv-media[data-hover]"); if (m) cardVideo(m, false);
});
watchSimpleVideos();
const reelVid = $("svReelVid");
if (reelVid) reelVid.addEventListener("timeupdate", () => {
  let on = -1; SHOWREEL.chapters.forEach((c, k) => { if (c.at != null && reelVid.currentTime >= c.at - 0.05) on = k; });
  document.querySelectorAll("#svChapters [data-ch]").forEach((b) => b.classList.toggle("on", +b.dataset.ch === on));
});

/* ---------- 2D → 3D bridge, visited tracker, toast, first-visit choice ---------- */
let simpleScroll = 0, has3D = true;
function enter3D(i) {
  if (!has3D) { if (i >= 0) openCard(i); return; }
  simpleScroll = $("simple").scrollTop;
  const name = i >= 0 ? stopInfo(i).name : "the city";
  $("warpT").textContent = i >= 0 ? "Driving to " + name + "…" : "Entering the city…";
  $("warp").classList.add("show");
  setTimeout(() => {
    setView("drive");
    if (i >= 0 && hooks.travel) hooks.travel(i, true);
    $("warp").classList.remove("show");
  }, reduceMotion ? 0 : 650);
}
let visited = new Set();
try { visited = new Set(JSON.parse(localStorage.getItem("maaz-visited") || "[]")); } catch (e) {}
let toastTimer = 0;
function toast(title, body, buttons) {
  $("toastT").textContent = title; $("toastB").textContent = body;
  const row = $("toastRow"); row.innerHTML = "";
  buttons.forEach(([label, fn, primary]) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn" + (primary ? " primary" : ""); b.textContent = label; b.addEventListener("click", () => { $("toast").classList.remove("show"); fn(); }); row.append(b); });
  $("toast").classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("show"), 10000);
}
function updateTrip() {
  const seen = PROJECTS.filter((p) => visited.has(p.id)).length;
  $("tripText").textContent = seen + " of " + PROJECTS.length + " projects visited";
  $("tripBar").style.width = (seen / PROJECTS.length * 100) + "%";
  const chip = $("tripChip"); chip.hidden = seen === 0; chip.textContent = seen + " / " + PROJECTS.length + " visited";
}
function markVisited(i) {
  if (view === "simple" || visited.has(PROJECTS[i].id)) return;
  visited.add(PROJECTS[i].id); try { localStorage.setItem("maaz-visited", JSON.stringify([...visited])); } catch (e) {}
  updateTrip();
  const seen = PROJECTS.filter((p) => visited.has(p.id)).length;
  if (seen === 3) toast("Nice, 3 down.", "Want to see all " + PROJECTS.length + " projects at once? The 1-page site has everything.", [["Open the 1-page site", () => setView("simple"), true], ["Keep driving", () => {}]]);
  if (seen === PROJECTS.length) toast("You explored the whole city.", "Thanks for visiting every building. Here is my CV, or just say hi.", [["Download CV", () => $("cvLink").click(), true], ["Email me", () => { location.href = MAILTO; }]]);
}
updateTrip();
function showChoice() { $("choice").classList.add("show"); const f = document.querySelector("#choice .opt"); if (f) f.focus(); }
document.querySelectorAll("[data-choose]").forEach((b) => b.addEventListener("click", () => {
  const v = b.dataset.choose; try { localStorage.setItem("maaz-choice", v); } catch (e) {}
  $("choice").classList.remove("show"); setView(v);
}));
$("svEnter").addEventListener("click", () => enter3D(-1));
$("svEnter2").addEventListener("click", () => enter3D(-1));
$("menuBtn").addEventListener("click", () => { const d = $("drawer"), o = !d.classList.contains("open"); d.classList.toggle("open", o); $("menuBtn").setAttribute("aria-expanded", String(o)); if (o) hideHint(); });
document.querySelectorAll("[data-stop]").forEach((b) => b.addEventListener("click", () => {
  const i = PROJECTS.length + SPECIALS.findIndex((x) => x.kind === b.dataset.stop);
  if (view !== "drive") setView("drive");
  if (hooks.driveTo) hooks.driveTo(i); else showDetails(i);
}));
$("tourBtn").addEventListener("click", () => { if (hooks.tour) hooks.tour.start(); });
$("tourNext").addEventListener("click", () => { if (hooks.tour) hooks.tour.next(); });
$("tourExit").addEventListener("click", () => { if (hooks.tour) hooks.tour.stop(); });

/* ---------- view + look ---------- */
function setView(v) {
  if (v === view && document.body.classList.contains("view-" + v)) return;
  endTheater(); view = v;
  document.body.classList.remove("view-drive", "view-spectate", "view-simple");
  document.body.classList.add("view-" + v);
  document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
  if (v !== "simple") { closeCard(); leaveArrival(); } else { $("simple").scrollTop = simpleScroll; }
  markTried(v); hideHint(); scheduleHint(12000);
  if (hooks.onView) hooks.onView(v);
  setTimeout(watchSimpleVideos, 60);   /* start or stop the 1-page videos for the new view */
}
function setLook(l) {
  look = l;
  document.body.classList.toggle("bp", l === "bp"); document.body.classList.toggle("day", l === "day");
  document.querySelectorAll("[data-look]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.look === l)));
  if (cardIndex >= 0) openCard(cardIndex);
  markTried(l); hideHint(); scheduleHint(12000);
  if (hooks.onLook) hooks.onLook(l);
}
document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
document.querySelectorAll("[data-look]").forEach((b) => b.addEventListener("click", () => setLook(b.dataset.look)));

/* ---------- hints: point at options not tried yet ---------- */
const HINTS = {
  spectate: "See the whole city from above. Try Spectate: drag to orbit and click any building.",
  simple: "Prefer no 3D? Simple view lists every project on one page.",
  bp: "Curious how each game is built? Switch to Blueprint to see the layers and my qualifications.",
  drive: "Want to explore it like a game? Try Drive and cruise to each building.",
  night: "See the city after dark. Switch to Night for the lit towers.",
  day: "Back to daylight? Switch to Day.",
};
let hintKey = null, hintTimer = 0, hintHide = 0, introOver = false; const dismissed = new Set();
function nextHintKey() {
  const order = ["spectate", "simple", "bp", "night", "drive", "day"];
  const open = order.filter((k) => !tried[k] && k !== view && k !== look);
  if (open.length && open.every((k) => dismissed.has(k))) dismissed.clear();
  return open.find((k) => !dismissed.has(k)) || null;
}
function hideHint() { $("hint").classList.remove("show"); optionButtons().forEach((b) => b.classList.remove("hint")); hintKey = null; clearTimeout(hintHide); }
function scheduleHint(ms) { clearTimeout(hintTimer); if (introOver) hintTimer = setTimeout(showHint, ms); }
function showHint() {
  const k = nextHintKey(); if (!k || $("card").classList.contains("show") || document.body.classList.contains("arrived") || $("choice").classList.contains("show")) { if (k) scheduleHint(15000); return; }
  let btn = [...document.querySelectorAll('.seg [data-view="' + k + '"], .seg [data-look="' + k + '"]')].find((x) => x.offsetParent !== null);
  if (!btn && view !== "simple") btn = $("menuBtn");
  if (!btn || document.body.classList.contains("cine") || document.body.classList.contains("touring")) { scheduleHint(15000); return; }
  hintKey = k; $("hintText").textContent = HINTS[k];
  const hint = $("hint"); hint.classList.add("show"); btn.classList.add("hint");
  const r = btn.getBoundingClientRect(), a = app.getBoundingClientRect(), w = hint.offsetWidth;
  let left = r.left + r.width / 2 - w / 2 - a.left; left = Math.max(10, Math.min(a.width - w - 10, left));
  hint.style.left = left + "px"; hint.style.top = (r.bottom - a.top + 14) + "px";
  hint.style.setProperty("--ax", (r.left + r.width / 2 - a.left - left) + "px");
  hintHide = setTimeout(() => { if (hintKey) dismissed.add(hintKey); hideHint(); scheduleHint(25000); }, 11000);
}
$("hintTry").addEventListener("click", () => { const k = hintKey; hideHint(); if (k === "bp" || k === "night" || k === "day") setLook(k); else if (k) setView(k); });
$("hintNo").addEventListener("click", () => { if (hintKey) dismissed.add(hintKey); hideHint(); scheduleHint(30000); });
window.addEventListener("resize", () => { if ($("hint").classList.contains("show")) { const k = hintKey; hideHint(); hintKey = k; showHint(); } });
refreshDots();

/* ---------- keyboard (global) ---------- */
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.code === "KeyV") { const order = ["drive", "spectate", "simple"]; setView(order[(order.indexOf(view) + 1) % 3]); }
  if (e.code === "KeyB") setLook(look === "bp" ? "night" : "bp");
  if (e.code === "Escape") closeCard();
});

/* ---------- WebGL check ---------- */
let gl = true;
try { const c = document.createElement("canvas"); gl = !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl"))); } catch (e) { gl = false; }
if (!gl) {
  $("loader").classList.add("gone");
  document.querySelectorAll('[data-view="drive"],[data-view="spectate"]').forEach((b) => { b.disabled = true; b.title = "3D views need WebGL, which this browser has turned off."; });
  introOver = true; has3D = false; setView("simple");
  $("svCityWrap").classList.add("flat"); $("svCityWrap").innerHTML = "The live 3D city needs WebGL, which this browser has turned off.";
  document.querySelectorAll("[data-3d]").forEach((b) => b.remove());
}

/* ---------------- 3D ---------------- */
if (gl) startCity();

function startCity() {
const canvas = $("scene");
/* phones and tablets: lower pixel ratio, no real-time shadows and no edge smoothing (it costs a phone's graphics chip a great deal, and
   on a dense phone screen its absence hardly shows), to keep the frame rate up */
const LOWPOWER = window.matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 820;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOWPOWER, powerPreference: "high-performance" });
/* PR_MAX is the sharpest the picture is drawn, PR_MIN the softest tuneQuality() may take it to on a device that cannot keep up */
const PR_MAX = Math.min(window.devicePixelRatio || 1, LOWPOWER ? 1.5 : 2), PR_MIN = Math.min(PR_MAX, LOWPOWER ? 0.75 : 1);
renderer.setPixelRatio(PR_MAX);
const scene = new THREE.Scene();
const NIGHT = new THREE.Color(0x070A12), BLUE = new THREE.Color(0x0B2447);
/* day sky: a large gradient dome (more reliable than a background texture) */
const skyGeo = new THREE.SphereGeometry(700, 32, 16), skyCols = [];
const cTop = new THREE.Color(0x4E9BD8), cMid = new THREE.Color(0xA9D3F0), cLow = new THREE.Color(0xEAF2F4), tmpC = new THREE.Color();
for (let k = 0; k < skyGeo.attributes.position.count; k++) {
  const y = skyGeo.attributes.position.getY(k) / 700;
  if (y > 0.25) tmpC.copy(cMid).lerp(cTop, Math.min((y - 0.25) / 0.6, 1)); else tmpC.copy(cLow).lerp(cMid, Math.max(y + 0.05, 0) / 0.3);
  skyCols.push(tmpC.r, tmpC.g, tmpC.b);
}
skyGeo.setAttribute("color", new THREE.Float32BufferAttribute(skyCols, 3));
const skyDome = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
skyDome.renderOrder = -1; scene.add(skyDome);
const DAYSKY = new THREE.Color(0xA9D3F0);
const FOG = { day: new THREE.Fog(0xE3EEF3, 220, 820), night: new THREE.FogExp2(0x070A12, 0.0038), bp: new THREE.FogExp2(0x0B2447, 0.0035) };
/* ground layers (roads 0.05/0.10, zebras 0.115/0.135, painted marks 0.15/0.17, rings 0.2) sit a few cm apart; the near plane is raised in Spectate so depth
   precision at overview distance can still separate them (a 0.1 near plane made them z-fight and flicker) */
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1600);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const hemi = new THREE.HemisphereLight(0x6680bb, 0x0a0c14, 0.55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0x9aaee0, 0.55); sun.position.set(90, 160, 60); scene.add(sun); scene.add(sun.target);
sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.near = 10; sc.far = 420 * 1.25; sun.shadow.bias = -0.0008;
const amb = new THREE.AmbientLight(0x223047, 0.5); scene.add(amb);

/* one extra street row (Unreal and personal) holds the six projects added after the prototype */
const PITCH = 58, NX = 5, NZ = 5, HALF = 11, LOT = PITCH - 18, PAD_Z = LOT / 2 + 6;   /* roads stay 18 wide; LOT = the slab each building stands on */
const lotCenter = (i, j) => new THREE.Vector3((i - (NX - 1) / 2) * PITCH, 0, (j - (NZ - 1) / 2) * PITCH);
const EX = NX / 2 * PITCH + 18, EZ = NZ / 2 * PITCH + 18, EXTENT = Math.max(EX, EZ), SCALE = EXTENT / 133;   /* 133 = the old city's extent, for scaling world-wide numbers */
FOG.day.near *= SCALE; FOG.day.far *= SCALE; FOG.night.density /= SCALE; FOG.bp.density /= SCALE;
sc.left = -(EXTENT + 20); sc.right = EXTENT + 20; sc.top = EXTENT + 20; sc.bottom = -(EXTENT + 20); sc.updateProjectionMatrix();
/* districts = portfolio sections, one per row */
/* lots are filled in project order (favourites first, projects without video last): the row facing the spawn first, then outward */
const SPECIAL_LOTS = { about: [3, 1], contact: [4, 1] }, PARK_LOTS = [[4, 4]], PLAZA_LOT = [3, 4];
const DISTRICTS = ["Coming soon", "More projects", "More projects", "Favourites", "Highlights"];   /* by row: back (0) to the plaza row (4) */
const LAYOUT = {};
{
  const taken = new Set([...Object.values(SPECIAL_LOTS), ...PARK_LOTS, PLAZA_LOT].map(([a, b]) => a + "," + b)), free = [];
  /* the row the ship faces at spawn first, then the plaza's own row, then further back */
  for (const j of [NZ - 2, NZ - 1, ...Array.from({ length: NZ - 2 }, (_, k) => NZ - 3 - k)]) {
    const row = [];
    for (let i = 0; i < NX; i++) if (!taken.has(i + "," + j)) row.push([i, j]);
    row.sort((a, b) => Math.abs(a[0] - PLAZA_LOT[0]) - Math.abs(b[0] - PLAZA_LOT[0]) || a[0] - b[0]);   /* nearest the plaza first */
    free.push(...row);
  }
  PROJECTS.forEach((p, k) => { LAYOUT[p.id] = free[k] || [0, 0]; });
}

/* materials that change with the look: every swappable mesh keeps {day, night} in userData.mats */
const bpMat = new THREE.MeshBasicMaterial({ color: 0x1C4A80, transparent: true, opacity: 0.55 });
const swappables = [];
function dual(mesh, day, night) { mesh.userData.mats = { day, night }; swappables.push(mesh); return mesh; }
const edgeMat = new THREE.LineBasicMaterial({ color: 0x9CC4FF });
const edgeList = [];
function withEdges(mesh) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat); e.visible = false; mesh.add(e); edgeList.push(e); return mesh; }

/* ground, roads, sidewalks */
/* a tileable speckled texture: `n` dots between the greys `lo` and `hi` on a ground of `base`, with `blot` soft blotches. It multiplies a
   material's colour, so the material's colour is set a little lighter than the surface should look */
function speckle(base, n, lo, hi, seed, blot) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); let sd = seed; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647;
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < blot; k++) { const x = rnd() * 256, y = rnd() * 256, rad = 18 + rnd() * 40, v = rnd() < 0.5 ? lo : hi;
    [-256, 0, 256].forEach((ox) => [-256, 0, 256].forEach((oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, `rgba(${v},${v},${v},0.16)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); })); }
  for (let k = 0; k < n; k++) { const v = Math.round(lo + rnd() * (hi - lo)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + (rnd() < 0.25 ? 1 : 0), 1 + (rnd() < 0.25 ? 1 : 0)); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const tileUV = (geo, u, v) => { const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * u, uv.getY(k) * v); };   /* repeats a texture u by v times across a plane */
const sandTex = speckle(232, 3600, 190, 255, 11, 30), asphaltTex = speckle(205, 5200, 150, 250, 7, 26);
const groundMats = { day: new THREE.MeshStandardMaterial({ color: 0xE2BE88, roughness: 1, map: sandTex }), night: new THREE.MeshStandardMaterial({ color: 0x131A28, roughness: 1, map: sandTex }) };
const groundBp = new THREE.MeshBasicMaterial({ color: 0x123A6B });
const LX = EX + 26, LZ = EZ + 26;   /* land half-size: city + promenade + beach */
const ground = dual(new THREE.Mesh(new THREE.PlaneGeometry(LX * 2, LZ * 2), groundMats.day), groundMats.day, groundMats.night);
tileUV(ground.geometry, LX * 2 / 22, LZ * 2 / 22); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(EXTENT * 2, 46, 0x6FA8FF, 0x2E5E9A); grid.position.y = 0.06; grid.visible = false; scene.add(grid);

const roadMats = { day: new THREE.MeshStandardMaterial({ color: 0x5A5E66, roughness: 0.95, map: asphaltTex }), night: new THREE.MeshStandardMaterial({ color: 0x1E2739, roughness: 1, map: asphaltTex }) };
const walkMats = { day: new THREE.MeshStandardMaterial({ color: 0xD3CCC0, roughness: 1 }), night: new THREE.MeshStandardMaterial({ color: 0x1C2436, roughness: 1 }) };
const world = new THREE.Group(); scene.add(world);
const dayOnly = [], nightOnly = [], notBp = [];
for (let k = 0; k <= NZ; k++) { const r = (k - NZ / 2) * PITCH;
  const a = dual(new THREE.Mesh(new THREE.PlaneGeometry(EX * 2, 18), roadMats.day), roadMats.day, roadMats.night); tileUV(a.geometry, EX * 2 / 14, 18 / 14); a.rotation.x = -Math.PI / 2; a.position.set(0, 0.05, r); a.receiveShadow = true; world.add(a); notBp.push(a); }
for (let k = 0; k <= NX; k++) { const r = (k - NX / 2) * PITCH;
  const b = dual(new THREE.Mesh(new THREE.PlaneGeometry(18, EZ * 2), roadMats.day), roadMats.day, roadMats.night); tileUV(b.geometry, 18 / 14, EZ * 2 / 14); b.rotation.x = -Math.PI / 2; b.position.set(r, 0.10, 0); b.receiveShadow = true; world.add(b); notBp.push(b); }
/* plots: sidewalk slab + green plot outline (KingdomLand-style land grid) */
/* the lawn sits 0.03 above the slab and is pulled toward the camera in depth, so it never shimmers against the slab from far away */
const lawnOffset = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
const lawnMats = { day: new THREE.MeshStandardMaterial({ color: 0x8CC56B, roughness: 1, ...lawnOffset }), night: new THREE.MeshStandardMaterial({ color: 0x14261A, roughness: 1, ...lawnOffset }) };
const plotLineMat = new THREE.LineBasicMaterial({ color: 0x2FBF63 });
const lawnAt = {};   /* each lot's plain lawn, by "i,j": the street kit swaps it for a mown one */
const slabGeos = [], plotLinePts = [];   /* every lot's slab is one mesh and every plot outline one set of lines: a mesh apiece was fifty draw calls */
for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
  const c = lotCenter(i, j);
  { const sg = new THREE.BoxGeometry(LOT, 0.3, LOT); sg.translate(c.x, 0.15, c.z); slabGeos.push(sg); }
  const lawn = dual(new THREE.Mesh(new THREE.PlaneGeometry(LOT - 6, LOT - 6), lawnMats.day), lawnMats.day, lawnMats.night); lawn.rotation.x = -Math.PI / 2; lawn.position.set(c.x, 0.33, c.z); lawn.receiveShadow = true; world.add(lawn); notBp.push(lawn); lawnAt[i + "," + j] = lawn;
  const o = LOT / 2 - 0.4, pts = [[-o, -o], [o, -o], [o, o], [-o, o]].map(([dx, dz]) => new THREE.Vector3(c.x + dx, 0.34, c.z + dz));
  for (let q = 0; q < 4; q++) plotLinePts.push(pts[q], pts[(q + 1) % 4]);
}
{ const slabs = dual(new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(slabGeos), walkMats.day), walkMats.day, walkMats.night); slabs.receiveShadow = true; world.add(slabs); notBp.push(slabs);
  const outlines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(plotLinePts), plotLineMat); world.add(outlines); dayOnly.push(outlines); }

/* ---------- street and ground detail ----------
   On every stretch of street between two junctions: a double yellow centre line, lane-edge lines, stop lines, parking bays where cars park,
   two drains and a manhole with an iron rim, an arrow in each lane, repair patches and cracks, and on the east-west streets a green bike
   lane along each kerb. In the middle of each inner junction, a yellow box; where a crossing meets a lot's pavement, a yellow tactile strip. On every lot: a kerb round the edge and paving on the strip inside it; a lot with a building also gets a paved
   path from the street to its door. Everything is merged into one mesh per colour, five in all. Marks are flat, a few centimetres above the
   road like the zebras, and pulled toward the camera in depth so they do not flicker against it. */
{
  const SEG = PITCH / 2 - 13.5;   /* half the length of street between two zebra crossings */
  const white = [], yellow = [], dark = [], kerb = [], tiles = [], green = [], patch = [], worn = [], metal = [], tact = [];
  /* a flat triangle, drawn both ways round so it shows from above whatever order its corners come in */
  const tri = (x0, z0, x1, z1, x2, z2, y) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z1, x2, y, z2], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.setIndex([0, 1, 2, 0, 2, 1]); return g; };
  const flat = (w, d, x, y, z) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
  const tile = (w, d, x, y, z) => { const g = flat(w, d, x, y, z), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 2.4, uv.getY(k) * d / 2.4); tiles.push(g); };   /* paving slabs 1.2 across wherever they are laid */
  /* one stretch of street: `alongX` when it runs east-west, `r` where its centre line lies, `m` the middle of the stretch */
  const stretch = (alongX, r, m) => {
    const y = alongX ? 0.15 : 0.17;
    /* a mark `len` long and `wid` wide, `a` along the street and `off` from its centre line */
    const mark = (list, len, wid, a, off) => list.push(alongX ? flat(len, wid, a, y, r + off) : flat(wid, len, r + off, y, a));
    [-0.3, 0.3].forEach((o) => mark(yellow, SEG * 2, 0.2, m, o));
    const edge = alongX ? 7.3 : 6.2; [-edge, edge].forEach((o) => mark(white, SEG * 2, 0.18, m, o));
    if (!alongX) for (let k = 0; k <= 5; k++) [-1, 1].forEach((sd) => mark(white, 0.16, 2.6, m - SEG + k * 6.2, sd * 7.5));   /* parking bays, on the streets where cars park */
    const keep = alongX ? 1 : -1;   /* traffic keeps right: each direction stops at the far end of its own half of the street */
    mark(white, 0.7, 5.6, m + SEG - 0.8, keep * 3.2); mark(white, 0.7, 5.6, m - SEG + 0.8, -keep * 3.2);
    dark.push(new THREE.CircleGeometry(0.8, 14).rotateX(-Math.PI / 2).translate(alongX ? m - 5 : r - 3.4, y, alongX ? r - 3.4 : m - 5));
    [[-9, -8.6], [9, 8.6]].forEach(([a, o]) => mark(dark, 1.4, 0.45, m + a, o));
    const at = (a, off) => alongX ? [a, r + off] : [r + off, a];   /* a place on this street as [x, z] */
    const lay2 = (list, len, wid, a, off, dy) => list.push(alongX ? flat(len, wid, a, y + dy, r + off) : flat(wid, len, r + off, y + dy, a));   /* a mark a little above or below the others */
    let sd = Math.abs(Math.round(r * 13 + m * 7)) + 3; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647;
    /* an arrow in each lane before its stop line: a shaft and a head, pointing the way the traffic goes */
    [[1, keep], [-1, -keep]].forEach(([dir, side]) => { const a = m + dir * (SEG - 7.5), off = side * 3.2; mark(white, 2.4, 0.34, a - dir * 0.7, off);
      const [x0, z0] = at(a + dir * 2.1, off), [x1, z1] = at(a + dir * 0.5, off - 0.75), [x2, z2] = at(a + dir * 0.5, off + 0.75); white.push(tri(x0, z0, x1, z1, x2, z2, y)); });
    /* a green bike lane along each kerb of the east-west streets (the north-south ones park cars there), with a bicycle painted on it now and then */
    if (alongX) [-1, 1].forEach((s) => { mark(green, SEG * 2, 1.3, m, s * 8.15);
      [-9, 0, 9].forEach((o) => { [-0.4, 0.4].forEach((w) => { const [x, z] = at(m + o + w, s * 8.15); white.push(new THREE.RingGeometry(0.2, 0.29, 12).rotateX(-Math.PI / 2).translate(x, y + 0.012, z)); });
        lay2(white, 0.8, 0.07, m + o, s * 8.15, 0.012); lay2(white, 0.07, 0.34, m + o - 0.12, s * 8.15 - 0.17 * s, 0.012); }); });
    /* repairs: patches of newer and older asphalt, and a crack or two, under the paint */
    for (let k = 0; k < 3; k++) lay2(k % 2 ? worn : patch, 1.6 + rnd() * 2.2, 0.9 + rnd() * 1.1, m + (rnd() - 0.5) * SEG * 1.5, (rnd() - 0.5) * 9, -0.006);
    for (let k = 0; k < 2; k++) { const [x, z] = at(m + (rnd() - 0.5) * SEG * 1.6, (rnd() - 0.5) * 10); patch.push(new THREE.PlaneGeometry(1.5 + rnd() * 2.5, 0.07).rotateX(-Math.PI / 2).rotateY(rnd() * Math.PI).translate(x, y - 0.006, z)); }
    const [mx, mz] = at(m - 5, -3.4); metal.push(new THREE.RingGeometry(0.8, 1, 16).rotateX(-Math.PI / 2).translate(mx, y, mz));   /* an iron rim round the manhole */
  };
  /* a yellow box with a cross-hatch in the middle of every junction that has streets on all four sides, and yellow tactile strips at every
     junction, where the crossings meet a lot's pavement */
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const X = (i - NX / 2) * PITCH, Z = (j - NZ / 2) * PITCH, y = 0.17, S = 6.2, inner = i > 0 && i < NX && j > 0 && j < NZ;
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => { if (Math.abs(X + sx * 29) > NX / 2 * PITCH || Math.abs(Z + sz * 29) > NZ / 2 * PITCH) return;   /* no lot on that corner */
      tact.push(flat(2.6, 0.7, X + sx * 11.5, 0.335, Z + sz * 10.2), flat(0.7, 2.6, X + sx * 10.2, 0.335, Z + sz * 11.5)); }));
    if (!inner) continue;
    [[0, -S, S * 2, 0.16], [0, S, S * 2, 0.16], [-S, 0, 0.16, S * 2], [S, 0, 0.16, S * 2]].forEach(([x, z, w, d]) => yellow.push(flat(w, d, X + x, y, Z + z)));
    for (let c = -9; c <= 9; c += 3) [1, -1].forEach((sg) => { const x0 = Math.max(-S, c - S), x1 = Math.min(S, c + S), xm = (x0 + x1) / 2, len = (x1 - x0) * Math.SQRT2; if (len < 0.5) return;
      yellow.push(new THREE.PlaneGeometry(len, 0.14).rotateX(-Math.PI / 2).rotateY(-sg * Math.PI / 4).translate(X + xm, y, Z + sg * (xm - c))); }); }
  for (let k = 0; k <= NZ; k++) for (let i = 0; i < NX; i++) stretch(true, (k - NZ / 2) * PITCH, lotCenter(i, 0).x);
  for (let k = 0; k <= NX; k++) for (let j = 0; j < NZ; j++) stretch(false, (k - NX / 2) * PITCH, lotCenter(0, j).z);
  const open = [...PARK_LOTS, PLAZA_LOT], E = LOT / 2;   /* the park and the plaza have no door to lead a path to */
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const c = lotCenter(i, j);
    /* the kerb stands 3 cm proud of the slab's edge: flush, the two faces would fight for the same pixels and flicker */
    [[0, E - 0.25, LOT + 0.06, 0.56], [0, -E + 0.25, LOT + 0.06, 0.56], [E - 0.25, 0, 0.56, LOT - 1], [-E + 0.25, 0, 0.56, LOT - 1]].forEach(([x, z, w, d]) => kerb.push(new THREE.BoxGeometry(w, 0.37, d).translate(c.x + x, 0.185, c.z + z)));
    [-1, 1].forEach((sd) => { tile(LOT - 1, 2.5, c.x, 0.305, c.z + sd * 18.25); tile(2.5, LOT - 6, c.x + sd * 18.25, 0.305, c.z); });
    if (!open.some(([a, b]) => a === i && b === j)) tile(5, 6.7, c.x, 0.345, c.z + 13.65);
  }
  const tc = document.createElement("canvas"); tc.width = tc.height = 64; const g2 = tc.getContext("2d");
  [["#F6F2EA", 0, 0], ["#EDE8DE", 32, 0], ["#EFEAE0", 0, 32], ["#F8F4EC", 32, 32]].forEach(([col, x, y]) => { g2.fillStyle = "#CFC8BA"; g2.fillRect(x, y, 32, 32); g2.fillStyle = col; g2.fillRect(x + 1, y + 1, 30, 30); });
  const tileTex = new THREE.CanvasTexture(tc); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  const off = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n }), paint = (day, night) => ({ day: new THREE.MeshBasicMaterial({ color: day, ...off(2) }), night: new THREE.MeshBasicMaterial({ color: night, ...off(2) }) });
  const lay = (list, mats) => { const m = dual(new THREE.Mesh(BufferGeometryUtils.mergeBufferGeometries(list), mats.day), mats.day, mats.night); m.receiveShadow = true; world.add(m); notBp.push(m); };
  lay(white, paint(0xECE8DC, 0x4A5C8C)); lay(yellow, paint(0xE8B93A, 0x6E5A2A)); lay(dark, paint(0x34363C, 0x0E131E));
  const basic = (day, night, n) => ({ day: new THREE.MeshBasicMaterial({ color: day, ...off(n) }), night: new THREE.MeshBasicMaterial({ color: night, ...off(n) }) }), layIf = (list, mats) => { if (list.length) lay(list, mats); };
  layIf(green, paint(0x3DAA6D, 0x1E4D3C)); layIf(metal, paint(0x9A9DA3, 0x3A4460)); layIf(patch, basic(0x3B3D43, 0x121826, 1)); layIf(worn, basic(0x575A61, 0x1D2536, 1)); layIf(tact, basic(0xE8B93A, 0x6E5A2A, 3));
  lay(kerb, { day: new THREE.MeshStandardMaterial({ color: 0xD9D3C7, roughness: 1 }), night: new THREE.MeshStandardMaterial({ color: 0x2A3550, roughness: 1 }) });
  lay(tiles, { day: new THREE.MeshStandardMaterial({ color: 0xC6BFB2, roughness: 1, map: tileTex, ...off(2) }), night: new THREE.MeshStandardMaterial({ color: 0x222C44, roughness: 1, map: tileTex, ...off(2) }) });
}

/* ---------- facades: every building is wrapped in its own game's art ----------
   Projects with footage use three stills from their video (wrap-1..3); the others get a drawn theme in the game's colours.
   Each face samples a cover-fit window of a 16:9 texture, so the art is never stretched. */
const WRAP_W = 512, WRAP_H = 288, WRAP_ASPECT = WRAP_W / WRAP_H;
const THEMES = {
  "kick-arena": { bg: ["#1F8A44", "#187236"], fg: "#FFFFFF", pattern: "pitch" },
  "kungfu-karate": { bg: ["#C62F24", "#7E1810"], fg: "#FFD24A", pattern: "rays" },
  "reader-bee": { bg: ["#FFC93C", "#F2A900"], fg: "#1C1C1C", pattern: "honeycomb" },
  "boba-tea": { bg: ["#F7B9CB", "#EE96B0"], fg: "#5A3420", pattern: "pearls" },
  "bank-manager": { bg: ["#1F2D4A", "#14203A"], fg: "#FFD24A", pattern: "coins" },
  "bank-atm": { bg: ["#127C86", "#0B5D66"], fg: "#FFFFFF", pattern: "cards" },
  "virtual-mom": { bg: ["#FFC9A8", "#F59E8B"], fg: "#7A2E4A", pattern: "hearts" },
};
function drawPattern(x, kind, fg, seed) {
  let r = seed; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  x.save(); x.globalAlpha = 0.22; x.fillStyle = fg; x.strokeStyle = fg; x.lineWidth = 4;
  if (kind === "pitch") {
    x.globalAlpha = 0.12; for (let k = 0; k < WRAP_W; k += 64) x.fillRect(k, 0, 32, WRAP_H);
    x.globalAlpha = 0.5; x.strokeRect(14, 14, WRAP_W - 28, WRAP_H - 28); x.beginPath(); x.moveTo(WRAP_W / 2, 14); x.lineTo(WRAP_W / 2, WRAP_H - 14); x.stroke();
    x.beginPath(); x.arc(WRAP_W / 2, WRAP_H / 2, 46, 0, Math.PI * 2); x.stroke();
  } else if (kind === "rays") {
    for (let k = 0; k < 18; k += 2) {
      const a0 = k / 18 * Math.PI * 2, a1 = (k + 1) / 18 * Math.PI * 2;
      x.beginPath(); x.moveTo(WRAP_W / 2, WRAP_H / 2); x.lineTo(WRAP_W / 2 + Math.cos(a0) * 600, WRAP_H / 2 + Math.sin(a0) * 600); x.lineTo(WRAP_W / 2 + Math.cos(a1) * 600, WRAP_H / 2 + Math.sin(a1) * 600); x.closePath(); x.fill();
    }
  } else if (kind === "honeycomb") {
    const R = 22, w = R * Math.sqrt(3);
    for (let row = -1; row < WRAP_H / (R * 1.5) + 1; row++) for (let col = -1; col < WRAP_W / w + 1; col++) {
      const cx = col * w + (row % 2 ? w / 2 : 0), cy = row * R * 1.5; x.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; if (k) x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); else x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); }
      x.closePath(); x.stroke();
    }
  } else if (kind === "pearls") {
    for (let k = 0; k < 70; k++) { x.beginPath(); x.arc(rnd() * WRAP_W, rnd() * WRAP_H, 6 + rnd() * 8, 0, Math.PI * 2); x.fill(); }
  } else if (kind === "coins") {
    x.font = "700 30px Rajdhani, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let k = 0; k < 26; k++) { const cx = rnd() * WRAP_W, cy = rnd() * WRAP_H; x.beginPath(); x.arc(cx, cy, 20, 0, Math.PI * 2); x.stroke(); x.fillText("$", cx, cy + 1); }
  } else if (kind === "cards") {
    for (let k = 0; k < 16; k++) { const cx = rnd() * WRAP_W, cy = rnd() * WRAP_H; x.save(); x.translate(cx, cy); x.rotate((rnd() - 0.5) * 0.8); x.strokeRect(-34, -21, 68, 42); x.fillRect(-26, -8, 16, 12); x.restore(); }
  } else if (kind === "hearts") {
    for (let k = 0; k < 22; k++) {
      const cx = rnd() * WRAP_W, cy = rnd() * WRAP_H, z = 8 + rnd() * 10; x.beginPath();
      x.moveTo(cx, cy + z); x.bezierCurveTo(cx - z * 2, cy - z / 2, cx - z / 2, cy - z * 1.6, cx, cy - z / 3); x.bezierCurveTo(cx + z / 2, cy - z * 1.6, cx + z * 2, cy - z / 2, cx, cy + z); x.fill();
    }
  } else {
    x.globalAlpha = 0.14;
    for (let k = -WRAP_H; k < WRAP_W; k += 40) { x.beginPath(); x.moveTo(k, WRAP_H); x.lineTo(k + WRAP_H, 0); x.lineTo(k + WRAP_H + 18, 0); x.lineTo(k + 18, WRAP_H); x.closePath(); x.fill(); }
  }
  x.restore();
}
/* the drawn theme: game colours, a motif, and the game's name large in the middle (the centre survives every crop) */
function drawTheme(x, p, k) {
  const th = THEMES[p.id] || { bg: [CSSCOL[p.engine], "#14213D"], fg: "#FFFFFF", pattern: "stripes" };
  const g = x.createLinearGradient(0, 0, 0, WRAP_H); g.addColorStop(0, th.bg[0]); g.addColorStop(1, th.bg[1]);
  x.fillStyle = g; x.fillRect(0, 0, WRAP_W, WRAP_H);
  drawPattern(x, th.pattern, th.fg, 17 + k * 31 + p.id.length * 7);
  x.save(); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = th.fg;
  x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 10;
  const words = p.name.toUpperCase().split(" "), half = Math.ceil(words.length / 2);
  const lines = words.length > 1 && p.name.length > 10 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [words.join(" ")];
  x.font = '400 ' + (lines.length > 1 ? 54 : 62) + 'px "Russo One", sans-serif';
  lines.forEach((l, n) => x.fillText(l, WRAP_W / 2, WRAP_H / 2 + (n - (lines.length - 1) / 2) * 60, WRAP_W - 40));
  x.restore();
}
/* a still from the game, with a faint curtain-wall grid so it still reads as a building */
function drawStill(x, img) {
  const s = Math.max(WRAP_W / img.width, WRAP_H / img.height), w = img.width * s, h = img.height * s;
  x.drawImage(img, (WRAP_W - w) / 2, (WRAP_H - h) / 2, w, h);
  x.fillStyle = "rgba(10,14,24,.28)";
  for (let k = 0; k < WRAP_W; k += 32) x.fillRect(k, 0, 2, WRAP_H);
  for (let k = 0; k < WRAP_H; k += 36) x.fillRect(0, k, WRAP_W, 2);
  const g = x.createLinearGradient(0, 0, WRAP_W, WRAP_H); g.addColorStop(0, "rgba(255,255,255,.14)"); g.addColorStop(0.5, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, WRAP_W, WRAP_H);
}
/* one atlas per project: the three variations stacked (bands 0..2), with a plain roof strip underneath.
   One texture and one day + one night material per project; every wrapped box is a single draw call. */
const ATLAS_STRIP = 32, ATLAS_H = WRAP_H * 3 + ATLAS_STRIP;
const ROOF_V = ATLAS_STRIP / 2 / ATLAS_H, FACADE_V = ATLAS_STRIP / ATLAS_H;   /* uv.y below FACADE_V is the roof strip */
/* roofs and floors sample the strip; the shader paints them the plain roof colour (and keeps them dark at night) */
function roofPatch(mat, rgb, key, unlit) {
  const col = rgb.map((c) => (c / 255).toFixed(4)).join(", ");
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n  float wrapFacade = step(" + FACADE_V.toFixed(6) + ", vUv.y);\n  diffuseColor.rgb = mix(vec3(" + col + "), diffuseColor.rgb, wrapFacade);");
    if (unlit) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= wrapFacade;");
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const wrapSets = [];
function wrapSet(i) {
  if (wrapSets[i]) return wrapSets[i];
  const p = PROJECTS[i], c = document.createElement("canvas"); c.width = WRAP_W; c.height = ATLAS_H; const x = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const band = (k, draw) => { x.save(); x.translate(0, k * WRAP_H); x.beginPath(); x.rect(0, 0, WRAP_W, WRAP_H); x.clip(); draw(); x.restore(); };
  x.fillStyle = "#D6C7AE"; x.fillRect(0, WRAP_H * 3, WRAP_W, ATLAS_STRIP);
  const still = [false, false, false];
  for (let k = 0; k < 3; k++) {
    band(k, () => drawTheme(x, p, k));
    const url = p.media.wraps.length ? p.media.wraps[k % p.media.wraps.length] : "";
    if (url) { const img = new Image(); img.onload = () => { still[k] = true; band(k, () => drawStill(x, img)); tex.needsUpdate = true; }; img.src = url; }
  }
  fontsReady.then(() => { for (let k = 0; k < 3; k++) if (!still[k]) band(k, () => drawTheme(x, p, k)); tex.needsUpdate = true; });
  const set = {
    day: roofPatch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), [0xD6, 0xC7, 0xAE], "wrapDay"),
    night: roofPatch(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, color: 0x6a7080, roughness: 0.8 }), [0x2A, 0x35, 0x50], "wrapNight", true),
  };
  return (wrapSets[i] = set);
}
/* facade of building i, variation k: part() turns this into the project's wrap material and atlas UVs */
function facadeMats(i, k) { return { wrap: { i, k } }; }
/* map each side face of a box into its variation's band of the atlas, as a cover-fit window of the 16:9 art (never stretched);
   faces 0,1 = sides, 4,5 = front (street side) and back; the roof and floor (2,3) sample the plain strip */
const BAND_INSET = 8;   /* px: covers mip levels up to 1/8 size, i.e. Spectate distance */
function fitBoxUV(geo, k) {
  const { width: W, height: H, depth: D } = geo.parameters, uv = geo.attributes.uv;
  [[0, D, H, (k + 1) % 3], [1, D, H, (k + 2) % 3], [4, W, H, k % 3], [5, W, H, (k + 1) % 3]].forEach(([f, fw, fh, n]) => {
    const af = fw / fh, su = af > WRAP_ASPECT ? 1 : af / WRAP_ASPECT, sv = af > WRAP_ASPECT ? WRAP_ASPECT / af : 1;
    const v0 = 1 - ((n + 1) * WRAP_H - BAND_INSET) / ATLAS_H, v1 = 1 - (n * WRAP_H + BAND_INSET) / ATLAS_H;   /* the band, inset so filtering never reaches its neighbour */
    for (let v = f * 4; v < f * 4 + 4; v++) uv.setXY(v, 0.5 + (uv.getX(v) - 0.5) * su, v0 + (0.5 + (uv.getY(v) - 0.5) * sv) * (v1 - v0));
  });
  for (let v = 8; v < 16; v++) uv.setXY(v, 0.5, ROOF_V);
  uv.needsUpdate = true;
}
function wrapMats({ i, k }, geo) {
  fitBoxUV(geo, k);
  const set = wrapSet(i);
  return { day: set.day, night: set.night };
}
const roofMats = { day: new THREE.MeshStandardMaterial({ color: 0xD6C7AE, roughness: 1 }), night: new THREE.MeshStandardMaterial({ color: 0x2A3550, roughness: 0.9 }) };
const detailMats = { day: new THREE.MeshStandardMaterial({ color: 0xBDB6AA, roughness: 0.8 }), night: new THREE.MeshStandardMaterial({ color: 0x222B42 }) };
const glassMats = { day: new THREE.MeshStandardMaterial({ color: 0x6F98B8, metalness: 0.5, roughness: 0.15 }), night: new THREE.MeshStandardMaterial({ color: 0x332a10, emissive: 0xFFD98A, emissiveIntensity: 0.8 }) };

function labelTexture(name, sub, color, mode) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 160; const x = c.getContext("2d");
  x.fillStyle = mode === "day" ? "rgba(255,255,255,0.95)" : "rgba(10,14,24,0.92)"; x.strokeStyle = color; x.lineWidth = 6;
  const r = 24; x.beginPath(); x.moveTo(r, 3); x.arcTo(637, 3, 637, 157, r); x.arcTo(637, 157, 3, 157, r); x.arcTo(3, 157, 3, 3, r); x.arcTo(3, 3, 637, 3, r); x.closePath(); x.fill(); x.stroke();
  x.textAlign = "center"; x.fillStyle = mode === "day" ? "#14213D" : "#FFFFFF"; x.font = "700 58px Rajdhani, sans-serif";
  let n = name; while (x.measureText(n).width > 590 && n.length > 4) n = n.slice(0, -2);
  if (n !== name) n = n.trim() + "…";
  x.fillText(n, 320, 76); x.fillStyle = mode === "day" ? "#14213D" : color; x.globalAlpha = mode === "day" ? 0.7 : 1; x.font = "700 36px Rajdhani, sans-serif"; x.fillText(sub, 320, 126);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function plotTag(n, color) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
  x.fillStyle = "rgba(20,33,61,.85)"; x.fillRect(0, 0, 256, 64); x.fillStyle = color; x.fillRect(0, 0, 10, 64);
  x.fillStyle = "#FFFFFF"; x.font = "700 34px Rajdhani, sans-serif"; x.fillText("PLOT " + String(n).padStart(2, "0"), 24, 44);
  return new THREE.CanvasTexture(c);
}

/* building archetypes */
const buildings = [], colliders = [], pickables = [];
function part(holder, geo, x, y, z, mats, pickIndex) {
  if (mats.wrap) mats = wrapMats(mats.wrap, geo);
  const m = dual(new THREE.Mesh(geo, mats.day), mats.day, mats.night); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  withEdges(m); holder.add(m); if (pickIndex !== undefined) { m.userData.i = pickIndex; pickables.push(m); } return m;
}
function autoStyle(p, i) { if (p.style) return p.style; if (p.height >= 34) return "tower"; return ["midrise", "mall", "courtyard", "midrise", "stepped"][i % 5]; }
function buildArchetype(holder, p, i, col) {
  const style = autoStyle(p, i), h = p.height, seed = i * 97 + 13;
  const accentMats = { day: new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }), night: new THREE.MeshBasicMaterial({ color: col }) };
  let top = h, screenZ = HALF, screenW = HALF * 1.5;
  if (style === "tower") {
    const f1 = facadeMats(i, 0), f2 = facadeMats(i, 1), f3 = facadeMats(i, 2);
    part(holder, new THREE.BoxGeometry(22, h * 0.55, 22), 0, h * 0.275, 0, f1, i);
    part(holder, new THREE.BoxGeometry(17, h * 0.3, 17), 0, h * 0.55 + h * 0.15, 0, f2, i);
    part(holder, new THREE.BoxGeometry(11, h * 0.15, 11), 0, h * 0.85 + h * 0.075, 0, f3, i);
    part(holder, new THREE.BoxGeometry(17.4, 0.8, 17.4), 0, h * 0.55, 0, accentMats);
    part(holder, new THREE.BoxGeometry(11.4, 0.8, 11.4), 0, h * 0.85, 0, accentMats);
    part(holder, new THREE.CylinderGeometry(0.25, 0.6, 7, 6), 0, h + 3.5, 0, detailMats); top = h + 7;
  } else if (style === "mall") {
    const hh = Math.min(h, 12), f = facadeMats(i, 0);
    part(holder, new THREE.BoxGeometry(22, hh, 22), 0, hh / 2, 0, f, i);
    part(holder, new THREE.BoxGeometry(22.4, 1.2, 22.4), 0, hh - 0.6, 0, accentMats);
    part(holder, new THREE.BoxGeometry(18, 4, 0.4), 0, 2, HALF + 0.25, glassMats);
    part(holder, new THREE.BoxGeometry(22.4, 0.6, 22.4), 0, hh + 0.3, 0, roofMats);
    for (let k = 0; k < 4; k++) part(holder, new THREE.BoxGeometry(2.2, 1.4, 2.2), -6 + k * 4, hh + 1.3, -4, detailMats);
    top = hh + 2; screenZ = HALF + 0.3; screenW = 12;
  } else if (style === "courtyard") {
    const hh = Math.min(h, 14), fA = facadeMats(i, 0), fB = facadeMats(i, 1);
    part(holder, new THREE.BoxGeometry(22, hh, 9), 0, hh / 2, -6.5, fA, i);
    part(holder, new THREE.BoxGeometry(9, hh, 13), -6.5, hh / 2, 4.5, fB, i);
    part(holder, new THREE.BoxGeometry(9, hh * 0.6, 13), 6.5, hh * 0.3, 4.5, fB, i);
    part(holder, new THREE.BoxGeometry(22.4, 0.7, 9.4), 0, hh + 0.35, -6.5, accentMats);
    part(holder, new THREE.BoxGeometry(4, 0.3, 4), 0, 0.5, 5, detailMats);
    top = hh + 1;
  } else if (style === "stepped") {
    const f1 = facadeMats(i, 0), f2 = facadeMats(i, 1);
    part(holder, new THREE.BoxGeometry(22, h * 0.5, 22), 0, h * 0.25, 0, f1, i);
    part(holder, new THREE.BoxGeometry(16, h * 0.5, 14), -3, h * 0.75, -4, f2, i);
    part(holder, new THREE.BoxGeometry(22.4, 0.7, 22.4), 0, h * 0.5 + 0.35, 0, accentMats);
    part(holder, new THREE.CylinderGeometry(1.6, 1.6, 3, 12), 5, h * 0.5 + 2, 5, detailMats);
  } else {
    const f = facadeMats(i, 0);
    part(holder, new THREE.BoxGeometry(22, h, 22), 0, h / 2, 0, f, i);
    part(holder, new THREE.BoxGeometry(22.6, 0.9, 22.6), 0, h + 0.45, 0, accentMats);
    part(holder, new THREE.BoxGeometry(5, 2, 3), -5, h + 1.9, -5, detailMats);
    part(holder, new THREE.CylinderGeometry(1.5, 1.5, 3.2, 12), 5, h + 2.5, 4, detailMats);
    top = h + 4;
  }
  return { top, screenZ, screenW, style };
}

/* ---------- theme props: a small landmark beside each building that says what the game is about ---------- */
/* a landmark is one mesh: every part is baked into place and coloured per vertex, so it costs one draw call */
const propMat = { day: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }), night: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6B7080, roughness: 0.7 }) };
const mergeGeos = (list) => BufferGeometryUtils.mergeBufferGeometries(list);
const bake = (geo, x = 0, y = 0, z = 0, ry = 0) => { if (ry) geo.rotateY(ry); geo.translate(x, y, z); return geo; };
const glowMats = {};
const gm = (hex) => glowMats[hex] || (glowMats[hex] = { day: new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.35 }), night: new THREE.MeshBasicMaterial({ color: hex }) });
const THEME_PROPS = {
  "mars-simulation": ({ B, Cy, S, Co }) => { Cy(3.4, 3.6, 0.6, 0x6B6F76, 0, 0.3, 0); Cy(1.25, 1.25, 8.5, 0xF2F2F0, 0, 5, 0); Co(1.25, 3, 0xD9432F, 0, 10.75, 0); [0, 2.1, 4.2].forEach((a) => { const f = B(0.2, 2.6, 1.7, 0xD9432F, Math.sin(a) * 1.5, 2, Math.cos(a) * 1.5); f.rotation.y = a; }); Cy(0.9, 0.5, 0.8, 0x33363C, 0, 0.9, 0); B(0.5, 10.5, 0.5, 0x8C939A, -2.7, 5.4, 0); B(2.4, 0.3, 0.4, 0x8C939A, -1.5, 8.6, 0); S(1.9, 0xC1502E, 2.6, 2.4, 2.4); },
  "kingdomland": ({ B, G }) => { B(4.6, 12, 3, 0x9DB7CC, 0, 6, 0); B(1.15, 5.2, 3, 0x9DB7CC, -1.72, 14.6, 0); B(1.15, 5.2, 3, 0x9DB7CC, 1.72, 14.6, 0); B(4.6, 0.7, 3, 0xDCE7F3, 0, 17.5, 0); G(3, 0.16, 0.1, 0xFFE9A8, 0, 17.5, 1.53); B(5.4, 0.5, 3.8, 0xE8D9B4, 0, 0.25, 0); },
  "fps-commando": ({ B, Cy }) => { [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([x, z]) => B(0.3, 8, 0.3, 0x5A4632, x, 4, z)); B(4.4, 0.3, 4.4, 0x5A4632, 0, 8, 0); B(4.4, 1.1, 0.2, 0x4F5A3A, 0, 8.7, 2.1); B(4.4, 1.1, 0.2, 0x4F5A3A, 0, 8.7, -2.1); B(0.2, 1.1, 4.4, 0x4F5A3A, 2.1, 8.7, 0); B(0.2, 1.1, 4.4, 0x4F5A3A, -2.1, 8.7, 0); B(5.2, 0.3, 5.2, 0x3F4A30, 0, 11, 0); [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => B(0.2, 2.2, 0.2, 0x5A4632, x, 9.8, z)); for (let r = 0; r < 3; r++) for (let k = 0; k < 5 - r; k++) B(1.1, 0.42, 0.6, 0xB8A47C, -2.2 + k * 1.15 + r * 0.57, 0.25 + r * 0.42, 3.6); Cy(0.5, 0.35, 0.6, 0x2B2F36, 1.4, 9, 2.2); },
  "nayzak": ({ S, G, Co, Cy }) => { Cy(3.6, 4, 0.5, 0x4A4038, 0, 0.25, 0, 14); const m = S(2.6, 0x3A3030, 0, 2.6, 0); m.scale.set(1, 0.85, 1.1); [[1.4, 3.6, 1.2], [-1.6, 2.2, 1.5], [0.4, 1.6, -2.2], [-0.8, 4.4, -0.6]].forEach(([x, y, z]) => G(0.55, 0.55, 0.55, 0xFF7A2A, x, y, z)); const t = Co(1.5, 7, 0xFF9A3D, 2.6, 7.4, -1.6, 10); t.rotation.z = -0.6; },
  "scifi-sim-escape": ({ B, G, Cy }) => { B(0.9, 3, 0.9, 0x5C6470, -1, 1.5, 0); B(0.9, 3, 0.9, 0x5C6470, 1, 1.5, 0); B(3.6, 3.4, 2, 0x7C8794, 0, 4.7, 0); B(2, 1.5, 1.6, 0x5C6470, 0, 7.2, 0); G(1.5, 0.3, 0.1, 0xFF3B3B, 0, 7.3, 0.82); B(0.8, 3.2, 0.8, 0x5C6470, -2.3, 4.6, 0); B(0.8, 3.2, 0.8, 0x5C6470, 2.3, 4.6, 0); Cy(0.06, 0.06, 2, 0x2B2F36, 0.6, 8.9, 0); G(0.25, 0.25, 0.25, 0xFF3B3B, 0.6, 9.9, 0); },
  "you-will-die": ({ B, Cy, G }) => { [[-2, 0, 0.1], [0.2, 1.2, -0.12], [2.2, 0.2, 0.06]].forEach(([x, z, a]) => { const t = B(1.5, 2.4, 0.4, 0x8A8F96, x, 1.2, z); t.rotation.z = a; B(1.9, 0.3, 0.8, 0x6E737A, x, 0.15, z); }); Cy(0.3, 0.5, 6, 0x3A2C22, -0.6, 3, -2.2, 7); const b1 = Cy(0.12, 0.2, 3, 0x3A2C22, 0.5, 5.4, -2.2, 6); b1.rotation.z = -0.9; const b2 = Cy(0.1, 0.18, 2.4, 0x3A2C22, -1.6, 4.8, -2.2, 6); b2.rotation.z = 0.8; G(0.3, 0.3, 0.3, 0x7CFF6B, 0.2, 0.5, 2.4); },
  "hack-and-slash-arpg": ({ B, S }) => { const rock = S(2.6, 0x7B7F86, 0, 0.9, 0); rock.scale.y = 0.55; const bl = B(0.7, 8.5, 0.14, 0xD9DEE4, 0, 5.6, 0); bl.rotation.z = 0.06; B(3, 0.45, 0.5, 0xC9A646, 0.1, 10, 0); B(0.4, 2, 0.4, 0x5B3A20, 0.15, 11.2, 0); S(0.42, 0xC9A646, 0.2, 12.4, 0); },
  "island-of-deceit": ({ B, Cy }) => { B(7, 1.6, 2.6, 0x6B4A2E, 0, 1.6, 0); B(2, 1.2, 2.6, 0x6B4A2E, -3, 3, 0); B(7.4, 0.25, 2.9, 0x8A6540, 0, 2.5, 0); Cy(0.16, 0.16, 9, 0x4A3320, 0.4, 7, 0, 8); B(4.2, 3.6, 0.1, 0xEFE8D8, 0.4, 7.6, 0.2); B(1.5, 0.95, 0.06, 0x15161A, 1.2, 11.2, 0); B(8, 0.6, 3.6, 0x3E87B8, 0, 0.3, 0); },
  "space-fighter": ({ B, Co, Cy, G }) => { Cy(0.25, 0.6, 4.4, 0x6B6F76, 0, 2.2, 0); const body = Cy(0.7, 0.9, 5, 0xDCE1E7, 0, 5.2, 0, 10); body.rotation.x = Math.PI / 2; const nose = Co(0.7, 2.2, 0xD9432F, 0, 5.2, 3.6, 10); nose.rotation.x = Math.PI / 2; B(6.4, 0.16, 2.2, 0xB9C0C8, 0, 5.1, -0.9); B(0.16, 1.6, 1.4, 0xD9432F, 0, 6.2, -2); G(0.5, 0.5, 0.2, 0x4DB6FF, 0, 5.2, -2.6); },
  "sales-bets-game": ({ B, Cy }) => { Cy(3.2, 3.4, 0.7, 0xD9D4C8, 0, 0.35, 0); B(4.6, 0.75, 2, 0xD9432F, 0, 1.35, 0); B(2.2, 0.6, 1.7, 0x1D2633, -0.2, 1.95, 0); [[-1.5, 1], [1.5, 1], [-1.5, -1], [1.5, -1]].forEach(([x, z]) => { const w = Cy(0.42, 0.42, 0.3, 0x111214, x, 0.95, z); w.rotation.x = Math.PI / 2; }); },
  "kick-arena": ({ B, S }) => { B(0.22, 4, 0.22, 0xFFFFFF, -3, 2, -1.5); B(0.22, 4, 0.22, 0xFFFFFF, 3, 2, -1.5); B(6.2, 0.22, 0.22, 0xFFFFFF, 0, 4, -1.5); B(6, 3.8, 0.06, 0xCFD6DC, 0, 2, -2.4); B(7, 0.2, 5, 0x3FA35A, 0, 0.1, 0); const b = S(1.5, 0xFFFFFF, 0.6, 1.6, 1.2); b.rotation.y = 0.4; [[0.6, 3.05, 1.2], [1.9, 1.7, 1.6], [-0.6, 1.5, 1.9], [0.8, 1.2, 2.6]].forEach(([x, y, z]) => S(0.42, 0x15161A, x, y, z)); },
  "tamr": ({ Cy, Co, B }) => { Cy(1.7, 1.7, 6, 0xD9DDE2, -1.4, 3, -0.6); Co(1.75, 1.5, 0xC94F43, -1.4, 6.75, -0.6); B(2, 1.2, 1.3, 0xE2C36A, 2, 0.6, 1.6); B(2, 1.2, 1.3, 0xE2C36A, 2.3, 1.8, 1.4); Cy(0.22, 0.34, 6.5, 0x8A6A4A, 2.4, 3.25, -1.4, 8); for (let k = 0; k < 7; k++) { const f = B(0.5, 0.1, 3.4, 0x4F8A3C, 2.4, 6.5, -1.4); f.rotation.y = k * 0.9; f.rotation.x = 0.4; f.translateZ(1.5); } },
  "orionmeta": ({ Cy, G }) => { Cy(1.6, 2, 1.4, 0x2B3140, 0, 0.7, 0); G(4.6, 4.6, 4.6, 0x4DB6FF, 0, 4.6, 0, "sphere"); const r1 = Cy(3.4, 3.4, 0.14, 0xC7A6FF, 0, 4.6, 0, 40); r1.rotation.x = 0.5; const r2 = Cy(3.9, 3.9, 0.1, 0xFFD24A, 0, 4.6, 0, 40); r2.rotation.z = 0.9; },
  "reader-bee": ({ B, S }) => { B(4.6, 0.9, 3.2, 0xD9432F, 0, 0.45, 0); const b2 = B(4.2, 0.9, 3, 0x2F6FD6, 0.2, 1.35, 0); b2.rotation.y = 0.2; const b3 = B(3.8, 0.9, 2.8, 0x3BAA6B, -0.1, 2.25, 0); b3.rotation.y = -0.15; const bee = S(1.1, 0xFFC93C, 0.2, 4.6, 0); bee.scale.z = 1.4; [-0.5, 0.3].forEach((z) => { const st = S(1.13, 0x1C1C1C, 0.2, 4.6, z); st.scale.set(1, 1, 0.16); }); const w1 = S(0.8, 0xEAF4FF, -0.7, 5.5, 0); w1.scale.set(1, 0.12, 0.6); const w2 = S(0.8, 0xEAF4FF, 1.1, 5.5, 0); w2.scale.set(1, 0.12, 0.6); },
  "kungfu-karate": ({ B, Cy, G }) => { Cy(0.35, 0.4, 7, 0xC62F24, -2.6, 3.5, 0); Cy(0.35, 0.4, 7, 0xC62F24, 2.6, 3.5, 0); B(7.6, 0.6, 0.9, 0xC62F24, 0, 7.4, 0); const top = B(8.6, 0.5, 1.2, 0x1C1C1C, 0, 8.1, 0); top.rotation.z = 0; B(6, 0.4, 0.6, 0xC62F24, 0, 5.9, 0); G(0.8, 1.1, 0.8, 0xFFD24A, 0, 4.9, 0); },
  "mototraffic-rider": ({ B, Cy, G }) => { const ramp = B(3, 0.3, 6, 0xF0B429, -1.2, 1.5, 0); ramp.rotation.x = -0.45; B(3, 2.9, 0.3, 0x8C939A, -1.2, 1.45, -2.6); [0.3, 0.9, 1.5].forEach((y) => { const t = Cy(0.9, 0.9, 0.55, 0x15161A, 2.4, y, 1.6); t.rotation.y = y; }); B(0.25, 5, 0.25, 0x2B2F36, 2.6, 2.5, -1.8); B(0.8, 2.2, 0.6, 0x2B2F36, 2.6, 5.6, -1.8); G(0.4, 0.4, 0.1, 0xFF3B3B, 2.6, 6.3, -1.48); G(0.4, 0.4, 0.1, 0xFFD24A, 2.6, 5.6, -1.48); G(0.4, 0.4, 0.1, 0x3BE07A, 2.6, 4.9, -1.48); },
  "bank-manager": ({ Cy, B }) => { [[-1.6, 5], [0, 8], [1.6, 4], [0.6, 3, 1.8]].forEach(([x, n, z = 0]) => { for (let k = 0; k < n; k++) Cy(0.95, 0.95, 0.32, k % 2 ? 0xE0B84A : 0xC9A646, x, 0.2 + k * 0.36, z, 20); }); B(2.4, 2.8, 1.6, 0x5C6470, -1.4, 1.4, -2.2); const d = Cy(0.8, 0.8, 0.2, 0xC9A646, -1.4, 1.5, -1.35, 16); d.rotation.x = Math.PI / 2; },
  "bank-atm": ({ B, G }) => { B(3, 6, 2.2, 0x127C86, 0, 3, 0); G(2.2, 1.6, 0.1, 0x9FE8FF, 0, 4.4, 1.12); B(2.2, 0.9, 0.5, 0x0B5D66, 0, 2.9, 1.2); B(1.2, 0.12, 0.3, 0x15161A, 0, 2.2, 1.15); const card = B(2.6, 1.7, 0.1, 0xFFD24A, 2.4, 3.2, 1.4); card.rotation.z = 0.35; B(2.6, 0.3, 0.12, 0x15161A, 2.3, 3.6, 1.4).rotation.z = 0.35; },
  "virtual-mom": ({ B, Co, S }) => { B(4.6, 3.2, 3.6, 0xFFE4CC, 0, 1.6, 0); const roof = Co(3.6, 2.4, 0xD9624B, 0, 4.4, 0, 4); roof.rotation.y = Math.PI / 4; B(1, 1.8, 0.1, 0x7A4A2E, -0.9, 0.9, 1.82); B(1.1, 1, 0.1, 0x9FD3FF, 1, 2, 1.82); const h1 = S(0.75, 0xFF5A7A, -0.42, 7.3, 0); const h2 = S(0.75, 0xFF5A7A, 0.42, 7.3, 0); const h3 = Co(1.02, 1.5, 0xFF5A7A, 0, 6.35, 0, 12); h3.rotation.x = Math.PI; h1.scale.z = h2.scale.z = h3.scale.z = 0.6; },
  "boba-tea": ({ Cy, S, B }) => { Cy(1.9, 1.4, 5.4, 0xF3D9B8, 0, 2.7, 0, 20); Cy(2, 2, 0.35, 0xF7B9CB, 0, 5.6, 0, 20); const st = Cy(0.22, 0.22, 5, 0xEE5C8A, 0.5, 6.6, 0, 8); st.rotation.z = -0.18; [[-0.8, 0.5, 1.05], [0.2, 0.9, 1.3], [0.9, 0.5, 0.95], [-0.2, 1.5, 1.4], [-1, 1.4, 1.1]].forEach(([x, y, z]) => S(0.32, 0x3A2418, x, y, z)); B(1.6, 0.9, 0.06, 0xFFFFFF, 0, 3.6, 1.72); },
};
/* shape builders that record parts to be merged later. Each call returns a stand-in that may still be turned, tilted or scaled.
   at(x, y, z, turn, scale, pitch, roll) starts a sub-assembly (a camel, a ship, a leaning sword); at() with no arguments ends it. */
function shapeKit() {
  const solid = [], glow = {}; let parent = null;
  const add = (geo, col, x, y, z, lit) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.userData = { geo, col }; if (parent) parent.add(o); (lit ? (glow[col] || (glow[col] = [])) : solid).push(o); return o; };
  const K = { solid, glow,
    at(x, y, z, turn = 0, scale = 1, pitch = 0, roll = 0) { parent = x === undefined ? null : new THREE.Object3D(); if (parent) { parent.position.set(x, y, z); parent.rotation.order = "YXZ"; parent.rotation.set(pitch, turn, roll); parent.scale.setScalar(scale); } return K; },
    B: (w, h, d, col, x, y, z) => add(new THREE.BoxGeometry(w, h, d), col, x, y, z), Cy: (a, b, h, col, x, y, z, seg = 16) => add(new THREE.CylinderGeometry(a, b, h, seg), col, x, y, z),
    S: (rad, col, x, y, z, lo) => add(new THREE.SphereGeometry(rad, lo ? 8 : 20, lo ? 6 : 14), col, x, y, z),   /* lo: a coarse ball, for small parts */ Sm: (rad, col, x, y, z) => add(new THREE.SphereGeometry(rad, 12, 9), col, x, y, z),   /* a ball of middle smoothness */ Geo: (geo, col, x, y, z) => add(geo, col, x, y, z),   /* any geometry; it needs position, normal, uv and an index */ Co: (rad, h, col, x, y, z, seg = 16) => add(new THREE.ConeGeometry(rad, h, seg), col, x, y, z),
    To: (R, r, col, x, y, z) => add(new THREE.TorusGeometry(R, r, 8, 28), col, x, y, z),   /* a ring standing upright, facing the street */
    D: (rad, col, x, y, z) => add(new THREE.SphereGeometry(rad, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), col, x, y, z),   /* a dome */
    /* G: a part that glows: a box of w, h, d, or one of the GLOW_GEO shapes when `kind` names it (then w is the diameter) */
    G: (w, h, d, col, x, y, z, kind) => add(GLOW_GEO[kind] ? GLOW_GEO[kind](w, h) : new THREE.BoxGeometry(w, h, d), col, x, y, z, true) };
  /* the same box, cylinder and cone, placed by their base instead of their middle */
  K.Bb = (w, h, d, col, x, y, z) => K.B(w, h, d, col, x, y + h / 2, z); K.Cb = (a, b, h, col, x, y, z, seg) => K.Cy(a, b, h, col, x, y + h / 2, z, seg); K.Cob = (rad, h, col, x, y, z, seg) => K.Co(rad, h, col, x, y + h / 2, z, seg);
  return K;
}
const GLOW_GEO = { sphere: (w) => new THREE.SphereGeometry(w / 2, 24, 16), dot: (w) => new THREE.SphereGeometry(w / 2, 8, 6), ring: (w, h) => new THREE.CylinderGeometry(w / 2, w / 2, h, 40, 1, true),
  torus: (w, h) => new THREE.TorusGeometry(w / 2, h / 2, 8, 36), cyl: (w, h) => new THREE.CylinderGeometry(w / 2, w / 2, h, 20), hex: (w, h) => new THREE.CylinderGeometry(w / 2, w / 2, h, 6) };
/* merges recorded parts into one geometry, coloured per vertex when asked. A part's `userData.paint(colour, x, y, z)` may then shade it vertex by vertex */
function bakedGeo(list, coloured) {
  return mergeGeos(list.map((o) => { o.updateWorldMatrix(true, false); const geo = o.userData.geo.applyMatrix4(o.matrixWorld);
    if (coloured) { const col = new THREE.Color(o.userData.col), paint = o.userData.paint, c = new THREE.Color(), pos = geo.attributes.position, n = pos.count, arr = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { c.copy(col); if (paint) paint(c, pos.getX(k), pos.getY(k), pos.getZ(k)); arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b; } geo.setAttribute("color", new THREE.BufferAttribute(arr, 3)); }
    return geo; }));
}
function themeProp(holder, id, c) {
  const T = THEME_PROPS[id]; if (!T) return;
  const g = new THREE.Group(); g.position.set(15.4, 0.3, 5); g.scale.setScalar(1.3); holder.add(g); notBp.push(g);
  const K = shapeKit(); T(K);
  if (K.solid.length) { const m = dual(new THREE.Mesh(bakedGeo(K.solid, true), propMat.day), propMat.day, propMat.night); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  Object.keys(K.glow).forEach((col) => { const mats = gm(+col); g.add(dual(new THREE.Mesh(bakedGeo(K.glow[col], false), mats.day), mats.day, mats.night)); });
  colliders.push({ x: c.x + 15.4, z: c.z + 5, rx: 4.6, rz: 4, h: 16 });
}

/* ---------- themed buildings: the building itself shows what the game is about ----------
   Hand-built from simple shapes like WAHM's fort, then merged into one vertex-coloured mesh plus one mesh per glow colour.
   Each returns the size its billboard needs: `top` (where the board's supports stand, or the roof line a wall board hangs from),
   the half sizes `hx` and `hz`, and optionally `crown` (the highest point, for the name label), `keepProp` (also show the landmark)
   `box` (the main solid box when it is not the usual square: [x, z, half width, half depth])
   and `solids` (what the ship must not fly through besides the main box: [x, z, half width, half depth, top, bottom]). */
const prism = (K, len, wid, hgt, col, x, yBase, z, alongZ) => { const rad = wid / 1.732, o = K.Cy(rad, rad, len, col, x, yBase + hgt / 3, z, 3); o.rotation.set(-Math.PI / 2, 0, alongZ ? 0 : Math.PI / 2); o.scale.z = hgt / (1.5 * rad); return o; };   /* a ridged roof */
const palmAt = (K, x, z, h = 6.5) => { K.Cy(0.22, 0.34, h, 0x8A6A4A, x, h / 2 + 0.3, z, 8); for (let k = 0; k < 7; k++) { const f = K.B(0.5, 0.1, 3.4, 0x4F8A3C, x, h + 0.3, z); f.rotation.y = k * 0.9; f.rotation.x = 0.4; f.translateZ(1.5); } K.S(0.42, 0xD98A2B, x + 0.3, h - 0.1, z + 0.2); K.S(0.42, 0xD98A2B, x - 0.3, h - 0.2, z - 0.2); };
const camelAt = (K, x, z, turn) => { const c1 = 0xC9A66B, c2 = 0xA8854F; K.at(x, 0.3, z, turn); K.B(2.8, 1.3, 1.1, c1, 0, 2.3, 0); K.S(0.78, c1, -0.2, 3.1, 0); const n = K.B(0.5, 2, 0.5, c1, 1.6, 3.1, 0); n.rotation.z = -0.5; K.B(1, 0.5, 0.5, c1, 2.3, 4, 0);
  [[-1, -0.35], [-1, 0.35], [1, -0.35], [1, 0.35]].forEach(([a, b]) => K.B(0.3, 1.75, 0.3, c2, a, 0.88, b)); K.B(0.12, 0.9, 0.12, c2, -1.5, 2.2, 0); K.at(); };
const THEME_BUILD = {
  /* Tamr: a date farm in the desert. A thatched farmhouse and shed, a water tank on stilts, a silo, crop rows, date palms and camels */
  tamr(K) {
    const sand = 0xC9A26B, thatch = 0x8A6A3A, wood = 0x6B4A2E, plank = 0x8A6540, soil = 0x7A5230;
    K.B(13, 5.5, 9, sand, -2.5, 3.05, -3); prism(K, 14, 10.6, 3.6, thatch, -2.5, 5.8, -3); K.B(3.2, 3.8, 0.3, wood, -2.5, 2.2, 1.56); [-6.5, 1.5].forEach((x) => K.B(1.6, 1.4, 0.2, 0x5E86A8, x, 3.7, 1.56));
    K.B(6, 3.6, 5, plank, 7.5, 2.1, -6.5); prism(K, 6.6, 6, 1.9, thatch, 7.5, 3.9, -6.5);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.B(0.25, 4.4, 0.25, wood, -11.5 + a * 1.1, 2.5, -7 + b * 1.1)); K.Cy(1.9, 1.9, 2.8, plank, -11.5, 6.1, -7); K.Co(2.1, 1.1, thatch, -11.5, 8.05, -7);
    K.Cy(1.7, 1.7, 7.5, 0xD9DDE2, 8.6, 4.05, 0.6); K.Co(1.75, 1.4, 0xC94F43, 8.6, 8.5, 0.6);
    K.B(9, 0.3, 7, soil, 12.5, 0.45, 9.5); for (let k = 0; k < 6; k++) K.B(8.4, 0.6, 0.5, 0x4FA33C, 12.5, 0.9, 6.8 + k * 1.1);
    K.B(7, 0.3, 5, soil, -13.5, 0.45, 2.5); for (let k = 0; k < 4; k++) K.B(6.4, 0.5, 0.45, 0xD9B43A, -13.5, 0.85, 1 + k * 1.05);
    palmAt(K, -16, -12, 7); palmAt(K, 15.5, -12.5, 7.5); palmAt(K, 16.5, 1.5, 6.5); palmAt(K, -5.5, 8.5, 6); palmAt(K, 2, -12.5, 6.8);
    K.B(0.4, 4.6, 0.4, wood, 2.2, 2.6, 15.5); K.B(0.4, 4.6, 0.4, wood, 8.2, 2.6, 15.5); K.B(7, 1.2, 0.3, 0x3E7A4A, 5.2, 4.7, 15.5);
    [-18.5, 18.5].forEach((x) => { for (let z = -15; z <= 3; z += 3) K.B(0.22, 1.5, 0.22, wood, x, 1.05, z); K.B(0.12, 0.14, 18.4, wood, x, 1.5, -6); K.B(0.12, 0.14, 18.4, wood, x, 1, -6); });
    [[3.2, 6.6], [4.9, 7.5]].forEach(([x, z]) => { const b = K.Cy(0.9, 0.9, 1.4, 0xE2C36A, x, 1.2, z, 14); b.rotation.x = Math.PI / 2; });
    camelAt(K, 12.5, 16.2, Math.PI); camelAt(K, -9, 5.6, 0.3);
    return { top: 9.4, hx: 11, hz: 9 };
  },
  /* NAYZAK: a sci-fi game about an AI system. A dark tower banded with light, with a glowing core held in its crown, a halo and patrol drones */
  nayzak(K) {
    const hull = 0x232A3A, dark = 0x161B26, cy = 0x35E0FF, or = 0xFF7A2A, red = 0xFF3B3B;
    K.B(25, 4, 25, dark, 0, 2.3, 0); K.G(25.3, 0.35, 25.3, cy, 0, 4.2, 0); K.B(22, 40, 22, hull, 0, 24.3, 0);
    [8, 12, 15.6, 37, 41].forEach((y) => K.G(22.3, 0.3, 22.3, cy, 0, y, 0)); K.G(22.3, 0.5, 22.3, or, 0, 44.1, 0);
    [-7, -2.3, 2.3, 7].forEach((a) => { K.G(0.12, 30, 0.5, cy, 11.06, 26, a); K.G(0.5, 30, 0.12, cy, a, 26, -11.06); });   /* light channels on the walls the screen leaves free */
    K.G(5, 3.2, 0.2, cy, 4.5, 1.9, 12.55); K.B(6, 0.4, 2.4, dark, 4.5, 3.9, 13.2);
    K.B(17, 3, 17, dark, 0, 45.8, 0); K.B(11, 3, 11, hull, 0, 48.8, 0); [-1, 1].forEach((sd) => { const f = K.B(1, 9, 5, dark, sd * 4.6, 54, 0); f.rotation.z = sd * 0.22; });
    K.G(4.6, 4.6, 4.6, or, 0, 54.5, 0, "sphere"); K.G(11, 0.35, 11, cy, 0, 54.5, 0, "ring").rotation.x = 0.35; K.Cy(0.12, 0.3, 9, 0x8C939A, 0, 63, 0, 8); K.G(0.6, 0.6, 0.6, red, 0, 67.7, 0, "sphere");
    [[15, 30, 9], [-15.5, 38, -6], [13, 44, -12]].forEach(([x, y, z]) => { K.B(1.6, 0.4, 1.6, dark, x, y, z); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.Cy(0.55, 0.55, 0.1, 0x8C939A, x + a, y + 0.3, z + b, 10)); K.G(0.4, 0.3, 0.2, red, x, y - 0.1, z + 0.85); });
    return { top: 46, hx: 11, hz: 11, crown: 68, keepProp: true, solids: [[0, 0, 8.6, 8.6, 60, 46], [0, 0, 0.8, 0.8, 68.5, 60]] };
  },
  /* Kick Arena: a football stadium, open to the street. A roofed grandstand at the back, two side stands, the striped pitch with goals, a gate and four floodlight towers */
  "kick-arena"(K) {
    const con = 0xD9D4C8, dk = 0x4B5563, white = 0xFFFFFF, blue = 0x2F6FD6, red = 0xD94141, g1 = 0x3FA35A, g2 = 0x57B56C;
    K.B(24, 12, 5, con, 0, 6.3, -8.5); [[2.2, -5.2, blue], [4.4, -6.4, red], [6.6, -7.6, blue]].forEach(([h, z, col]) => K.B(20, h, 1.3, col, 0, 0.3 + h / 2, z));   /* grandstand and its seat tiers */
    K.B(25, 0.6, 9.5, dk, 0, 13.2, -6.6).rotation.x = -0.1; [-10, 0, 10].forEach((x) => K.B(0.5, 12.6, 0.5, white, x, 6.6, -6.2)); K.B(24.2, 1.1, 0.4, blue, 0, 11.2, -5.95);
    [-1, 1].forEach((sd) => { K.B(3.6, 7, 14, con, sd * 10.2, 3.8, 1); K.B(1.4, 4, 14, red, sd * 7.7, 2.3, 1); K.B(1.3, 2, 14, blue, sd * 6.4, 1.3, 1); K.B(3.8, 0.4, 14.2, dk, sd * 10.2, 7.5, 1); });
    for (let k = 0; k < 6; k++) K.B(1.9, 0.2, 8.6, k % 2 ? g2 : g1, -4.75 + k * 1.9, 0.5, 1.2);   /* the pitch, mown in stripes */
    K.B(0.12, 0.06, 8.6, white, 0, 0.62, 1.2); K.Cy(1.4, 1.4, 0.06, white, 0, 0.61, 1.2, 24); K.Cy(1.28, 1.28, 0.08, g1, 0, 0.62, 1.2, 24);
    [-1, 1].forEach((sd) => { K.B(0.14, 1.5, 0.14, white, sd * 5.5, 1.3, 0); K.B(0.14, 1.5, 0.14, white, sd * 5.5, 1.3, 2.4); K.B(0.14, 0.14, 2.5, white, sd * 5.5, 2.05, 1.2); });
    [-1, 1].forEach((sd) => { K.B(7, 2.4, 0.8, con, sd * 8.5, 1.5, 8.6); K.B(1.1, 6.4, 1.1, con, sd * 4.4, 3.5, 8.6); }); K.B(9.9, 1.5, 0.9, blue, 0, 6.4, 8.6); K.B(9.9, 0.5, 0.9, red, 0, 5.4, 8.6);   /* the gate */
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { K.Cy(0.3, 0.42, 20, 0x8C939A, a * 12.6, 10.3, b * 10.4, 8); const l = K.G(3.4, 1.9, 0.4, 0xFFF4D6, a * 12.2, 20.6, b * 10, 0); l.rotation.y = Math.atan2(-a, -b); l.rotation.x = 0.35; });
    K.Cy(1, 1.2, 0.9, dk, 15, 0.75, 14.5); K.S(1.5, white, 15, 2.6, 14.5); [[15, 4.05, 14.5], [16.3, 2.7, 15], [13.9, 2.5, 15.2], [15.2, 1.9, 15.8]].forEach(([x, y, z]) => K.S(0.45, 0x15161A, x, y, z));
    return { top: 13.6, hx: 12, hz: 9, solids: [[-12.6, -10.4, 1.9, 1.2, 21.8], [12.6, -10.4, 1.9, 1.2, 21.8], [-12.6, 10.4, 1.9, 1.2, 21.8], [12.6, 10.4, 1.9, 1.2, 21.8]] };
  },
  /* Island of Deceit: a pirate game. A ship aground on a sandy island, with sails, cannons, palms and a treasure chest */
  "island-of-deceit"(K) {
    const sand = 0xE2C58F, wood = 0x6B4A2E, plank = 0x8A6540, sail = 0xEFE8D8, blk = 0x15161A, mast = 0x4A3320, lamp = 0xFFD98A;
    K.Cy(16, 17.5, 1, sand, 0, 0.8, -1, 24).scale.z = 0.72;
    K.at(0, 0, 0, 0, 1.22);   /* the ship, built at a handy size and scaled up */
    K.B(20, 3.4, 8, wood, 0, 3, 0); K.B(5.66, 3.4, 5.66, wood, 10, 3, 0).rotation.y = Math.PI / 4; K.B(6, 3, 8, wood, -9.5, 5.9, 0); K.B(20.4, 0.5, 8.25, blk, 0, 4.2, 0); K.B(26.5, 0.3, 8.4, plank, 0.6, 4.85, 0);
    [4.05, -4.05].forEach((z) => K.B(19.5, 0.9, 0.2, plank, 0.5, 5.45, z)); K.B(6.3, 0.3, 8.3, plank, -9.5, 7.5, 0); [-1.8, 0, 1.8].forEach((z) => K.G(0.15, 1, 1, lamp, -12.56, 6, z)); [-11, -8.5].forEach((x) => K.G(1, 1, 0.15, lamp, x, 6, 4.06));
    [-4, 0, 4].forEach((x) => { K.Cy(0.32, 0.4, 1.9, blk, x, 3.4, 4.7, 10).rotation.x = Math.PI / 2; });
    [[-3.5, 18], [5, 16]].forEach(([x, h]) => { K.Cy(0.28, 0.36, h, mast, x, 5 + h / 2, -1.2, 8); [0.42, 0.82].forEach((f, n) => { const y = 5 + h * f, sl = K.B(0.14, h * 0.32, 8 - n * 1.8, sail, x, y, -1.2); sl.rotation.y = 1.05; const yd = K.B(0.22, 0.22, 8.6 - n * 1.8, mast, x, y + h * 0.17, -1.2); yd.rotation.y = 1.05; }); });
    K.B(2.4, 1.5, 0.08, blk, 6.3, 21.9, -1.2); K.S(0.36, sail, 6.3, 22.05, -1.1, true); [0.6, -0.6].forEach((a) => { K.B(1.1, 0.14, 0.06, sail, 6.3, 21.6, -1.13).rotation.z = a; });
    K.Cb(0.95, 0.7, 0.8, plank, -3.5, 15.6, -1.2, 10); [1.8, 3].forEach((x) => K.Cb(0.5, 0.5, 1, 0x7A4A2E, x, 5, 2.4, 10)); K.B(4, 1.3, 6.4, wood, 9, 5.5, 0); K.Cy(0.14, 0.2, 6, mast, 14.2, 6.6, 0, 8).rotation.z = -1.2; K.at();
    palmAt(K, -15, 6, 7); palmAt(K, 15.5, -7, 6.5); palmAt(K, 12, 9.5, 5.5); K.B(1.8, 1.1, 1.2, 0x7A4A2E, 6.5, 1.85, 9.6); K.G(1.6, 0.35, 1, 0xFFD24A, 6.5, 2.5, 9.6); K.S(1.4, 0x7B7F86, -10, 1.6, 9.2).scale.y = 0.6; K.S(1, 0x7B7F86, -8.3, 1.4, 10.2).scale.y = 0.6;
    return { top: 6.1, hx: 14.5, hz: 5.2, rx: 18, solids: [[0.7, -1.4, 10, 2.4, 28.5], [0.7, 0, 16.5, 5.4, 9.6]] };
  },
  /* Sales Bets Game: a casino in the Las Vegas manner. A flat-roofed hall with a lit portico; on the roof a big CASINO sign with blinking bulbs, and behind it
     a giant roulette wheel leaning toward the street between the dice and the chips. A slot machine, playing cards and a red carpet outside. No dome: it read as a shrine */
  "sales-bets-game"(K, X) {
    const red = 0xA3162E, gold = 0xF2C14E, cream = 0xF5E9D0, blk = 0x15161A, white = 0xFFFFFF, pink = 0xFF3D9A, bulb = 0xFFE9A8, felt = 0x0E7A3A, chipRed = 0xC2182F;
    K.Bb(24, 10, 14, red, 0, 0.3, -3); K.Bb(24.8, 0.8, 14.8, gold, 0, 10.3, -3);
    [-7.5, 7.5].forEach((x) => K.Bb(0.5, 0.8, 0.5, blk, x, 11.1, 3.4)); K.Bb(19.4, 4.2, 0.5, blk, 0, 11.7, 3.4); X.sign("CASINO", 18.4, 3.3, 0, 13.8, 3.67, "#15161A", "#FFD24A");   /* the roof sign */
    [16.05, 11.55].forEach((y) => K.G(19.8, 0.3, 0.3, pink, 0, y, 3.5)); [-1, 1].forEach((sd) => K.G(0.3, 4.6, 0.3, pink, sd * 9.85, 13.8, 3.5)); for (let k = 0; k < 14; k++) K.G(0.5, 0, 0, bulb, -9.1 + k * 1.4, 16.5, 3.5, "dot");
    const blink = X.mini((k) => { for (let j = 0; j < 13; j++) k.G(0.5, 0, 0, bulb, -8.4 + j * 1.4, 16.5, 3.5, "dot"); for (let j = 0; j < 8; j++) k.G(0.5, 0, 0, bulb, -6.125 + j * 1.75, 7.5, 7.35, "dot"); });   /* every other bulb blinks */
    X.tick((t) => { const on = Math.floor(t * 2.5) % 2 === 0; blink.children.forEach((m) => { m.visible = on; }); });
    K.Bb(5, 2, 1.4, blk, 0, 11.1, -1.2); K.Bb(5.4, 0.3, 1.8, gold, 0, 13.1, -1.2); K.Cb(0.5, 0.7, 10.9, gold, 0, 11.1, -6.4, 10);   /* the wheel rests on a plinth and a post */
    K.at(0, 18.4, -4, 0, 1, 1.05);
    K.Cy(5.6, 5.6, 0.9, 0x4A2E1A, 0, 0, 0, 32); K.To(5.6, 0.28, gold, 0, 0.45, 0).rotation.x = Math.PI / 2; K.Cy(4.9, 4.9, 0.3, felt, 0, 0.42, 0, 32);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; K.B(1.25, 0.3, 1.5, k === 0 ? 0x1E8E4E : k % 2 ? blk : chipRed, Math.cos(a) * 4.1, 0.6, Math.sin(a) * 4.1).rotation.y = Math.PI / 2 - a; }
    K.Cy(3.2, 3.2, 0.5, 0x7A4A22, 0, 0.65, 0, 24); K.Cob(1.1, 1.6, gold, 0, 0.9, 0, 12); [0, Math.PI / 2].forEach((a) => { K.B(5.6, 0.25, 0.35, gold, 0, 1.05, 0).rotation.y = a; }); K.S(0.45, white, 3.9, 0.95, 1.3, true);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; K.G(0.55, 0, 0, bulb, Math.cos(a) * 5.6, 0.7, Math.sin(a) * 5.6, "dot"); }   /* bulbs round the rim, so the wheel shows at night */
    K.at();
    [-6, -2.2, 2.2, 6].forEach((x) => { K.Cb(0.55, 0.65, 7, cream, x, 0.3, 5.6, 12); K.Bb(1.6, 0.4, 1.6, gold, x, 7.3, 5.6); });
    K.Bb(15, 0.9, 4.2, gold, 0, 7.7, 5.2); K.Bb(13.4, 2.6, 0.5, blk, 0, 8.6, 6.9); X.sign("JACKPOT 777", 12.6, 2.2, 0, 9.9, 7.17, "#15161A", "#FF5CB0");
    for (let k = 0; k < 9; k++) K.G(0.5, 0, 0, bulb, -7 + k * 1.75, 7.5, 7.35, "dot");
    K.Bb(4.4, 5.2, 0.3, blk, 0, 0.3, 4.1); K.G(0.14, 4.6, 0.1, bulb, 0, 2.9, 4.3); [-9, 9].forEach((x) => K.G(2.2, 3.6, 0.15, bulb, x, 5, 4.05));
    K.G(24.2, 0.3, 0.3, pink, 0, 9.6, 4.05); [-1, 1].forEach((sd) => K.G(0.3, 0.3, 14.2, pink, sd * 12.05, 9.6, -3));
    K.Bb(4, 0.08, 9, chipRed, 0, 0.3, 9.5); [[-2.6, 8], [2.6, 8], [-2.6, 12.5], [2.6, 12.5]].forEach(([x, z]) => { K.Cb(0.12, 0.16, 1.3, gold, x, 0.3, z, 8); K.S(0.24, gold, x, 1.7, z, true); });
    const die = (x, y, z, s, turn) => { K.at(x, y, z, turn, s); K.B(3.4, 3.4, 3.4, white, 0, 0, 0);
      [[-0.9, 0.9], [0.9, -0.9], [0, 0], [-0.9, -0.9], [0.9, 0.9]].forEach(([a, b]) => K.S(0.32, blk, a, b, 1.7, true));
      [[-0.9, -0.9], [0, 0], [0.9, 0.9]].forEach(([a, b]) => K.S(0.32, blk, a, 1.7, b, true)); [[-0.8, 0.8], [0.8, -0.8]].forEach(([a, b]) => K.S(0.32, blk, 1.7, a, b, true)); K.at(); };
    die(-9.3, 12.8, -5, 1, 0.5); die(-8.3, 15.86, -4.4, 0.8, -0.3);
    [chipRed, white, blk, 0x1E8E4E, 0x2F6FD6, white, chipRed].forEach((c, k) => K.Cb(2.5, 2.5, 0.6, c, 8.9, 11.1 + k * 0.6, -5, 20)); K.Cy(2.5, 2.5, 0.6, 0x1E8E4E, 9.3, 13.3, -1.1, 20).rotation.x = 1.15;
    K.Bb(4.6, 6.4, 3, chipRed, 14, 0.3, 8.6); K.Bb(5, 1.3, 3.3, gold, 14, 6.7, 8.6); K.Bb(3.8, 2.2, 0.2, gold, 14, 3.4, 10.1); X.sign("7  7  7", 3.4, 1.8, 14, 4.5, 10.23, "#FFFFFF", "#D9261C");   /* a slot machine */
    K.Bb(4, 0.5, 0.9, gold, 14, 1.9, 10.4); K.G(3.4, 0.5, 0.2, bulb, 14, 7.35, 10.27); K.Cb(0.14, 0.14, 2.8, 0xC9CED6, 16.6, 3, 8.6, 8); K.S(0.5, chipRed, 16.6, 6.1, 8.6, true); K.B(0.5, 0.3, 0.3, 0xC9CED6, 16.4, 3.2, 8.6);
    [[12.6, 11.4], [13.6, 11.9], [15, 11.5]].forEach(([x, z]) => K.Cb(0.5, 0.5, 0.14, gold, x, 0.3, z, 12));
    [[16.5, 1.5, -0.5, chipRed], [18, 3.6, -0.95, blk]].forEach(([x, z, turn, c]) => { K.at(x, 0.3, z, turn, 1, -0.25); K.B(3, 4.4, 0.16, white, 0, 2.3, 0); K.B(1.2, 1.2, 0.2, c, 0, 2.3, 0.03).rotation.z = Math.PI / 4; K.at(); });
    palmAt(K, 17, -8, 7); palmAt(K, -17, -8, 7.5); palmAt(K, -17, 15, 6);
    K.at(8.5, 0.3, 15.6); K.Bb(4.4, 0.8, 2, 0xD9261C, 0, 0.35, 0); K.Bb(2.2, 0.7, 1.75, 0x1D2633, -0.2, 1.15, 0); [[-1.4, -1], [-1.4, 1], [1.4, -1], [1.4, 1]].forEach(([a, b]) => { K.Cy(0.45, 0.45, 0.3, blk, a, 0.45, b, 10).rotation.x = Math.PI / 2; }); K.at();
    return { top: 11.1, hx: 12, hz: 7.5, solids: [[0, -1.5, 10.6, 6.6, 24, 11.5], [14, 8.6, 2.6, 1.8, 8.2]] };
  },
  /* MotoTraffic Rider: a bike garage with a giant motorbike on its roof */
  "mototraffic-rider"(K) {
    const dk = 0x30343C, sil = 0xC9CED6, blk = 0x15161A, red = 0xD9261C, yel = 0xF0B429, iron = 0x4B5563;
    K.Bb(22, 6, 12, dk, 0, 0.3, -3); K.Bb(22.6, 0.5, 12.6, yel, 0, 6.3, -3);
    [-7, 0, 7].forEach((x) => { K.Bb(5.2, 4.4, 0.3, 0x8C939A, x, 0.3, 3.05); [1.4, 2.5, 3.6].forEach((y) => K.B(5.2, 0.12, 0.34, 0x5F666E, x, y, 3.07)); });
    for (let k = 0; k < 11; k++) K.B(2, 0.8, 0.2, k % 2 ? blk : 0xFFFFFF, -10 + k * 2, 5.6, 3.05);   /* chequered band */
    K.at(0, 6.8, -3);   /* the bike, built from the roof up, front wheel to the right */
    [-5.6, 5.6].forEach((x) => { K.To(3.2, 0.75, blk, x, 3.95, 0); K.Cy(2.5, 2.5, 0.35, sil, x, 3.95, 0, 20).rotation.x = Math.PI / 2; K.Cy(0.6, 0.6, 1.2, iron, x, 3.95, 0, 10).rotation.x = Math.PI / 2; });
    K.Bb(1.2, 2.7, 1.8, dk, 0, 0, 0); K.B(3.4, 2.6, 1.7, iron, 0, 4, 0); K.B(2.4, 1.2, 2.1, sil, 0.2, 3.2, 0);
    K.S(1.9, red, 1.2, 6.4, 0).scale.set(1.45, 0.8, 0.75); K.B(4.4, 0.7, 1.5, blk, -2.6, 6.5, 0).rotation.z = 0.06; K.B(2.4, 0.6, 1.3, red, -5.2, 7, 0).rotation.z = 0.25;
    [-0.65, 0.65].forEach((z) => { K.Cy(0.26, 0.26, 5.4, sil, 4.35, 6.3, z, 8).rotation.z = 0.49; K.B(5.6, 0.4, 0.35, sil, -3, 4.1, z); });
    K.Cy(0.2, 0.2, 3.8, blk, 3, 8.8, 0, 8).rotation.x = Math.PI / 2; K.G(1.5, 0, 0, 0xFFF4D6, 4.2, 7.7, 0, "sphere"); K.B(0.3, 1.9, 1.7, 0x9FD8FF, 3.8, 9.3, 0).rotation.z = -0.4;
    K.Cy(0.5, 0.36, 5.4, sil, -3.6, 3.1, 1.25, 10).rotation.z = Math.PI / 2 - 0.12; K.B(2.8, 0.2, 1.1, red, 5.6, 8.15, 0);
    K.at();
    K.Bb(20, 0.06, 3.4, 0x3A3F47, 2, 0.3, 8.5); for (let k = 0; k < 5; k++) K.Bb(1.6, 0.08, 0.22, 0xFFFFFF, -5.5 + k * 3.6, 0.32, 8.5);   /* a strip of road */
    [[-4, 11.5], [1, 11.5], [6.5, 6.2], [11.5, 6.2]].forEach(([x, z]) => { K.Cob(0.45, 1.3, 0xFF7A1A, x, 0.3, z, 10); K.Bb(1, 0.12, 1, 0xFF7A1A, x, 0.3, z); });
    for (let k = 0; k < 4; k++) K.To(1.1, 0.42, blk, 15.5, 0.72 + k * 0.8, 3).rotation.x = Math.PI / 2;
    K.B(3.4, 0.3, 6.5, yel, 15, 1.6, 10.4).rotation.x = 0.4; K.Bb(3.2, 2.7, 0.3, 0x8C939A, 15, 0.3, 7.5);
    K.Bb(1.2, 2.6, 0.8, red, -9, 0.3, 4.2); K.G(0.8, 0.5, 0.1, 0xFFF4D6, -9, 2.3, 4.62);
    return { top: 17.2, hx: 11, hz: 3.4 };
  },
  /* Boba Tea Serving Game: a pastel tea shop with a giant cup of boba tea on its roof */
  "boba-tea"(K, X) {
    const pink = 0xF7B9CB, hot = 0xEE5C8A, cream = 0xFFF1E0, tea = 0xE8C49A, wood = 0x8A5A44, blk = 0x1D1410, white = 0xFFFFFF;
    K.Bb(16, 7, 10, cream, 0, 0.3, -3); K.Bb(17, 0.6, 11, pink, 0, 7.3, -3);
    for (let k = 0; k < 8; k++) K.B(2, 0.3, 3.2, k % 2 ? white : hot, -7 + k * 2, 5, 3.4).rotation.x = 0.3;   /* striped awning */
    K.B(6.6, 3, 0.2, 0x9FD8FF, -3.6, 3, 2.05); K.Bb(7, 1.3, 1, wood, -3.6, 0.3, 2.6); K.Bb(2.8, 4.4, 0.2, wood, 4.6, 0.3, 2.05); K.G(0.3, 0.3, 0.1, 0xFFE9A8, 5.6, 2.4, 2.2);
    [tea, 0xC9E4A8, pink].forEach((c, k) => K.Cb(0.32, 0.24, 0.75, c, -5.6 + k * 2, 1.6, 2.7, 10));
    X.sign("BOBA TEA", 9, 1.3, 0, 6.5, 2.06, "#EE5C8A", "#FFFFFF");
    K.Cb(4.2, 3, 9, tea, 0, 7.9, -3, 28);   /* the cup, wider at the top */
    for (let k = 0; k < 16; k++) { const a = k / 8 * Math.PI * 2 + (k < 8 ? 0 : 0.4), y = k < 8 ? 8.8 : 10.2, r = 3 + (y - 7.9) / 9 * 1.2; K.S(0.7, blk, Math.sin(a) * r, y, -3 + Math.cos(a) * r, true); }   /* the pearls */
    K.Cb(4.4, 4.4, 0.6, hot, 0, 16.6, -3, 28); K.D(4.3, pink, 0, 17.2, -3).scale.y = 0.55; K.Cy(0.5, 0.5, 9.5, hot, 1.6, 20.4, -3, 10).rotation.z = -0.22;
    [-1.3, 1.3].forEach((x) => { K.S(0.5, blk, x, 13.6, 0.55, true); K.S(0.45, pink, x * 1.75, 12.8, 0.05, true); }); K.B(1.2, 0.3, 0.2, hot, 0, 12.6, 0.62);
    [[11, 9, 0xFFD45E], [14.5, 3, 0x8FD3F4]].forEach(([x, z, c]) => { K.Cb(0.12, 0.12, 3.6, white, x, 0.3, z, 6); K.Cb(1.2, 1.2, 0.15, white, x, 1.4, z, 14); K.Cob(2.4, 1.2, c, x, 3.5, z, 12); [-1.5, 1.5].forEach((d) => K.Cb(0.45, 0.45, 0.8, hot, x + d, 0.3, z, 10)); });
    K.B(1.6, 2.2, 0.15, 0x2B2F36, 8, 1.4, 5.6).rotation.x = -0.2; [2.4, 6.8].forEach((x) => { K.Cb(0.5, 0.4, 0.8, hot, x, 0.3, 2.8, 10); K.S(0.6, 0x4FA33C, x, 1.5, 2.8, true); });
    return { top: 8, hx: 8.5, hz: 3.6, solids: [[0.5, -3, 4.8, 4.8, 25.6]] };
  },
  /* Hack and Slash ARPG: a boss keep that carries the board, a fighting arena in front of it, and a giant sword driven into a rock */
  "hack-and-slash-arpg"(K) {
    const stone = 0x3B3F4A, dark = 0x2B2E37, pale = 0x8A8479, sand = 0xD9C49A, steel = 0xD9DEE4, gold = 0xC9A227, fire = 0xFF8A2A, blood = 0x8E1B2A, timber = 0x5A3A22;
    K.Bb(18, 46, 9, stone, 0, 0.3, -9.5);
    for (let k = 0; k < 5; k++) { K.Bb(2, 1.8, 1.2, stone, -8 + k * 4, 46.3, -5.6); K.Bb(2, 1.8, 1.2, stone, -8 + k * 4, 46.3, -13.4); }
    [-1, 1].forEach((sd) => { K.Cb(2.3, 2.5, 41, dark, sd * 10.2, 0.3, -9.5, 12); K.Cob(3, 5.5, blood, sd * 10.2, 41.3, -9.5, 12); [16, 28].forEach((y) => K.G(0.35, 1.8, 0.3, fire, sd * 10.2, y, -7.1)); });
    K.Bb(5, 7, 0.4, 0x15161A, 0, 0.3, -4.9); K.Cy(2.5, 2.5, 0.4, 0x15161A, 0, 7.3, -4.9, 20).rotation.x = Math.PI / 2; for (let k = 0; k < 5; k++) K.Bb(0.2, 8.6, 0.2, 0x6B6F76, -2 + k, 0.3, -4.6);
    [-3.8, 3.8].forEach((x) => { K.Bb(0.3, 1.2, 0.3, timber, x, 5, -4.7); K.G(0.9, 0, 0, fire, x, 6.7, -4.6, "dot"); K.B(1.8, 6, 0.15, blood, x * 1.75, 10, -4.9); K.B(0.8, 0.8, 0.2, gold, x * 1.75, 11.2, -4.85).rotation.z = Math.PI / 4; });
    const ax = -1, az = 5.2, ar = 7.9;   /* the arena: a ring of wall with a gate to the street and one to the keep */
    K.Cb(7.5, 7.7, 0.4, sand, ax, 0.3, az, 28); K.Cb(2.2, 2.2, 0.05, blood, ax, 0.7, az, 20);
    for (let k = 0; k < 16; k++) { if (k === 4 || k === 12) continue; const a = k / 16 * Math.PI * 2, x = ax + Math.cos(a) * ar, z = az + Math.sin(a) * ar;
      K.Bb(2.9, 3.4, 1.1, pale, x, 0.3, z).rotation.y = Math.PI / 2 - a; K.Bb(3.1, 0.4, 1.4, 0xA8A294, x, 3.7, z).rotation.y = Math.PI / 2 - a;
      if (k % 4 === 2) { K.Bb(0.25, 1.2, 0.25, timber, x, 4.1, z); K.G(0.8, 0, 0, fire, x, 5.7, z, "dot"); } }
    K.S(3.2, 0x7B7F86, 13.5, 1.5, 6.5).scale.y = 0.55; K.S(1.6, 0x6B6F76, 16, 0.9, 8.5, true).scale.y = 0.6;
    K.at(13.5, 1.6, 6.5, 0.25, 1, 0, 0.09);   /* the sword, leaning a little */
    K.Bb(1.8, 21, 0.4, steel, 0, 0, 0); K.Bb(0.45, 19, 0.5, 0xAEB6C0, 0, 0.6, 0); K.Bb(6.6, 0.9, 1.1, gold, 0, 21, 0); [-3.3, 3.3].forEach((x) => K.S(0.7, gold, x, 21.45, 0, true));
    K.Cb(0.42, 0.42, 4.2, 0x5A2A1E, 0, 21.9, 0, 8); K.S(1, gold, 0, 26.9, 0, true); K.G(1, 0, 0, 0xFF3B3B, 0, 21.45, 0.5, "dot");
    K.at();
    return { top: 46.3, hx: 9, hz: -5, crown: 49, box: [0, -9.5, 12.6, 5], solids: [[13.5, 6.5, 3.6, 1.6, 30], [-1, 5.2, 8.7, 8.7, 4.6]] };   /* hz: the keep's front wall, where the board hangs */
  },
  /* KungFu Karate Fighting: a dojo hall with sweeping eaves and red columns, a gate, stone lanterns and a small pagoda */
  "kungfu-karate"(K) {
    const cream = 0xF3EAD8, red = 0xC62F24, tile = 0x2F4A4F, timber = 0x3A2A22, stone = 0xB9B4A8, gold = 0xE2B33A, lamp = 0xFFD98A;
    K.Bb(24, 1, 16, stone, 0, 0.3, -2); K.Bb(8, 0.5, 1.4, stone, 0, 0.3, 6.7);
    K.Bb(20, 7.5, 12, cream, 0, 1.3, -2); K.Bb(20.4, 0.7, 12.4, timber, 0, 8.1, -2); K.Bb(18, 1.4, 10, cream, 0, 8.8, -2); K.Bb(18.6, 0.6, 10.6, timber, 0, 10.2, -2);
    for (let k = 0; k < 6; k++) K.Cb(0.42, 0.42, 7.5, red, -9.5 + k * 3.8, 1.3, 4.5, 10);
    K.B(25, 0.5, 4.4, tile, 0, 8.6, 5.4).rotation.x = 0.32; K.B(25, 0.5, 4.4, tile, 0, 8.6, -9.4).rotation.x = -0.32;   /* the eaves, sloping out on all four sides */
    [-1, 1].forEach((sd) => { K.B(4.4, 0.5, 17, tile, sd * 11.4, 8.6, -2).rotation.z = -sd * 0.32; [7.3, -11.3].forEach((z) => K.S(0.55, gold, sd * 13, 8.1, z, true)); });
    K.Bb(3.8, 5.4, 0.3, 0x5A2A1E, 0, 1.3, 4.05); [[-0.9, 3.2], [0.9, 3.2], [-0.9, 4.8], [0.9, 4.8]].forEach(([x, y]) => K.S(0.18, gold, x, y, 4.25, true));
    K.Cy(0.9, 0.9, 0.2, gold, 0, 7.6, 4.1, 16).rotation.x = Math.PI / 2; K.Cy(0.6, 0.6, 0.26, red, 0, 7.6, 4.1, 16).rotation.x = Math.PI / 2;
    [-6, 6].forEach((x) => { K.Cy(1.4, 1.4, 0.2, 0x2B3140, x, 4.6, 4.05, 20).rotation.x = Math.PI / 2; K.B(2.8, 0.18, 0.25, red, x, 4.6, 4.1); K.B(0.18, 2.8, 0.25, red, x, 4.6, 4.1); });
    [-3.6, 3.6].forEach((x) => K.Cb(0.42, 0.5, 7.2, red, x, 0.3, 10, 10)); K.B(9.2, 0.6, 0.8, red, 0, 6.3, 10); K.B(10.8, 0.7, 1.1, 0x1D1D1D, 0, 7.8, 10); K.B(1, 1.1, 0.3, gold, 0, 7.05, 10);   /* the gate */
    [-7, 7].forEach((x) => { K.Cb(0.35, 0.45, 1.5, stone, x, 0.3, 8.5, 8); K.Bb(1.3, 1, 1.3, stone, x, 1.8, 8.5); K.G(0.9, 0.6, 1.36, lamp, x, 2.3, 8.5); K.Cob(1.2, 0.9, 0x6B6F76, x, 2.8, 8.5, 4).rotation.y = Math.PI / 4; });
    [[5, 4.2, 0], [4, 3.6, 5.6], [3, 3, 10.6]].forEach(([w, h, y]) => { K.Bb(w, h, w, cream, 15.5, 0.3 + y, 12); K.Cob(w * 0.95, 1.5, tile, 15.5, 0.2 + y + h, 12, 4).rotation.y = Math.PI / 4;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.Bb(0.3, h, 0.3, red, 15.5 + a * w / 2, 0.3 + y, 12 + b * w / 2)); });
    K.Cb(0.1, 0.1, 2.4, gold, 15.5, 15.3, 12, 6); K.S(0.4, gold, 15.5, 17.9, 12, true);
    for (let k = 0; k < 5; k++) { const x = -16.6 + k * 0.75, z = -5 + (k % 2) * 1.2, h = 7 + k * 0.7; K.Cb(0.14, 0.17, h, 0x5E9B3A, x, 0.3, z, 6); K.Cob(0.9, 1.9, 0x4FA33C, x, h - 0.9, z, 6); }
    K.Cb(0.35, 0.35, 3, 0x8A6540, 11, 1.3, 5.2, 8); [2.4, 3.2, 3.9].forEach((y, k) => { K.Cy(0.12, 0.12, 1.7, 0x8A6540, 11, y, 5.2, 6).rotation.set(Math.PI / 2, 0, k * 1.1); });   /* a wooden training dummy */
    return { top: 10.8, hx: 12, hz: 4, solids: [[15.5, 12, 3.2, 3.2, 18.6]] };
  },
  /* FPS Commando: a military base. A camouflaged bunker, sandbags, a watchtower, a helicopter on its pad, a tank and a fence */
  "fps-commando"(K) {
    const ol = 0x6B7354, dkol = 0x4E5540, ltol = 0x8A8F5E, tan = 0xB8A679, gun = 0x3A3F36, wood = 0x5A4632, blk = 0x1D2026, yel = 0xF0B429, grey = 0x6B6F76;
    K.Bb(22, 9, 12, ol, 0, 0.3, -4); K.Bb(22.8, 0.8, 12.8, dkol, 0, 9.3, -4);
    [[-8, 7.2, 4, 2], [-3.4, 2.2, 3, 2], [7.5, 7.4, 4.5, 1.6], [8.5, 2.4, 3, 2.4], [2.6, 7.6, 3, 1.2]].forEach(([x, y, w, h], k) => K.B(w, h, 0.12, k % 2 ? ltol : dkol, x, y, 2.03));
    K.B(0.12, 2.4, 4, dkol, 11.03, 6, -6); K.B(0.12, 2, 3, ltol, 11.03, 3, -1); K.B(0.12, 2.2, 3.6, dkol, -11.03, 5, -2);
    K.Bb(5.4, 5.4, 0.35, gun, 0, 0.3, 2.1); for (let k = 0; k < 6; k++) K.B(0.9, 0.6, 0.2, k % 2 ? blk : yel, -2.25 + k * 0.9, 6.1, 2.12);
    [-7.5, 7.5].forEach((x) => K.B(3.6, 0.7, 0.2, blk, x, 5, 2.08));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - r; k++) K.B(1.7, 0.7, 1, tan, 3.6 + r * 0.85 + k * 1.75, 0.65 + r * 0.7, 8.6);   /* sandbags */
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) K.B(1, 0.7, 1.7, tan, 13.6, 0.65 + r * 0.7, 6.8 - k * 1.75 - r * 0.5);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { K.Bb(0.3, 9, 0.3, wood, 16 + a * 1.6, 0.3, 13 + b * 1.6); K.Bb(0.2, 2.6, 0.2, wood, 16 + a * 2, 9.6, 13 + b * 2); });   /* watchtower */
    K.Bb(4.4, 0.3, 4.4, wood, 16, 9.3, 13); [-1, 1].forEach((sd) => { K.Bb(4.4, 1.3, 0.2, ol, 16, 9.6, 13 + sd * 2.1); K.Bb(0.2, 1.3, 4.4, ol, 16 + sd * 2.1, 9.6, 13); });
    K.Cob(3.6, 1.4, dkol, 16, 12.2, 13, 4).rotation.y = Math.PI / 4; K.G(0.9, 0, 0, 0xFFF4D6, 16, 11, 15.3, "dot");
    K.Cb(4.4, 4.4, 0.15, 0x3A3F47, -14.5, 0.3, 7, 28); [-1, 1].forEach((sd) => K.Bb(0.5, 0.05, 3, yel, -14.5 + sd, 0.45, 7)); K.Bb(2, 0.05, 0.5, yel, -14.5, 0.45, 7);   /* helipad */
    K.at(-14.5, 0.45, 7, 0.6); [-0.8, 0.8].forEach((z) => { K.B(3.4, 0.14, 0.14, blk, 0, 0.1, z); K.B(0.12, 0.7, 0.12, blk, 0.9, 0.45, z); K.B(0.12, 0.7, 0.12, blk, -0.7, 0.45, z); });
    K.S(1.3, ol, 0.3, 1.6, 0).scale.set(1.5, 0.95, 0.95); K.S(0.95, 0x9FD8FF, 1.5, 1.7, 0, true); K.B(3.6, 0.35, 0.35, ol, -2.8, 1.9, 0); K.B(0.2, 1.2, 0.8, dkol, -4.5, 2.4, 0);
    K.Cb(0.12, 0.12, 0.6, blk, 0.2, 2.7, 0, 6); K.B(7.4, 0.08, 0.4, blk, 0.2, 3.35, 0); K.B(0.4, 0.08, 7.4, blk, 0.2, 3.35, 0); K.B(0.08, 1.4, 0.2, blk, -4.6, 2.6, 0.3); K.at();
    K.at(10, 0.3, 15, 0.25); [-1.3, 1.3].forEach((z) => K.Bb(5.6, 1, 0.8, blk, 0, 0, z)); K.Bb(5.2, 0.9, 2.2, ol, 0, 0.55, 0); K.Bb(2.6, 0.9, 1.9, dkol, -0.2, 1.45, 0);   /* tank */
    K.Cy(0.16, 0.16, 3.6, gun, 2.6, 1.95, 0, 8).rotation.z = Math.PI / 2 - 0.06; K.Cb(0.5, 0.5, 0.25, gun, -0.6, 2.35, 0, 10); K.at();
    K.Cb(0.3, 0.3, 2.6, grey, -7.5, 10.1, -8.2, 8); K.Co(2.2, 1, 0xC9CED6, -7.5, 13.2, -8.2, 16).rotation.x = -2.2; K.Cb(0.08, 0.08, 5, blk, 8, 10.1, -8.5, 6);   /* radar dish and aerial */
    for (let k = 0; k < 10; k++) K.Bb(0.2, 3, 0.2, grey, -18 + k * 4, 0.3, -18); [1.6, 2.9].forEach((y) => { K.B(36, 0.08, 0.08, grey, 0, y, -18); [-19, 19].forEach((x) => K.B(0.08, 0.08, 16, grey, x, y, -10)); });
    [-19, 19].forEach((x) => { for (let k = 0; k < 4; k++) K.Bb(0.2, 3, 0.2, grey, x, 0.3, -14 + k * 4); });
    K.Bb(1.8, 1.4, 1.8, 0x7A6A42, 5, 0.3, 5.5); K.Bb(1.6, 1.2, 1.6, dkol, 7, 0.3, 5.2); K.Bb(1.4, 1.1, 1.4, 0x7A6A42, 5.4, 1.7, 5.4);
    K.Bb(0.4, 1.6, 0.4, yel, -3.5, 0.3, 12); for (let k = 0; k < 6; k++) K.B(1.2, 0.3, 0.3, k % 2 ? 0xFFFFFF : 0xD9432F, -2.7 + k * 1.2, 1.7, 12);   /* barrier at the entrance */
    return { top: 10.1, hx: 11, hz: 2, solids: [[16, 13, 2.8, 2.8, 14], [-14.5, 7, 4, 4, 4.2], [10, 15, 3.2, 1.8, 3]] };
  },
  /* Bank Manager Simulator: a classic bank. Steps, a row of columns under a pediment, a bronze door, stacks of coins and a safe */
  "bank-manager"(K, X) {
    const stone = 0xE8E2D4, wall = 0xF2EDE0, white = 0xFAF7F0, bronze = 0x7A5A2E, gold = 0xF2C14E, gold2 = 0xE0A82E, glass = 0x26384A, steel = 0x6B7380, lamp = 0xFFF4D6;
    K.Bb(24, 1.2, 15, stone, 0, 0.3, -3.5); K.Bb(17, 0.8, 1.2, stone, 0, 0.3, 4.6); K.Bb(17, 0.4, 1.2, stone, 0, 0.3, 5.8);
    K.Bb(22, 11, 13, wall, 0, 1.5, -4.5); K.Bb(22.6, 0.6, 13.6, stone, 0, 12.5, -4.5);
    for (let k = 0; k < 6; k++) { const x = -8.75 + k * 3.5; K.Cb(0.7, 0.8, 8.4, white, x, 1.8, 3.1, 14); K.Bb(1.9, 0.3, 1.9, stone, x, 1.5, 3.1); K.Bb(1.9, 0.4, 1.9, stone, x, 10.2, 3.1); }
    K.Bb(21.4, 1.9, 2.6, wall, 0, 10.6, 2.9); K.Bb(22, 0.3, 3, stone, 0, 12.5, 2.9); prism(K, 2.6, 21.4, 3.2, wall, 0, 12.8, 2.9, true);
    K.Cy(1.1, 1.1, 0.3, gold, 0, 13.9, 4.25, 20).rotation.x = Math.PI / 2; X.sign("BANK", 9, 1.5, 0, 11.55, 4.22, "#F2EDE0", "#7A5A2E");
    K.Bb(3.6, 6.6, 0.3, bronze, 0, 1.5, 2.1); K.G(0.12, 6, 0.1, lamp, 0, 4.8, 2.3); [-8.6, -5, 5, 8.6].forEach((x) => K.B(1.7, 5.2, 0.2, glass, x, 5.6, 2.08));
    [[-15, 7, 5], [-17, 9.2, 8], [-14.2, 9.8, 3]].forEach(([x, z, n]) => { for (let k = 0; k < n; k++) K.Cb(1.5, 1.5, 0.45, k % 2 ? gold2 : gold, x, 0.3 + k * 0.45, z, 16); });
    K.Cy(1.5, 1.5, 0.4, gold, -12.6, 1.6, 8.2, 16).rotation.z = 1.25;
    K.Bb(4.6, 5.2, 3.6, 0x4B5563, 15, 0.3, 8); K.Bb(3.8, 4.4, 0.3, steel, 15, 0.7, 9.9); K.To(0.9, 0.16, 0xC9CED6, 15, 2.9, 10.15); K.B(1.8, 0.16, 0.16, 0xC9CED6, 15, 2.9, 10.15); K.B(0.16, 1.8, 0.16, 0xC9CED6, 15, 2.9, 10.15);   /* the safe */
    K.Bb(1.7, 0.5, 0.8, gold, 11.6, 0.3, 9.4); K.Bb(1.7, 0.5, 0.8, gold, 11.6, 0.3, 10.4); K.Bb(1.7, 0.5, 0.8, gold2, 11.6, 0.8, 9.9);
    [-9.5, 9.5].forEach((x) => { K.Cb(0.14, 0.18, 4.6, 0x2B2F36, x, 0.3, 6.5, 8); K.G(0.9, 0, 0, lamp, x, 5.3, 6.5, "dot"); });
    return { top: 13.1, hx: 11, hz: 2, solids: [[0, 2.9, 11.2, 1.8, 16.4, 12], [15, 8.4, 2.6, 2.2, 5.8], [-15.2, 8.6, 3, 2.6, 4]] };
  },
  /* Bank ATM Simulator: the building is a giant cash machine. Its screen is the billboard; below are the keypad, a card in the slot and banknotes coming out */
  "bank-atm"(K, X) {
    const teal = 0x127C86, dk = 0x0B5D66, lt = 0x1FA3B0, blk = 0x15161A, key = 0xE3E7EA, gold = 0xF2C14E, note = 0x7BC47F, band = 0xE8F5E9;
    K.Bb(19.5, 1, 13.5, dk, 0, 0.3, -5); K.Bb(18, 43, 12, teal, 0, 1.3, -5); K.Bb(19.4, 2.4, 13.4, dk, 0, 41.9, -4.4); X.sign("ATM", 7, 1.9, 0, 43.1, 2.32, "#0B5D66", "#FFFFFF");
    [-1, 1].forEach((sd) => K.B(0.12, 40, 2.4, lt, sd * 9.05, 22, -4));
    K.Bb(16, 8.2, 3, teal, 0, 1.3, 2); K.B(13.5, 0.8, 5, dk, 0, 10, 3.2).rotation.x = 0.35;   /* the console and its sloping keypad shelf */
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const v = -1.5 + j; K.B(1.05, 0.25, 0.72, key, -4.6 + i * 1.4, 10.47 - 0.343 * v, 3.37 + 0.939 * v).rotation.x = 0.35; }
    [0xD9432F, 0xF0B429, 0x3FA35A, key].forEach((c, j) => { const v = -1.5 + j; K.B(1.9, 0.25, 0.72, c, 0.2, 10.47 - 0.343 * v, 3.37 + 0.939 * v).rotation.x = 0.35; });
    K.B(3, 0.2, 2.2, blk, 4.3, 10.42, 3.35).rotation.x = 0.35;
    K.B(4.2, 0.5, 0.2, blk, 4.6, 7.4, 3.55); K.G(4.6, 0.14, 0.1, 0x55FF99, 4.6, 7.85, 3.6); K.B(3.6, 0.14, 3, gold, 4.6, 7.4, 4.9); K.B(3.6, 0.16, 0.5, 0x3A2A22, 4.6, 7.42, 5.6); K.B(0.7, 0.16, 0.6, 0xC9CED6, 3.6, 7.42, 4.6);   /* a card in the slot */
    K.B(9, 0.9, 0.2, blk, -2.6, 4.2, 3.55); for (let k = 0; k < 3; k++) K.B(7.6, 0.1, 3.4, note, -2.6, 4.2 + k * 0.14, 4.9 + k * 0.15).rotation.y = (k - 1) * 0.06; K.B(1.2, 0.5, 3.45, band, -2.6, 4.3, 5);   /* banknotes coming out */
    K.B(2.2, 0.3, 0.2, blk, 5.2, 4.2, 3.55); K.B(1.8, 0.05, 2.2, 0xFFFFFF, 5.2, 3.7, 4.4).rotation.x = 0.5;
    K.Cy(2.2, 2.2, 0.45, gold, 14, 2.5, 6, 20).rotation.set(Math.PI / 2, 0, 0.4); K.Cb(2.2, 2.2, 0.45, 0xE0A82E, 15.5, 0.3, 10, 20);
    K.Bb(4.2, 1.5, 2.2, note, -14.5, 0.3, 6); K.Bb(1, 1.54, 2.26, band, -14.5, 0.3, 6); K.Bb(4.2, 1.5, 2.2, note, -14.2, 1.8, 6.2).rotation.y = 0.3;
    [[-3, 9], [3, 9]].forEach(([x, z]) => K.Cb(0.14, 0.2, 1.4, 0xC9CED6, x, 0.3, z, 8)); K.B(6, 0.1, 0.1, 0xC2182F, 0, 1.55, 9);
    return { top: 44.3, hx: 9, hz: 1, box: [0, -5, 10, 7], solids: [[14.6, 7.6, 2.8, 2.8, 5], [0, 3.2, 8.2, 2.6, 11.5]] };
  },
  /* Reader Bee: a honeycomb library. Hexagonal cells on the walls, honey dripping from the roof, a giant open book, letter blocks and a bee that flies */
  "reader-bee"(K, X) {
    const honey = 0xF2B632, amber = 0xE39A1B, comb = 0x9A5F10, lit = 0xFFD45E, page = 0xFFF8E7, blk = 0x1D1410;
    K.Bb(22, 12, 12, honey, 0, 0.3, -4); K.Bb(22.8, 0.8, 12.8, amber, 0, 12.3, -4);
    for (let c = 0; c < 6; c++) for (let r = 0; r < 3; r++) { const x = -8.25 + c * 3.3, y = 2.6 + r * 3.3 + (c % 2 ? 1.65 : 0); if (y > 10.6 || (Math.abs(x) < 2 && y < 5)) continue;
      if ((c + r * 2) % 4 === 0) K.G(3.3, 0.5, 0, lit, x, y, 2.1, "hex").rotation.x = Math.PI / 2;
      else { K.Cy(1.65, 1.65, 0.5, comb, x, y, 2.1, 6).rotation.x = Math.PI / 2; K.Cy(1.2, 1.2, 0.6, amber, x, y, 2.12, 6).rotation.x = Math.PI / 2; } }
    K.Cy(2.3, 2.3, 0.5, 0x5A3A0A, 0, 2.6, 2.15, 6).rotation.x = Math.PI / 2;   /* a six-sided door */
    [-8, -4, 0].forEach((z, k) => [3.5, 7.5].forEach((y) => { K.Cy(1.65, 1.65, 0.5, comb, 11.1, y + (k % 2 ? 1.6 : 0), z, 6).rotation.z = Math.PI / 2; }));
    [[-9.5, 2.2], [-6.2, 1.2], [-3, 2.8], [0.8, 1.6], [4, 2.4], [7.2, 1.3], [9.8, 2]].forEach(([x, L]) => { K.Cb(0.45, 0.6, L, amber, x, 12.3 - L, 2.3, 8); K.S(0.55, amber, x, 12.3 - L, 2.3, true); });   /* honey drips */
    K.Bb(7.2, 1.2, 5, 0x2F6FD6, 12.8, 0.3, 7.5); K.Bb(6.4, 1.1, 4.4, 0x3FA35A, 12.8, 1.5, 7.5).rotation.y = 0.2; K.Bb(8.4, 0.25, 5.4, 0xD9432F, 12.8, 2.6, 7.5);   /* the open book on two closed ones */
    [-1, 1].forEach((sd) => { K.B(4, 0.5, 5, page, 12.8 + sd * 2, 3.25, 7.5).rotation.z = sd * 0.16; for (let k = 0; k < 4; k++) K.B(2.8, 0.06, 0.24, 0x9AA3AD, 12.8 + sd * 2, 3.54, 6 + k).rotation.z = sd * 0.16; });
    [[-15.2, 0.3, "A", "#D9432F", 0xD9432F], [-13.3, 0.3, "B", "#2F6FD6", 0x2F6FD6], [-14.25, 2.1, "C", "#3FA35A", 0x3FA35A]].forEach(([x, y, t, css, c]) => { K.Bb(1.8, 1.8, 1.8, c, x, y, 14); X.sign(t, 1.5, 1.5, x, y + 0.9, 14.92, css, "#FFFFFF"); });
    [[-15, 4, 0xF7A8C4], [-17, 6.5, 0xFFFFFF], [-14, 8, 0xB388FF], [-16.5, 10, 0xF7A8C4]].forEach(([x, z, c]) => { K.Cb(0.1, 0.1, 1.6, 0x4FA33C, x, 0.3, z, 5); K.S(0.55, c, x, 2.1, z, true); K.S(0.25, 0xFFD24A, x, 2.1, z + 0.45, true); });
    const bee = X.mini((k) => { k.S(1.3, 0xFFC928, 0, 0, 0).scale.set(1, 0.85, 1.35); [-0.55, 0.35].forEach((z) => { k.To(1.24, 0.22, blk, 0, 0, z).scale.y = 0.85; }); k.S(0.8, blk, 0, 0.1, 1.9);
      [-0.35, 0.35].forEach((x) => { k.S(0.22, 0xFFFFFF, x, 0.3, 2.55, true); k.Cy(0.05, 0.05, 0.9, blk, x, 0.95, 2.2, 5).rotation.x = 0.5; }); k.Co(0.3, 0.9, blk, 0, 0, -2.1, 8).rotation.x = -Math.PI / 2;
      [-1, 1].forEach((sd) => { const w = k.S(1.1, 0xDDF3FF, sd * 1.1, 1.2, -0.1, true); w.scale.set(1.1, 0.12, 0.6); w.rotation.z = sd * 0.5; }); });
    bee.scale.setScalar(1.3);
    X.tick((t) => { const a = t * 0.7; bee.position.set(12.8 + Math.sin(a) * 3.2, 9.5 + Math.sin(t * 2.1) * 0.7, 7.5 + Math.cos(a) * 2.2); bee.rotation.y = Math.atan2(Math.cos(a) * 3.2, -Math.sin(a) * 2.2); });
    return { top: 13.1, hx: 11, hz: 2, solids: [[12.8, 7.5, 4.6, 3.2, 4.4], [-14.25, 14, 2.2, 1.1, 4]] };
  },
  /* Family Simulator: Virtual Mom: a family home with a heart over the door, a giant pram and baby bottle, a swing and toy blocks */
  "virtual-mom"(K) {
    const peach = 0xFFE4CC, terra = 0xD9624B, white = 0xFFFFFF, glass = 0x9FD8FF, pinkc = 0xF7A8C4, blue = 0x8FC8F2, heart = 0xFF4D6D, grey = 0x8C939A, skin = 0xF2C29A;
    K.Bb(20, 9, 11, peach, 0, 0.3, -3.5); K.Bb(21, 0.6, 12, terra, 0, 9.3, -3.5);
    [[-7, 6.6], [-3.4, 6.6], [3.4, 6.6], [7, 6.6], [-6.5, 2.8], [6.5, 2.8]].forEach(([x, y]) => { K.B(2.8, 2.6, 0.16, white, x, y, 2.04); K.B(2.3, 2.1, 0.2, glass, x, y, 2.06); K.B(3.2, 0.3, 0.5, terra, x, y - 1.5, 2.2); });
    K.Bb(2.8, 4.6, 0.3, terra, 0, 0.3, 2.1); prism(K, 5, 3.4, 1.2, terra, 0, 5.1, 3.4); [-2, 2].forEach((x) => K.Cb(0.18, 0.18, 4.8, white, x, 0.3, 4.6, 8)); K.Bb(5, 0.3, 3, 0xE8D8C4, 0, 0.3, 3.5);
    [-0.7, 0.7].forEach((x) => K.G(1.8, 0, 0, heart, x, 8.2, 2.4, "sphere")); K.G(1.75, 1.75, 0.9, heart, 0, 7.5, 2.4).rotation.z = Math.PI / 4;   /* the heart */
    K.Bb(1.6, 3, 1.6, 0xB5533C, -4, 9.9, -8.2); K.Bb(2, 0.4, 2, 0x8E3F2C, -4, 12.9, -8.2);
    K.at(14.5, 0.3, 8, -0.4);   /* the pram */
    [[-1.7, -1.5], [1.7, -1.5], [-1.7, 1.5], [1.7, 1.5]].forEach(([a, b]) => { K.To(0.95, 0.2, 0x4B5563, a, 1.15, b); K.S(0.3, white, a, 1.15, b, true); });
    [-1.7, 1.7].forEach((x) => { K.Cy(0.1, 0.1, 3, grey, x, 1.15, 0, 6).rotation.x = Math.PI / 2; }); [-1.3, 1.3].forEach((z) => { K.B(3.6, 0.2, 0.2, grey, 0, 2, z); K.Cy(0.14, 0.14, 4, grey, -3.6, 5.6, z * 0.92, 6).rotation.z = 0.75; });
    K.S(2.6, blue, 0, 4.2, 0).scale.set(1.15, 0.72, 0.85); K.S(2.5, pinkc, -0.9, 5, 0).scale.set(0.9, 0.95, 0.9); K.Cy(0.18, 0.18, 2.8, pinkc, -5, 7.06, 0, 6).rotation.x = Math.PI / 2;
    K.at();
    K.Cb(1.5, 1.5, 5, white, -15, 0.3, 5, 16); for (let k = 0; k < 4; k++) K.B(1, 0.14, 0.1, pinkc, -15, 1.4 + k, 6.48);   /* the baby bottle */
    K.Cb(1.62, 1.62, 0.9, pinkc, -15, 5.3, 5, 16); K.Cb(0.6, 1.3, 0.9, skin, -15, 6.2, 5, 12); K.S(0.62, skin, -15, 7.3, 5, true);
    [-17.5, -13].forEach((x) => K.Bb(0.25, 5, 0.25, 0xD9432F, x, 0.3, 12)); K.B(5, 0.25, 0.25, 0xD9432F, -15.25, 5.3, 12);   /* the swing */
    [-16.1, -14.4].forEach((x) => { [-0.4, 0.4].forEach((d) => K.B(0.06, 3.4, 0.06, grey, x + d, 3.6, 12)); K.B(1.1, 0.14, 0.5, 0xFFD24A, x, 1.9, 12); });
    K.Bb(1.6, 1.6, 1.6, 0xFFD24A, 7.5, 0.3, 6.5); K.Bb(1.6, 1.6, 1.6, blue, 9.3, 0.3, 6.8); K.Bb(1.6, 1.6, 1.6, pinkc, 8.4, 1.9, 6.6).rotation.y = 0.3;
    K.Cb(0.4, 0.5, 3.2, 0x7A5A3A, 17, 0.3, -7, 8); K.S(2.6, 0x57B56C, 17, 5.4, -7); K.S(1.8, 0x4FA33C, 18.2, 4.3, -6, true);
    for (let k = 0; k < 9; k++) K.Bb(0.3, 1.3, 0.12, white, 3 + k * 1.8, 0.3, 17.6); K.B(15, 0.14, 0.1, white, 10.2, 1.1, 17.6);
    return { top: 9.9, hx: 10.5, hz: 2, solids: [[14.5, 8, 4.6, 3.4, 7.8], [-15, 5, 1.8, 1.8, 8], [-15.25, 12, 2.8, 0.6, 5.6], [17, -7, 2.8, 2.8, 8.2]] };
  },
  /* Mars Simulation: a base on red ground. A round habitat, two domes joined by tubes, a rocket on its pad, a rover and solar panels */
  "mars-simulation"(K) {
    const rust = 0xB5533C, dkr = 0x8E3F2C, white = 0xECEFF1, grey = 0x8C939A, org = 0xE8702A, navy = 0x1F3A6B, glassc = 0x9FD8E8, port = 0x9FE8FF, blk = 0x2B2F36;
    const out = (o, a) => { o.rotation.order = "YXZ"; o.rotation.set(Math.PI / 2, a, 0); return o; };   /* lay a disc or tube on its side, facing the direction a */
    K.Cb(18.6, 19, 0.25, rust, 0, 0.3, 0, 32);
    [[-16, -9, 1.6], [16.5, -2, 1.1], [7, 15.5, 0.9], [3.5, -15, 1.4], [-3.5, 16.2, 0.8]].forEach(([x, z, r]) => { K.S(r, dkr, x, 0.55 + r * 0.3, z, true).scale.y = 0.6; });
    [[10, -12, 2.2], [-9, 10, 1.6]].forEach(([x, z, r]) => K.Cb(r, r, 0.06, dkr, x, 0.55, z, 16));
    K.Cb(9.5, 9.5, 8, white, 0, 0.55, -3, 28); K.Cb(9.56, 9.56, 0.9, org, 0, 6.2, -3, 28); K.Cb(9.8, 9.8, 0.35, grey, 0, 8.55, -3, 28);   /* the habitat: its flat roof carries the boards */
    for (let k = -3; k <= 3; k++) { if (!k) continue; const a = k * 0.32; out(k % 2 ? K.G(1.6, 0.3, 0, port, Math.sin(a) * 9.5, 4, -3 + Math.cos(a) * 9.5, "cyl") : K.Cy(0.8, 0.8, 0.3, navy, Math.sin(a) * 9.5, 4, -3 + Math.cos(a) * 9.5, 12), a); }
    K.Bb(3.4, 4.2, 1.6, grey, 0, 0.55, 6.9); K.Bb(2.2, 3.2, 0.2, navy, 0, 0.55, 7.75); for (let k = 0; k < 4; k++) K.B(0.85, 0.5, 0.2, k % 2 ? 0x15161A : 0xF0B429, -1.275 + k * 0.85, 4.5, 7.72); K.G(0.5, 0, 0, 0xFF5A2A, 0, 5.3, 7.3, "dot");
    K.D(4.6, glassc, -14, 0.55, 6.5); K.To(4.62, 0.13, white, -14, 0.55, 6.5); K.To(4.62, 0.13, white, -14, 0.55, 6.5).rotation.y = Math.PI / 2; K.To(4.62, 0.18, grey, -14, 0.6, 6.5).rotation.x = Math.PI / 2;   /* greenhouse dome */
    K.D(3.8, white, 14.5, 0.55, -8); K.Cb(0.08, 0.08, 3, grey, 14.5, 4.3, -8, 6); K.G(0.4, 0, 0, 0xFF5A2A, 14.5, 7.4, -8, "dot");
    out(K.Cy(1, 1, 7, grey, -10.5, 1.8, 2.2, 10), -0.63); out(K.Cy(1, 1, 5, grey, 10.6, 1.8, -6.1, 10), 2.13);   /* tubes between them */
    K.Cb(3.6, 3.9, 0.5, 0x6B6F76, 14, 0.55, 7.5, 20); K.Cb(0.9, 1.3, 1.6, grey, 14, 1.05, 7.5, 12); K.Cb(1.5, 1.5, 10, white, 14, 2.6, 7.5, 16); K.Cb(1.53, 1.53, 0.8, org, 14, 9.5, 7.5, 16); K.Cob(1.5, 3.4, org, 14, 12.6, 7.5, 16);   /* the rocket */
    K.G(1, 0.3, 0, port, 14, 8, 9, "cyl").rotation.x = Math.PI / 2; for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; K.B(0.2, 3.2, 2, org, 14 + Math.sin(a) * 2.2, 2.9, 7.5 + Math.cos(a) * 2.2).rotation.y = a; }
    K.Bb(0.8, 13, 0.8, grey, 17.2, 0.55, 6); [6, 10.5].forEach((y) => K.B(2.4, 0.3, 0.3, grey, 16.2, y, 6.6));
    K.at(-1.5, 0.55, 12.2, 0.4); [-1.3, 0, 1.3].forEach((a) => [-1.15, 1.15].forEach((b) => { K.Cy(0.55, 0.55, 0.45, blk, a, 0.55, b, 10).rotation.x = Math.PI / 2; }));   /* the rover */
    K.Bb(3.4, 0.8, 1.9, white, 0, 0.8, 0); K.B(3.6, 0.1, 2.5, navy, -0.2, 2, 0).rotation.z = 0.12; K.Cb(0.1, 0.1, 1.8, grey, 1.2, 1.6, 0, 6); K.Bb(0.8, 0.45, 0.5, white, 1.2, 3.4, 0); K.G(0.3, 0, 0, port, 1.65, 3.62, 0, "dot"); K.at();
    [-3, -6.6, -10.2].forEach((z) => { K.Cb(0.12, 0.12, 1.9, grey, -15, 0.55, z, 6); K.B(4.2, 0.14, 2.6, navy, -15, 2.5, z).rotation.x = -0.5; });   /* solar panels */
    K.Cb(0.15, 0.15, 2.4, grey, 3, 8.9, -9, 6); K.Co(2, 0.9, white, 3, 11.8, -9, 16).rotation.x = -2.2;
    return { top: 8.9, hx: 10, hz: 7.7, solids: [[15, 7, 3.6, 2.8, 17], [-14, 6.5, 4.6, 4.6, 5.2], [14.5, -8, 3.8, 3.8, 7.6], [-1.5, 12.2, 2.2, 1.6, 4.2]] };
  },
  /* You Will Die: a boarded-up safehouse in a zombie outbreak. A giant zombie hand bursts from the ground, with graves, toxic barrels and zombies that shamble about */
  "you-will-die"(K, X) {
    const wallc = 0x5E6259, dk = 0x3A3D38, wood = 0x7A5A3A, blk = 0x15161A, zom = 0x7FA06A, tox = 0x7CFF4D, stone = 0x8A8F96, yel = 0xF0B429, earth = 0x4A3A2A, bark = 0x3A2E26;
    K.Bb(20, 10, 11, wallc, 0, 0.3, -3.5); K.Bb(20.6, 0.5, 11.6, dk, 0, 10.3, -3.5);
    [[-7.2, 7.4], [-3, 7.4], [3, 7.4], [7.2, 7.4], [-6.5, 3], [6.5, 3]].forEach(([x, y], k) => { if (k % 3 === 1) K.G(2.6, 2.2, 0.1, tox, x, y, 2.06); else K.B(2.8, 2.4, 0.2, blk, x, y, 2.05);
      K.B(3.6, 0.5, 0.16, wood, x, y + 0.3, 2.2).rotation.z = 0.28; K.B(3.6, 0.5, 0.16, wood, x, y - 0.3, 2.22).rotation.z = -0.22; });   /* boarded windows */
    K.Bb(3.2, 5.2, 0.3, 0x2B2F2A, 0, 0.3, 2.1); [1.6, 3.2, 4.6].forEach((y, k) => { K.B(4.4, 0.55, 0.18, wood, 0, y, 2.32).rotation.z = (k - 1) * 0.12; }); X.sign("KEEP OUT", 3, 0.8, 0, 6.05, 2.3, "#F0B429", "#15161A");
    [[-9, 2.4], [5, 1.6], [9.4, 3]].forEach(([x, L]) => K.G(0.3, L, 0.12, tox, x, 10.3 - L / 2, 2.08));
    [-9.5, 9.5].forEach((x) => K.Bb(0.2, 1.8, 0.2, dk, x, 0.3, 7)); for (let k = 0; k < 12; k++) K.B(1.6, 0.35, 0.08, k % 2 ? blk : yel, -8.8 + k * 1.6, 1.8, 7);   /* warning tape */
    [[-5.5, 5], [-4, 5.7]].forEach(([x, z]) => { K.Cb(0.8, 0.8, 1.9, 0x3E6B3A, x, 0.3, z, 12); K.Cb(0.83, 0.83, 0.4, yel, x, 1.1, z, 12); }); K.Cy(0.8, 0.8, 1.9, 0x3E6B3A, 5.5, 1.1, 5, 12).rotation.z = Math.PI / 2; K.G(3.4, 0.06, 0, tox, 7.2, 0.36, 5.4, "cyl");
    K.S(3.3, earth, 14.2, 0.5, 8.5).scale.y = 0.4; K.S(0.9, 0x5A4A3A, 16.4, 0.7, 10.2, true); K.S(0.7, 0x5A4A3A, 12, 0.6, 10.5, true);
    K.at(14.2, 0.6, 8.5, -0.35, 1, 0, 0.1);   /* the hand */
    K.Cb(2.1, 2.3, 1.1, 0x4A3B55, 0, 0, 0, 12); K.Cb(1.45, 1.9, 5.6, zom, 0, 0.6, 0, 12); K.Bb(3.6, 3, 1.3, zom, 0, 6, 0);
    [[-1.35, -0.3], [-0.45, -0.1], [0.45, 0.1], [1.35, 0.3]].forEach(([x, r], k) => { const L = 2.8 + (k === 1 || k === 2 ? 0.6 : 0); K.Cy(0.4, 0.44, L, zom, x + r * 1.2, 9 + L / 2, 0.25, 8).rotation.set(0.25, 0, -r); K.S(0.42, 0x4F6B3E, x + r * 2.4, 9 + L, 0.6, true); });
    K.Cy(0.45, 0.5, 2.4, zom, -2.5, 7.6, 0.2, 8).rotation.z = 0.9; K.B(1.2, 0.3, 0.1, 0x4F6B3E, 0.3, 3.4, 1.6); K.B(0.9, 0.3, 0.1, 0x4F6B3E, -0.4, 4.6, 1.5);
    K.at();
    [[-15.5, 2.5, 0.1], [-13, 4.5, -0.08], [-16.5, 6.5, 0.06], [-13.8, 8.5, -0.12]].forEach(([x, z, t]) => { K.at(x, 0.3, z, t * 2, 1, 0, t); K.Bb(1.5, 2, 0.4, stone, 0, 0, 0); K.Cy(0.75, 0.75, 0.4, stone, 0, 2, 0, 12).rotation.x = Math.PI / 2; K.Bb(1.4, 0.3, 2.4, earth, 0, 0, 1.5); K.at(); });   /* graves */
    K.Cb(0.45, 0.8, 6.5, bark, -16, 0.3, -6, 8); [[0.9, 4.6, 2.6, -0.9], [-0.9, 5.4, 2.2, 0.8], [0.6, 6.6, 1.8, -0.5], [-0.5, 7.2, 1.5, 0.4]].forEach(([dx, y, L, a]) => { K.Cy(0.12, 0.24, L, bark, -16 + dx, y, -6, 6).rotation.z = a; });   /* a dead tree */
    for (let n = 0; n < (LOWPOWER ? 1 : 2); n++) {
      const z = X.mini((k) => { [-0.35, 0.35].forEach((x) => k.Bb(0.5, 1.5, 0.5, 0x3B4A5A, x, 0, 0)); k.Bb(1.4, 1.6, 0.75, n ? 0x6B4A4A : 0x5B6470, 0, 1.5, 0); k.Bb(0.95, 0.95, 0.95, zom, 0, 3.15, 0); [-0.9, 0.9].forEach((x) => k.B(0.4, 0.4, 1.6, zom, x, 2.75, 0.75)); });
      z.scale.setScalar(1.3);
      X.tick((t) => { const ph = t * 0.35 + n * 2.2; z.position.set(3 + n * 2 + Math.sin(ph) * 6, 0.3 + Math.abs(Math.sin(t * 2.6 + n)) * 0.12, n ? 13.6 : 10.5); z.rotation.y = Math.cos(ph) > 0 ? Math.PI / 2 : -Math.PI / 2; z.rotation.z = Math.sin(t * 2.6 + n) * 0.1; });
    }
    return { top: 10.8, hx: 10.3, hz: 2, solids: [[14.2, 8.5, 3, 2.4, 13.2], [-16, -6, 1.6, 1.6, 8.5]] };
  },
  /* Scifi Sim Escape: a research facility in lockdown. A sealed blast door, hazard stripes, shuttered windows, alarm lights and reactor tanks on the roof */
  "scifi-sim-escape"(K) {
    const panel = 0xDCE1E7, seam = 0x8C939A, gun = 0x4A515C, blk = 0x15161A, yel = 0xF2C14E, alarm = 0xFF2D6F, red = 0xFF3B3B, shut = 0x2B2F36;
    K.Bb(25, 5, 25, gun, 0, 0.3, 0); K.Bb(22, 40, 22, panel, 0, 5.3, 0);
    [12, 16.8, 35.4, 40].forEach((y) => K.B(22.2, 0.3, 22.2, seam, 0, y, 0)); [36.6, 14.6].forEach((y) => K.G(22.3, 0.4, 22.3, alarm, 0, y, 0)); K.G(25.2, 0.3, 25.2, alarm, 0, 5.2, 0);
    for (let k = 0; k < 12; k++) { K.B(2.09, 0.9, 0.2, k % 2 ? blk : yel, -11.5 + k * 2.09, 4.3, 12.56); K.B(0.2, 0.9, 2.09, k % 2 ? blk : yel, 12.56, 4.3, -11.5 + k * 2.09); }   /* hazard stripes round the base */
    K.Bb(8, 3.5, 0.5, shut, 4.5, 0.3, 12.6); [-2.4, 0, 2.4].forEach((x) => { K.B(2, 0.42, 0.12, yel, 3.85 + x, 2, 12.9).rotation.z = 0.7; K.B(2, 0.42, 0.12, yel, 5.15 + x, 2, 12.9).rotation.z = -0.7; });   /* the sealed blast door */
    [0.8, 3.3].forEach((y) => K.B(8.6, 0.45, 0.3, seam, 4.5, y, 12.95)); K.G(1.4, 0.4, 0.2, red, 4.5, 5.6, 11.2);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { K.B(0.2, 1.8, 3.4, shut, 11.06, 19.5 + r * 4, -6 + c * 5); K.G(0.3, 0, 0, red, 11.2, 18.3 + r * 4, -4.6 + c * 5, "dot"); }   /* shuttered windows */
    for (let k = 0; k < 5; k++) K.B(3, 1.6, 0.2, shut, -8 + k * 4, 38.3, 11.06);
    [-7.5, -9.2].forEach((z) => K.Cb(0.55, 0.55, 36, 0x6B7380, 11.7, 5.3, z, 10)); [14, 23, 32].forEach((y) => K.B(0.5, 0.3, 2.8, seam, 11.6, y, -8.35));
    [[-5, -4], [2.5, -5]].forEach(([x, z]) => { K.Cb(3, 3, 5.5, seam, x, 45.3, z, 16); K.Cb(3.05, 3.05, 0.7, yel, x, 47.4, z, 16); K.D(3, seam, x, 50.8, z); });   /* reactor tanks */
    K.Bb(4, 2, 3, gun, 6, 45.3, 5); K.Cb(0.12, 0.25, 9, gun, -7, 45.3, 6, 6); K.G(0.7, 0, 0, red, -7, 54.6, 6, "dot");
    [-11.8, 11.8].forEach((x) => { K.Bb(1.2, 1, 1.2, gun, x, 5.3, 11.8); K.Bb(0.9, 0.7, 1.5, shut, x, 6.3, 11.9); K.G(0.3, 0, 0, red, x, 6.7, 12.7, "dot"); });   /* sentry guns */
    return { top: 45.3, hx: 11, hz: 11, crown: 56, keepProp: true, solids: [[-1, -2, 9.2, 6.8, 55, 45]] };
  },
  /* Space Fighter: a launch tower. A ringed planet and a starfighter on the roof, a hangar at its foot, and a second fighter that circles the tower */
  "space-fighter"(K, X) {
    const hull = 0x39445A, dark = 0x232A3A, org = 0xFF8A2A, white = 0xE8ECF2, redc = 0xD9432F, planet = 0xE0763A, eng = 0x55CCFF, iron = 0x4B5563;
    const fighter = (k) => {   /* built with its nose toward +z */
      k.Cy(0.55, 1.05, 7, white, 0, 0, 0, 12).rotation.x = Math.PI / 2; k.Co(0.55, 2.4, white, 0, 0, 4.7, 12).rotation.x = Math.PI / 2; k.S(0.75, 0x1F2F45, 0, 0.55, 1.4, true).scale.set(0.8, 0.7, 1.9);
      [-1, 1].forEach((sd) => { k.B(4.6, 0.22, 3, redc, sd * 2.9, -0.1, -1.6).rotation.y = sd * 0.35; k.B(0.3, 0.3, 3.6, white, sd * 5, -0.1, -2.3); k.B(0.2, 2, 1.8, redc, sd * 0.9, 1.1, -3).rotation.z = sd * -0.35;
        k.Cy(0.6, 0.7, 1.6, iron, sd * 0.8, 0, -3.9, 10).rotation.x = Math.PI / 2; k.G(1, 0.3, 0, eng, sd * 0.8, 0, -4.75, "cyl").rotation.x = Math.PI / 2; });
    };
    K.Bb(25, 5, 25, dark, 0, 0.3, 0); K.Bb(22, 34, 22, hull, 0, 5.3, 0); K.Bb(22.6, 0.6, 22.6, dark, 0, 39.3, 0);
    [8.2, 12.4, 33.6, 37.2].forEach((y) => K.G(22.3, 0.3, 22.3, org, 0, y, 0)); K.G(25.2, 0.3, 25.2, org, 0, 5.2, 0);
    [[18, -7], [21, 2], [24, -3], [27, 6], [29, -8], [22, 7.5], [31, 0], [16, 4], [26, -6], [19, -1]].forEach(([y, z]) => K.G(0.1, 0.4, 0.4, white, 11.06, y, z));   /* stars on the side wall */
    K.Bb(9, 3.4, 0.5, 0x8C939A, 5, 0.3, 12.6); [1.2, 2.1, 3].forEach((y) => K.B(9, 0.12, 0.56, 0x5F666E, 5, y, 12.62)); for (let k = 0; k < 8; k++) K.B(1.1, 0.5, 0.2, k % 2 ? 0x15161A : 0xF2C14E, 1.15 + k * 1.1, 4.3, 12.56);   /* hangar door */
    for (let k = 0; k < 6; k++) K.G(0.45, 0, 0, eng, -11.5 + k * 1.9, 5.5, 12.1, "dot");
    K.Cb(1.3, 1.8, 1.6, dark, -3.5, 39.9, -3.5, 12); K.S(6, planet, -3.5, 47.3, -3.5);   /* the planet and its ring */
    [[-2.2, 0xC55A2A], [1.6, 0xF2A65A], [3.4, 0xC55A2A]].forEach(([dy, c]) => { const r = Math.sqrt(36 - dy * dy) + 0.04; K.Cy(r, r, 0.7, c, -3.5, 47.3 + dy, -3.5, 24); });
    const ring = K.To(9, 0.55, 0xF2D9A0, -3.5, 47.3, -3.5); ring.scale.z = 0.18; ring.rotation.set(1.19, 0.25, 0);
    const rail = K.B(0.7, 0.5, 9, 0x8C939A, 6.3, 43.4, 3.2); rail.rotation.order = "YXZ"; rail.rotation.set(-0.55, 0.5, 0); K.Bb(0.6, 2, 0.6, dark, 5, 39.9, 0.8); K.Bb(0.6, 5.2, 0.6, dark, 7.6, 39.9, 5.6);   /* launch rail */
    K.at(6.6, 45.2, 3.8, 0.5, 1.2, -0.55); fighter(K); K.at();
    const f = X.mini(fighter); f.scale.setScalar(1.15); f.rotation.order = "YXZ";
    X.tick((t) => { const a = t * 0.45; f.position.set(Math.cos(a) * 17, 49 + Math.sin(a * 1.7) * 2.5, Math.sin(a) * 17); f.rotation.set(0, -a, 0.5); });
    return { top: 39.9, hx: 11, hz: 11, crown: 54, keepProp: true, solids: [[0.5, -1, 10.5, 8.5, 54, 40]] };
  },
  /* OrionMeta Platform: a metaverse tower. A glowing grid on dark glass, a portal at the door, floating blocks, and the Orion constellation above the roof */
  orionmeta(K) {
    const navy = 0x1B2340, dark = 0x121829, cy = 0x4DB6FF, vio = 0x8A5CFF, pink = 0xFF5CC8, star = 0xDFF3FF;
    K.Bb(21, 1, 17, dark, 0, 0.3, -4); K.Bb(20, 49, 16, navy, 0, 1.3, -4); K.Bb(20.6, 0.6, 16.6, dark, 0, 50.3, -4);
    [5.5, 10.5, 14.6, 49.2].forEach((y) => K.G(20.3, 0.22, 16.3, cy, 0, y, -4));   /* the grid */
    [-10, -6, -2, 2].forEach((z) => [-1, 1].forEach((sd) => K.G(0.12, 49, 0.28, vio, sd * 10.06, 25.8, z))); [-6, 6].forEach((x) => K.G(0.28, 13.3, 0.12, vio, x, 7.95, 4.06));
    K.Bb(9, 0.5, 2.2, dark, 0, 0.3, 5.6); K.G(9.4, 1.3, 0, vio, 0, 6, 5.2, "torus"); K.Cy(4.1, 4.1, 0.2, 0x2A3F8F, 0, 6, 5, 28).rotation.x = Math.PI / 2;   /* the portal */
    K.G(5.2, 0.5, 0, cy, 0, 6, 5.15, "torus"); K.G(1.4, 0, 0, pink, 0, 6, 5.2, "sphere");
    [[13.5, 16, 9, 1.6, cy], [-13, 14, 2, 1.3, pink], [14, 23, -6, 1.9, vio], [-13.5, 27, -9, 1.5, cy], [12.5, 34, 3, 1.2, pink], [-12.5, 39, 1, 1.7, vio]].forEach(([x, y, z, s, c]) => { K.G(s, s, s, c, x, y, z).rotation.set(0.5, 0.6, 0.2); });   /* floating blocks */
    const Y0 = 54, S = 1.3, P = { bet: [-4.2, 8.2, 1.9, 0xFF8A5C], bel: [3.8, 8.6, 1.5, star], mei: [0, 11, 1.1, star], al: [-1.7, 4.6, 1.3, star], an: [0, 5, 1.3, star], mi: [1.7, 5.4, 1.3, star], sai: [-3.2, 0.9, 1.4, star], rig: [4.4, 0.6, 1.9, star] };
    Object.values(P).forEach(([x, y, d, c]) => K.G(d, 0, 0, c, x * S, Y0 + y * S, -3, "sphere"));   /* Orion: shoulders, head, the belt of three, and the feet */
    [["bet", "bel"], ["bet", "mei"], ["bel", "mei"], ["bet", "al"], ["bel", "mi"], ["al", "an"], ["an", "mi"], ["al", "sai"], ["mi", "rig"]].forEach(([a, b]) => { const [x1, y1] = P[a], [x2, y2] = P[b], dx = (x2 - x1) * S, dy = (y2 - y1) * S;
      K.G(Math.hypot(dx, dy), 0.16, 0.16, cy, (x1 + x2) / 2 * S, Y0 + (y1 + y2) / 2 * S, -3).rotation.z = Math.atan2(dy, dx); });
    [P.sai, P.rig].forEach(([x, y]) => K.Cb(0.1, 0.1, Y0 + y * S - 50.9, dark, x * S, 50.9, -3, 6));
    return { top: 50.9, hx: 10, hz: 4, crown: 69, keepProp: true, box: [0, -4, 10.8, 8.8], solids: [[0, -3, 7.4, 1.4, 69.5, 51.5], [0, 5.6, 5.6, 1.4, 11.6]] };
  },
};
const themeTicks = [];   /* the few themed parts that move (zombies, a bee, a circling fighter): each is called every frame with the time in seconds */
/* a flat sign with a word on it, lit like a shop sign */
function signPlane(holder, text, w, h, x, y, z, bg, fg, ry = 0) {
  const c = document.createElement("canvas"); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w)); const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  let size = c.height * 0.78; g.font = `700 ${size}px Rajdhani, sans-serif`; const tw = g.measureText(text).width;
  if (tw > c.width * 0.88) { size *= c.width * 0.88 / tw; g.font = `700 ${size}px Rajdhani, sans-serif`; }
  g.fillText(text, c.width / 2, c.height * 0.54);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); m.position.set(x, y, z); m.rotation.y = ry; holder.add(m); notBp.push(m); return m;
}
function buildThemed(holder, p, i) {
  const K = shapeKit(), glowMeshes = (group, k) => Object.keys(k.glow).forEach((col) => { const mats = gm(+col); group.add(dual(new THREE.Mesh(bakedGeo(k.glow[col], false), mats.day), mats.day, mats.night)); });
  /* besides shapes, a builder may ask for a sign, for a small part of its own that can move (`mini` returns its group), and to be called every frame (`tick`) */
  const X = { sign: (...a) => signPlane(holder, ...a), tick: (fn) => { fn(0); themeTicks.push(fn); },
    mini: (fn) => { const g = new THREE.Group(), k = shapeKit(); fn(k); if (k.solid.length) { const m = dual(new THREE.Mesh(bakedGeo(k.solid, true), propMat.day), propMat.day, propMat.night); m.castShadow = true; g.add(m); } glowMeshes(g, k); holder.add(g); notBp.push(g); return g; } };
  const dim = THEME_BUILD[p.id](K, X);
  const m = part(holder, bakedGeo(K.solid, true), 0, 0, 0, propMat, i); m.receiveShadow = true; glowMeshes(holder, K);
  return dim;
}

/* ---------- buildings: ready-made models (Kenney City Kit Commercial, CC0) ----------
   KIT holds each model's own size, so a roof height is known before the model has loaded. */
const KIT = { "building-a": [0.88, 1.29, 0.94], "building-b": [0.97, 1.29, 0.94], "building-c": [0.88, 0.89, 1.09], "building-d": [0.84, 1.29, 0.9], "building-e": [1.64, 0.89, 1.01], "building-f": [0.84, 1.69, 1.03], "building-g": [0.97, 1.69, 0.92], "building-h": [0.88, 1.29, 1.01], "building-i": [1.24, 1.68, 1.3], "building-j": [2.08, 1.69, 1.34], "building-k": [2.08, 1.47, 0.94], "building-l": [1.37, 2.27, 1.4], "building-m": [1.24, 3.15, 1.24], "building-n": [2.32, 2.48, 1.82], "building-skyscraper-a": [1.36, 2.88, 1.36], "building-skyscraper-b": [1.36, 4.48, 1.36], "building-skyscraper-c": [1.28, 4.08, 1.39], "building-skyscraper-d": [1.28, 5.47, 1.39], "building-skyscraper-e": [1.29, 4.08, 1.24] };
const KIT_LOW = "ljnikmgfhbade".split(""), KIT_TALL = ["skyscraper-c", "skyscraper-a", "skyscraper-e", "skyscraper-b", "skyscraper-d"];
/* a wall board and a wrapped screen need a flat-sided tower; a pole board needs a low building beside it */
const KIT_WALL = ["skyscraper-c", "skyscraper-e", "skyscraper-b"], KIT_POLE = ["k", "e", "c", "j"];
const KIT_TINTS = [0xF2DCAE, 0xE8A98C, 0xDCE7F3, 0xF4ECD8, 0xCFE6CC, 0xEBCFDD, 0xD9D3F2, 0xF3E3B4];
const kitLoader = new GLTFLoader(), kitCache = {};
const kitModel = (n) => kitCache[n] || (kitCache[n] = new Promise((res, rej) => kitLoader.load("/models/kenney/" + n + ".glb", (m) => res(m.scene), undefined, rej)));
function buildKit(holder, p, i, style) {
  const pick = style === "wrap" ? "skyscraper-a" : style === "wall" ? KIT_WALL[i % KIT_WALL.length] : style === "pole" ? KIT_POLE[i % KIT_POLE.length] : p.height >= 30 ? KIT_TALL[i % KIT_TALL.length] : KIT_LOW[i % KIT_LOW.length];
  const name = "building-" + pick, [sx, sy, sz] = KIT[name];
  const s = 22 / Math.max(sx, sz), cap = style === "pole" ? 13 : style === "wall" ? 58 : style === "wrap" ? 46 : 15 + p.height * 0.6, top = Math.max(sy * s * 0.62, Math.min(sy * s, cap)), tint = new THREE.Color(KIT_TINTS[i % KIT_TINTS.length]);
  kitModel(name).then((src) => {
    const m = src.clone(true), seen = new Map(); m.scale.set(s, top / sy, s); m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()); m.position.set(-c.x, 0.3 - b.min.y, -c.z);
    m.traverse((o) => { if (!o.isMesh) return; let d = seen.get(o.material);
      if (!d) { if (o.material.map) { o.material.map.encoding = THREE.LinearEncoding; o.material.map.needsUpdate = true; }
        const day = o.material.clone(); day.color.multiply(tint); const night = o.material.clone(); night.color.multiply(tint).multiplyScalar(0.4); night.emissiveMap = night.map; night.emissive = new THREE.Color(0xffffff); night.emissiveIntensity = 0.28; seen.set(o.material, d = { day, night }); }
      dual(o, d.day, d.night); o.castShadow = true; o.receiveShadow = true; withEdges(o); o.userData.i = i; pickables.push(o); });
    holder.add(m); if (hooks.onLook) hooks.onLook(look);
  }).catch(() => { part(holder, new THREE.BoxGeometry(22, top, 22), 0, top / 2, 0, facadeMats(i, 0), i); if (hooks.onLook) hooks.onLook(look); });
  return { top, hx: sx * s / 2, hz: sz * s / 2 };
}
/* WAHM: an Arabian fort, hand-built to match the game */
function stoneTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#C2A87C"; x.fillRect(0, 0, 256, 256); let r = 11;
  for (let row = 0; row < 8; row++) for (let k = -1; k < 5; k++) { r = (r * 9301 + 49297) % 233280; x.fillStyle = "hsl(36,38%," + (66 + r / 233280 * 9) + "%)"; x.fillRect(k * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function buildFort(holder, i) {
  const tex = stoneTexture(), stone = { day: new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), night: new THREE.MeshStandardMaterial({ map: tex, color: 0x5d6479, roughness: 1 }) };
  const wood = { day: new THREE.MeshStandardMaterial({ color: 0x5B3A20 }), night: new THREE.MeshStandardMaterial({ color: 0x2c1c10 }) }, teal = { day: new THREE.MeshStandardMaterial({ color: 0x2F8F8A, metalness: 0.3, roughness: 0.35 }), night: new THREE.MeshStandardMaterial({ color: 0x1b4f58 }) };
  const slit = { day: new THREE.MeshStandardMaterial({ color: 0x2A1D12 }), night: new THREE.MeshBasicMaterial({ color: 0xFFB45A }) }, flag = { day: new THREE.MeshStandardMaterial({ color: 0xC9553A, side: THREE.DoubleSide }), night: new THREE.MeshStandardMaterial({ color: 0x6d2f22, side: THREE.DoubleSide }) };
  const W = 26, F = 9, uv = (g, a, b) => { g.attributes.uv.array.forEach((v, k, arr) => { arr[k] = v * (k % 2 ? b : a); }); return g; };
  /* walls, towers and battlements are merged into one mesh, the window slits into another */
  const walls = [bake(uv(new THREE.BoxGeometry(W, 17, 18), 4, 3), 0, 8.5, 0), bake(uv(new THREE.BoxGeometry(12, 8, 9), 2, 1.4), 0, 21, -3)], slits = [], poles = [];
  for (let k = 0; k < 9; k++) walls.push(bake(new THREE.BoxGeometry(1.3, 1.5, 0.9), (k - 4) * 2.5, 17.7, F - 0.4), bake(new THREE.BoxGeometry(1.3, 1.5, 0.9), (k - 4) * 2.5, 17.7, -F + 0.4));
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => { const X = x * W / 2, Z = z * (F - 0.5);
    walls.push(bake(uv(new THREE.CylinderGeometry(2.7, 3.3, 24, 20), 3, 4), X, 12, Z), bake(new THREE.CylinderGeometry(3.2, 2.8, 1.3, 20), X, 24.4, Z));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; walls.push(bake(new THREE.BoxGeometry(0.8, 1.4, 1.1), X + Math.cos(a) * 2.8, 25.7, Z + Math.sin(a) * 2.8, -a)); }
    [8, 15, 20].forEach((y) => slits.push(bake(new THREE.BoxGeometry(0.7, 1.9, 0.3), X, y, Z + z * 3)));
    poles.push(bake(new THREE.CylinderGeometry(0.08, 0.08, 5, 6), X, 28.4, Z)); const fg = new THREE.PlaneGeometry(2.6, 1.4); fg.translate(1.3, 0, 0); fortFlags.push(part(holder, fg, X, 30.1, Z, flag)); });
  part(holder, mergeGeos(walls), 0, 0, 0, stone, i); part(holder, mergeGeos(slits), 0, 0, 0, slit); part(holder, mergeGeos(poles), 0, 0, 0, wood);
  const dome = part(holder, new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0, 25, -3, teal); dome.scale.y = 1.15;
  const arch = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h * 0.55); sh.quadraticCurveTo(-w * 0.47, h * 0.86, 0, h); sh.quadraticCurveTo(w * 0.47, h * 0.86, w / 2, h * 0.55); sh.lineTo(w / 2, 0); return new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); };
  part(holder, arch(5, 5.8), 0, 0.3, F - 0.1, { day: new THREE.MeshStandardMaterial({ color: 0xE6CF9F }), night: new THREE.MeshStandardMaterial({ color: 0x6f6650 }) }); part(holder, arch(4, 5.1), 0, 0.3, F, wood, i);
  return { top: 26, roof: 17, hx: W / 2, hz: F, rx: W / 2 + 4.2 };
}
const fortFlags = [];

/* a film-style poster for a rooftop screen: the game's picture, a status tag, the title, and the engine and role */
const STATUS_TAG = { released: "RELEASED", "in-development": "IN DEVELOPMENT", prototype: "PROTOTYPE" };
function filmPoster(p, img, W = 1024, H = 576, o = {}) {
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  let g = x.createLinearGradient(0, H - 340, 0, H); g.addColorStop(0, "rgba(5,8,14,0)"); g.addColorStop(0.55, "rgba(5,8,14,.62)"); g.addColorStop(1, "rgba(5,8,14,.95)"); x.fillStyle = g; x.fillRect(0, H - 340, W, 340);
  g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, "rgba(5,8,14,.6)"); g.addColorStop(1, "rgba(5,8,14,0)"); x.fillStyle = g; x.fillRect(0, 0, W, 120);
  /* o.center: text centred, for a tall board. o.tx: where the text starts, for a screen that wraps a corner (the text stays on the front face) */
  const col = CSSCOL[p.engine], L = o.tx || 40, X = o.center ? W / 2 : L, max = o.center ? W - 60 : W - L - 40, tag = (p.results ? p.results.split(", ")[0] : STATUS_TAG[p.status] || "").toUpperCase();
  const fit = (t, size, fam, lim) => { do { x.font = fam.replace("#", size); size -= 2; } while (x.measureText(t).width > lim && size > 14); };
  const pill = (t, at, fill, ink) => { x.font = "700 22px Rajdhani, sans-serif"; const tw = x.measureText(t).width + 34, x0 = at === "right" ? W - 40 - tw : at === "mid" ? (W - tw) / 2 : at; x.fillStyle = fill; x.beginPath(); x.moveTo(x0 + 19, 36); x.arcTo(x0 + tw, 36, x0 + tw, 74, 19); x.arcTo(x0 + tw, 74, x0, 74, 19); x.arcTo(x0, 74, x0, 36, 19); x.arcTo(x0, 36, x0 + tw, 36, 19); x.closePath(); x.fill(); x.fillStyle = ink; x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(t, x0 + 17, 56); };
  if (tag) pill(tag, o.center ? "mid" : L, col, "#0B0F17");
  if (p.media.video && !o.center) pill("▶  CLICK TO WATCH", "right", "rgba(11,15,23,.78)", "#FFFFFF");
  x.textAlign = o.center ? "center" : "left"; x.textBaseline = "alphabetic"; x.shadowColor = "rgba(0,0,0,.65)"; x.shadowBlur = 18; x.fillStyle = "#FFFFFF";
  fit(p.name.toUpperCase(), 118, "#px 'Russo One', Rajdhani, sans-serif", max); x.fillText(p.name.toUpperCase(), X, H - 130); x.shadowBlur = 0;
  x.fillStyle = col; x.fillRect(o.center ? W / 2 - 45 : L + 2, H - 112, 90, 6);
  const meta = [p.engineLabel, p.platform].filter(Boolean).join("  ·  "); x.fillStyle = "#FFFFFF"; fit(meta, 34, "700 #px Rajdhani, sans-serif", max); x.fillText(meta, X, H - 66);
  if (p.role) { const role = ("My role: " + p.role).toUpperCase(); x.fillStyle = "rgba(255,255,255,.75)"; fit(role, 22, "700 #px Rajdhani, sans-serif", max); x.fillText(role, X, H - 28); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function loadPoster(p, done, W, H, o) { const img = new Image(); img.onload = () => fontsReady.then(() => done(filmPoster(p, img, W, H, o))); img.src = p.media.poster; }

/* ---------- demo-video banners ---------- */
/* Banners carry the content; buildings are scenery. Each screen is as wide as the block allows (neighbours sit 58 apart),
   raised on pylons so the ship, traffic and the character pass underneath, and double-sided so it reads from both streets. */
const BW = 36, BH = 20.25, BY = 9, BZ = HALF + 3.5;
const PLATE_H = 3.8, BANNER_TOP = BY + BH + 0.4 + PLATE_H, LEG_X = BW * 0.36;
const BANNER_MID = (BY - 0.4 + BANNER_TOP) / 2, BANNER_HALF_H = (BANNER_TOP - BY + 0.4) / 2 + 0.6;
/* some banners face straight down the street, some turn a little left or right (lot indices, so neighbours differ) */
const bannerYaw = (li, lj) => [0, 10, -10, 16, -16][(li * 2 + lj * 3) % 5] * Math.PI / 180;
function bannerTexture(p) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 576; const x = c.getContext("2d");
  x.fillStyle = "#0B0F17"; x.fillRect(0, 0, 1024, 576);
  x.strokeStyle = "rgba(255,255,255,.08)"; x.lineWidth = 2;
  for (let k = 0; k < 1024; k += 64) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 576); x.stroke(); }
  x.fillStyle = "rgba(255,255,255,.12)"; x.beginPath(); x.arc(512, 250, 96, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#FFFFFF"; x.beginPath(); x.moveTo(482, 196); x.lineTo(482, 304); x.lineTo(574, 250); x.closePath(); x.fill();
  x.textAlign = "center"; x.fillStyle = "#EEF2F8"; x.font = "700 46px Rajdhani, sans-serif";
  x.fillText(p.visibility === "pending" ? "Footage after studio approval" : "Demo video coming soon", 512, 420);
  x.fillStyle = "#A7B2C3"; x.font = "600 32px Rajdhani, sans-serif"; x.fillText(p.role || p.engineLabel || "", 512, 470);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function nameplateTexture(p, col) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 112; const x = c.getContext("2d");
  x.fillStyle = col; x.fillRect(0, 0, 1024, 112);
  x.fillStyle = "#0B0F17"; x.font = "700 56px Rajdhani, sans-serif"; x.textBaseline = "middle";
  let n = p.name; while (x.measureText(n).width > 760 && n.length > 4) n = n.slice(0, -2); if (n !== p.name) n = n.trim() + "…";
  x.fillText(n, 32, 60);
  x.textAlign = "right"; x.font = "700 40px Rajdhani, sans-serif"; x.fillText(p.media && p.media.video ? "▶  CLICK TO WATCH" : (p.engineLabel || ""), 992, 60);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const frameMats = { day: new THREE.MeshStandardMaterial({ color: 0x2B3038, metalness: 0.4, roughness: 0.5 }), night: new THREE.MeshStandardMaterial({ color: 0x1A1F2A, metalness: 0.4, roughness: 0.5 }) };
const legGeo = new THREE.BoxGeometry(1.1, BY, 1.1);
/* frame + pylons; every banner part is clickable and opens the video player */
const bannerPicks = new Set();
function bannerFrame(g, i) {
  bannerPicks.add(part(g, new THREE.BoxGeometry(BW + 0.8, BH + 0.8, 0.6), 0, BY + BH / 2, 0, frameMats, i));
  part(g, legGeo, -LEG_X, BY / 2, 0, frameMats); part(g, legGeo, LEG_X, BY / 2, 0, frameMats);
}
/* the same picture on the front and the back (a plane turned round reads correctly from behind) */
function bannerScreen(g, mat, i) {
  const geo = new THREE.PlaneGeometry(BW, BH), front = new THREE.Mesh(geo, mat), back = new THREE.Mesh(geo, mat);
  front.position.set(0, BY + BH / 2, 0.31); back.position.set(0, BY + BH / 2, -0.31); back.rotation.y = Math.PI;
  [front, back].forEach((m) => { m.userData.i = i; g.add(m); pickables.push(m); bannerPicks.add(m); });
  return front;
}
function bannerPlate(g, mat) {
  const geo = new THREE.PlaneGeometry(BW + 0.8, PLATE_H), front = new THREE.Mesh(geo, mat), back = new THREE.Mesh(geo, mat);
  front.position.set(0, BY + BH + 0.4 + PLATE_H / 2, 0.05); back.position.set(0, BY + BH + 0.4 + PLATE_H / 2, -0.05); back.rotation.y = Math.PI;
  g.add(front); g.add(back); return front;
}
/* solid parts of a banner: the screen only blocks things at its own height, the pylons block at ground level */
function bannerColliders(c, yaw) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), rot = yaw || undefined;   /* pylons turn with the banner around its centre */
  colliders.push({ x: c.x, z: c.z + BZ, rx: BW / 2 + 0.6, rz: 0.9, h: BANNER_TOP, y0: BY - 0.4, rot });
  [-LEG_X, LEG_X].forEach((dx) => colliders.push({ x: c.x + dx * cs, z: c.z + BZ - dx * sn, rx: 0.9, rz: 0.9, h: BY, rot }));
}
/* ---------- game billboards: five ways a real billboard meets its building ----------
   frame: on an open steel frame on the roof.      pole: on one thick column that stands beside the building.
   vee:   two boards in a V on the roof.           wall: a tall board fixed flat to the front wall.
   wrap:  a video screen wrapped round the front corner, above the entrance.
   The billboards are the point of the city, so they are large; each is still visibly held up. A board's steel is one merged mesh.
   Printed boards take the sun by day and glow under their lamps at night; the wrapped screen always glows. */
const BOARD_STYLE = { wahm: "frame", kingdomland: "frame", "fps-commando": "frame", "reader-bee": "frame", "bank-manager": "frame",
  tamr: "pole", "island-of-deceit": "pole", "kick-arena": "pole", "mototraffic-rider": "pole", "sales-bets-game": "pole", "boba-tea": "pole", "mars-simulation": "vee", "you-will-die": "vee", "kungfu-karate": "vee", "virtual-mom": "vee",
  "hack-and-slash-arpg": "wall", orionmeta: "wall", "bank-atm": "wall", "scifi-sim-escape": "wrap", nayzak: "wrap", "space-fighter": "wrap" };
const boardFaces = [], UP = new THREE.Vector3(0, 1, 0);
const lampMats = { day: new THREE.MeshStandardMaterial({ color: 0xE9E9E4 }), night: new THREE.MeshBasicMaterial({ color: 0xFFE9A8 }) };
const bezelMats = { day: new THREE.MeshStandardMaterial({ color: 0x15181D, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }), night: new THREE.MeshStandardMaterial({ color: 0x0C0E12, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }) };
/* collects boxes, columns and beams in the building's own space, then merges them into one steel mesh and one lamp mesh */
/* the two sets of marquee bulbs round every billboard: one set lit, one dim, swapping a few times a second (see stepSky) */
const marqueeMats = [new THREE.MeshBasicMaterial({ color: 0xFFF3B0 }), new THREE.MeshBasicMaterial({ color: 0x8A6A1E })];
const BOARD_GROW = 1.3;   /* how much bigger the billboards are than the size they were first drawn at: they are what the city is for */
function steelKit() {
  const geos = [], lampGeos = [], trimGeos = [], bulbGeos = [[], []], T = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const push = (list, geo, m) => { geo.applyMatrix4(m); geo.applyMatrix4(T); list.push(geo); };
  const K = {
    at(x = 0, y = 0, z = 0, ry = 0) { T.makeRotationY(ry).setPosition(x, y, z); return K; },   /* later parts are placed relative to this point and turn */
    box(w, h, d, x, y, z, list = geos) { push(list, new THREE.BoxGeometry(w, h, d), M.makeTranslation(x, y, z)); return K; },
    cyl(r1, r2, h, x, y, z) { push(geos, new THREE.CylinderGeometry(r1, r2, h, 18), M.makeTranslation(x, y, z)); return K; },
    beam(a, b, t = 0.18) { A.set(a[0], a[1], a[2]); B.set(b[0], b[1], b[2]); D.subVectors(B, A); const len = D.length(); Q.setFromUnitVectors(UP, D.normalize()); push(geos, new THREE.BoxGeometry(t, len, t), M.compose(A.add(B).multiplyScalar(0.5), Q, ONE)); return K; },
    lamps(W, y, z, n) { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * W / n; K.beam([x, y, z], [x, y + 0.6, z + 2.2], 0.12); K.box(1.1, 0.2, 0.55, x, y + 0.6, z + 2.4, lampGeos); } return K; },
    walk(W, y, z) { K.box(W + 0.8, 0.14, 1.5, 0, y, z + 0.8); for (let k = 0; k <= 6; k++) { const x = (k - 3) * (W + 0.6) / 6; K.beam([x, y, z + 1.5], [x, y + 1.1, z + 1.5], 0.09); } return K.beam([-(W + 0.6) / 2, y + 1.1, z + 1.5], [(W + 0.6) / 2, y + 1.1, z + 1.5], 0.09); },
    /* the board's surround, which is what makes it catch the eye: a dark plate behind, a lit strip in the game's colour round the screen,
       a ring of marquee bulbs that blink in turn (two sets, see marqueeMats), and a white line round the outside */
    trim(W, H, x, y, z) { K.box(W + 4.2, H + 4.2, 0.3, x, y, z - 0.3);
      [[W + 1.2, 0.42, 0, H / 2 + 0.4], [W + 1.2, 0.42, 0, -H / 2 - 0.4], [0.42, H + 1.2, W / 2 + 0.4, 0], [0.42, H + 1.2, -W / 2 - 0.4, 0]].forEach(([w, h, dx, dy]) => K.box(w, h, 0.26, x + dx, y + dy, z, trimGeos));
      [[W + 3.9, 0.2, 0, H / 2 + 1.85], [W + 3.9, 0.2, 0, -H / 2 - 1.85], [0.2, H + 3.9, W / 2 + 1.85, 0], [0.2, H + 3.9, -W / 2 - 1.85, 0]].forEach(([w, h, dx, dy]) => K.box(w, h, 0.2, x + dx, y + dy, z, lampGeos));
      const nx = Math.round((W + 2.3) / 1.55), ny = Math.round((H + 2.3) / 1.55); let n = 0;
      const bulb = (bx, by) => push(bulbGeos[n++ % 2], new THREE.OctahedronGeometry(0.34), M.makeTranslation(x + bx, y + by, z + 0.1));
      for (let k = 0; k < nx; k++) bulb(-(W + 2.3) / 2 + (W + 2.3) * k / nx, H / 2 + 1.15); for (let k = 0; k < ny; k++) bulb((W + 2.3) / 2, H / 2 + 1.15 - (H + 2.3) * k / ny);
      for (let k = 0; k < nx; k++) bulb((W + 2.3) / 2 - (W + 2.3) * k / nx, -H / 2 - 1.15); for (let k = 0; k < ny; k++) bulb(-(W + 2.3) / 2, -H / 2 - 1.15 + (H + 2.3) * k / ny);
      return K; },
    done(holder, col) { [[geos, frameMats, true], [lampGeos, lampMats, false], [trimGeos, gm(col), false]].forEach(([list, mats, cast]) => { if (!list.length) return; const m = dual(new THREE.Mesh(mergeGeos(list), mats.day), mats.day, mats.night); m.castShadow = cast; holder.add(m); });
      bulbGeos.forEach((list, k) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeos(list), marqueeMats[k]); holder.add(m); notBp.push(m); }); },
  };
  return K.at();
}
/* a strip that follows a path on the ground plan, for the wrapped screen and its bezels; the picture reads left to right from outside */
function ribbonGeo(pts, y0, y1) {
  const pos = [], uv = [], idx = []; let d = 0, tot = 0; for (let k = 1; k < pts.length; k++) tot += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  pts.forEach((q, k) => { if (k) d += Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]); const u = 1 - d / tot; pos.push(q[0], y0, q[1], q[0], y1, q[1]); uv.push(u, 0, u, 1); if (k) { const n = k * 2; idx.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
/* the picture on a board: a day and a night material that share one texture (the poster, then the video while it plays) */
function boardFace(p, glows, PW, PH, o) {
  const ph = bannerTexture(p), day = glows ? new THREE.MeshBasicMaterial({ map: ph, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: ph, roughness: 0.65, emissiveMap: ph, emissive: 0xFFFFFF, emissiveIntensity: 0.16 });
  const night = glows ? day : new THREE.MeshStandardMaterial({ map: ph, roughness: 0.65, color: 0x3A3F4A, emissiveMap: ph, emissive: 0xFFFFFF, emissiveIntensity: 0.95 });
  const F = { day, night, meshes: [], playing: false, vt: null };
  F.set = (t) => { [day, night].forEach((m) => { m.map = t; if (m.emissiveMap) m.emissiveMap = t; m.needsUpdate = true; }); };
  if (p.media.poster) loadPoster(p, (t) => { if (!F.playing) F.set(t); }, PW, PH, o); else fontsReady.then(() => { if (!F.playing) F.set(bannerTexture(p)); });
  if (p.media.video) {   /* the full video, muted so it may autoplay; only the nearest few boards play at once (updateBanners) */
    F.video = document.createElement("video"); F.video.src = o.crop && p.media.loop ? p.media.loop : (p.media.board || p.media.video);   /* a cropped board plays the plain gameplay loop: the full video has title cards that a crop would cut through */
     F.video.muted = true; F.video.loop = true; F.video.playsInline = true; F.video.crossOrigin = "anonymous"; F.video.preload = "none";
    F.vt = new THREE.VideoTexture(F.video); if (o.crop) { F.vt.repeat.set(o.crop[0], o.crop[1]); F.vt.offset.set((1 - o.crop[0]) / 2, (1 - o.crop[1]) / 2); }   /* a board that is not 16:9 shows the middle of the video */
  }
  boardFaces.push(F); return F;
}
/* Boards stand high, so they are seen from the street and from across the city, and they are raised the way real ones are:
   on taller frames and poles, or higher up the wall. Nothing floats. */
/* builds project i's billboard on its building (dim: the roof height and half sizes) and returns what the video player, the camera and the name label need */
function mountBoard(holder, p, i, c, dim, col) {
  const style = BOARD_STYLE[p.id] || "frame", K = steelKit(), { top, hx, hz } = dim, base = dim.roof || top, big = p.id === "wahm";
  let F, fit, topY;
  const face = (geo, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, F.day); m.position.set(x, y, z); m.rotation.y = ry; m.userData.i = i; holder.add(m); pickables.push(m); bannerPicks.add(m); F.meshes.push(m); };
  const slab = (x, z, rx, rz, y0, h, rot) => colliders.push({ x: c.x + x, z: c.z + z, rx, rz, h, y0, rot: rot || undefined });
  if (style === "frame") {
    const W = (big ? 36 : 30) * BOARD_GROW, H = W * 9 / 16, y0 = big ? 34 : Math.max(top + 9, 27), zb = hz - 2.4, zf = zb - 0.5, zr = zb - 4.4, tp = y0 + H, mid = y0 + H * 0.55, lx = Math.min(big ? 0.25 : 0.3, (hx - 0.8) / W);   /* the legs keep to the roof however wide the board */
    F = boardFace(p, false, 1024, 576, {}); K.box(W + 0.6, H + 0.6, 0.45, 0, y0 + H / 2, zb); face(new THREE.PlaneGeometry(W, H), 0, y0 + H / 2, zb + 0.24);
    [-lx, 0, lx].forEach((f) => { const x = W * f; K.beam([x, base, zf], [x, tp, zf], 0.36).beam([x, base, zr], [x, mid, zr], 0.3).beam([x, mid, zr], [x, tp, zf], 0.22).beam([x, base, zr], [x, y0 + H * 0.22, zf], 0.18).beam([x, y0, zf], [x, y0, zr], 0.18).beam([x, mid, zf], [x, mid, zr], 0.18); });
    [0.14, 0.5, 0.86].forEach((f) => K.beam([-W * 0.48, y0 + H * f, zf], [W * 0.48, y0 + H * f, zf], 0.22));
    [-1, 1].forEach((sd) => K.beam([sd * W * lx, y0 - 1.5, zf], [sd * W * 0.47, y0 + H * 0.14, zf], 0.2).beam([sd * W * lx, base + 0.2, zr], [0, mid, zr], 0.16));   /* knee braces carry the overhanging ends */
    /* the tall legs are tied and cross-braced bay by bay, like a real billboard tower */
    [-lx, 0, lx].forEach((f) => { const x = W * f; for (let y = base + 4.5; y < y0 - 1; y += 4.5) K.beam([x, y, zf], [x, y, zr], 0.16).beam([x, y - 4.5, zf], [x, y, zr], 0.13); });
    [[-lx, 0], [0, lx]].forEach(([f1, f2]) => K.beam([W * f1, base, zf], [W * f2, y0 - 0.6, zf], 0.16).beam([W * f2, base, zf], [W * f1, y0 - 0.6, zf], 0.16).beam([W * f1, base, zr], [W * f2, mid, zr], 0.14).beam([W * f2, base, zr], [W * f1, mid, zr], 0.14));
    K.beam([-W * lx, y0 - 0.6, zf], [W * lx, y0 - 0.6, zf], 0.2).beam([-W * lx, mid, zr], [W * lx, mid, zr], 0.18).walk(W, y0 - 0.55, zb).lamps(W, tp + 0.3, zb, 6).trim(W, H, 0, y0 + H / 2, zb + 0.26);
    fit = { x: 0, y: y0 + H / 2, z: zb, yaw: 0, w: W, h: H }; topY = tp + 2.1; slab(0, zb - 0.4, W / 2 + 2.2, 1.3, y0 - 2.2, tp + 2.2); slab(0, (zf + zr) / 2, W * lx + 0.7, (zf - zr) / 2 + 0.6, base, y0 - 0.6);   /* the board, and the steel tower that carries it */
  } else if (style === "pole") {
    const W = 28 * BOARD_GROW, H = W * 9 / 16, px = -hx - 2.6, pz = hz + 0.6, rise = Math.max(top + 10, 30), yaw = 0.14, cx = px + W * 0.27, cz = pz + 1.3, cy = rise + H / 2;
    F = boardFace(p, false, 1024, 576, {}); K.cyl(1.15, 1.45, rise + H * 0.6, px, (rise + H * 0.6) / 2 + 0.3, pz).cyl(2.3, 2.5, 0.6, px, 0.6, pz).cyl(1.6, 1.6, 0.35, px, rise - 1.2, pz);
    K.at(cx, cy, cz, yaw).box(W + 0.6, H + 0.6, 0.45, 0, 0, 0).beam([-W * 0.47, -H * 0.3, -0.55], [W * 0.47, -H * 0.3, -0.55], 0.4).beam([-W * 0.47, H * 0.3, -0.55], [W * 0.47, H * 0.3, -0.55], 0.4).walk(W, -H / 2 - 0.55, 0).lamps(W, H / 2 + 0.3, 0, 5).trim(W, H, 0, 0, 0.26).at();
    face(new THREE.PlaneGeometry(W, H), cx + Math.sin(yaw) * 0.24, cy, cz + Math.cos(yaw) * 0.24, yaw);
    fit = { x: cx, y: cy, z: cz, yaw, w: W, h: H }; topY = rise + H + 2.1; slab(cx, cz - 0.3, W / 2 + 2.2, 1.3, rise - 2.2, topY, yaw); slab(px, pz, 1.5, 1.5, 0, rise);
  } else if (style === "vee") {
    const W = 20 * BOARD_GROW, H = W * 9 / 16, a = 0.6, y0 = Math.max(top + 8, 26), za = hz - 1, cs = Math.cos(a), sn = Math.sin(a), tp = y0 + H; F = boardFace(p, false, 1024, 576, {});
    [-1, 1].forEach((sd) => { const x = sd * W / 2 * cs, z = za - W / 2 * sn, ex = sd * (0.55 * W * cs - 0.6 * sn), ez = za - 0.55 * W * sn - 0.6 * cs;
      K.at(x, y0 + H / 2, z, sd * a).box(W + 0.6, H + 0.6, 0.45, 0, 0, 0).beam([-W * 0.47, 0, -0.5], [W * 0.47, 0, -0.5], 0.26).walk(W, -H / 2 - 0.55, 0).lamps(W, H / 2 + 0.3, 0, 4).trim(W, H, 0, 0, 0.26).at();
      face(new THREE.PlaneGeometry(W, H), x + sd * sn * 0.24, y0 + H / 2, z + cs * 0.24, sd * a);
      K.beam([ex, top, ez], [ex, tp, ez], 0.32).beam([ex, top, ez - 3.2], [ex, y0 + H * 0.6, ez], 0.2).beam([0, top, za - 0.8], [ex, y0 - 0.6, ez], 0.15).beam([ex, top, ez], [0, y0 - 0.6, za - 0.8], 0.15).beam([0, y0 - 0.6, za - 0.8], [ex, y0 - 0.6, ez], 0.18).beam([0, (top + y0) / 2, za - 0.8], [ex, (top + y0) / 2, ez], 0.14); });
    K.beam([0, top, za - 0.8], [0, tp, za - 0.8], 0.34).beam([-W * cs * 0.9, y0 + H * 0.5, za - W * sn * 0.9 - 0.8], [W * cs * 0.9, y0 + H * 0.5, za - W * sn * 0.9 - 0.8], 0.22);
    fit = { x: 0, y: y0 + H / 2, z: za - W * sn / 2, yaw: 0, w: 2 * W * cs, h: H }; topY = tp + 2.1; [-1, 1].forEach((sd) => slab(sd * W / 2 * cs, za - W / 2 * sn, W / 2 + 2.2, 1.3, y0 - 2.2, tp + 2.2, sd * a));   /* each wing of the V, turned like its board */
    slab(0, za - W * sn * 0.72, 7, 3, y0 - 0.6, tp); slab(0, za - 5.4, 9.4, 5, top, y0 - 0.6);   /* the bracing between the wings, and the steel below */
  } else if (style === "wall") {
    const H = Math.min(top * 0.72, 34 * BOARD_GROW, (hx * 2 - 1) * 16 / 9), W = H * 9 / 16, yc = top - 3 - H / 2, z = hz + 0.4;   /* hung from just under the roof line */ F = boardFace(p, false, 576, 1024, { center: true, crop: [0.316, 1] });
    K.box(W + 0.6, H + 0.6, 0.34, 0, yc, z).box(W + 1.6, 0.24, 1, 0, yc - H / 2 - 0.45, z + 0.2).lamps(W, yc + H / 2 + 0.3, z, 4).trim(W, H, 0, yc, z + 0.2);
    [-1, 1].forEach((sd) => [0.38, 0.13, -0.13, -0.38].forEach((f) => K.beam([sd * (W / 2 + 0.2), yc + H * f, z + 0.1], [sd * (W / 2 + 0.2), yc + H * f, hz - 0.7], 0.24)));   /* brackets into the wall */
    face(new THREE.PlaneGeometry(W, H), 0, yc, z + 0.19); fit = { x: 0, y: yc, z, yaw: 0, w: W, h: H }; topY = top;
  } else {
    const y0 = Math.max(16, top * 0.4), hh = Math.max(9, Math.min(top - y0 - 3, 15 * BOARD_GROW)), rad = 2.8, X0 = -hx - 0.6, Z0 = hz + 0.6, a = hx * 2 + 0.6 - rad, bz = hz * 1.5, pts = [];
    for (let k = 0; k <= 8; k++) pts.push([X0 + rad + a * (1 - k / 8), Z0]);   /* along the front, right to left */
    for (let k = 1; k <= 12; k++) { const t = k / 12 * Math.PI / 2; pts.push([X0 + rad - Math.sin(t) * rad, Z0 - rad + Math.cos(t) * rad]); }   /* round the corner */
    for (let k = 1; k <= 6; k++) pts.push([X0, Z0 - rad - bz * k / 6]);   /* back along the side */
    const tot = a + Math.PI * rad / 2 + bz; F = boardFace(p, true, Math.round(576 * tot / hh), 576, { tx: Math.round(576 * (bz + Math.PI * rad / 2) / hh) + 40, crop: [1, Math.min(1, (16 / 9) / (tot / hh))] });
    face(ribbonGeo(pts, y0, y0 + hh)); const out = pts.map(([x, z]) => [x < X0 + rad ? x - 0.08 : x, z > Z0 - rad ? z + 0.08 : z]), back = pts.map(([x, z]) => [x + 0.35, z - 0.35]);
    holder.add(dual(new THREE.Mesh(mergeGeos([ribbonGeo(out, y0 - 0.5, y0), ribbonGeo(out, y0 + hh, y0 + hh + 0.5), ribbonGeo(back, y0 - 0.5, y0 + hh + 0.5)]), bezelMats.day), bezelMats.day, bezelMats.night));
    fit = { x: X0 + rad + a * 0.36, y: y0 + hh / 2, z: Z0, yaw: -0.42, w: a + 10, h: hh + 4 }; topY = top;   /* seen from the corner, so the side face is in the picture too */
  }
  K.done(holder, col);
  const anchor = new THREE.Object3D(); anchor.position.set(fit.x, fit.y, fit.z); holder.add(anchor);
  return { topY, fit: { x: c.x + fit.x, y: fit.y, z: c.z + fit.z, yaw: fit.yaw, w: fit.w, h: fit.h },
    banner: { group: anchor, video: F.video || null, playing: false, world: new THREE.Vector3(), start: () => { F.playing = true; F.set(F.vt); } } };
}
/* play a banner's video only while the camera is close, and at most the 4 nearest at once, to save battery;
   nothing plays while the theater is open (it covers the city) */
const BANNER_PLAY_R = 110 * PITCH / 46, BANNER_PLAY_MAX = LOWPOWER ? 2 : 4;   /* each playing video is decoded and sent to the graphics chip every frame of it: two is what a phone carries well */
function updateBanners() {
  const off = view === "simple" || document.body.classList.contains("theater"), near = [];
  buildings.forEach((b) => {
    const bn = b.banner; if (!bn || !bn.video) return;
    bn.group.getWorldPosition(bn.world); bn.dist = camera.position.distanceTo(bn.world);
    if (!off && bn.dist < BANNER_PLAY_R) near.push(bn);
  });
  /* sticky: a playing banner keeps playing while it stays among the nearest few, so orbiting does not toggle videos on and off */
  near.sort((a, b) => a.dist - b.dist);
  const play = new Set(near.slice(0, BANNER_PLAY_MAX));
  near.slice(BANNER_PLAY_MAX, BANNER_PLAY_MAX + 2).forEach((bn) => { if (bn.playing && play.size < BANNER_PLAY_MAX + 1) play.add(bn); });
  buildings.forEach((b) => {
    const bn = b.banner; if (!bn || !bn.video) return;
    const close = play.has(bn);
    if (close && !bn.playing) { bn.playing = true; bn.start(); bn.video.play().catch(() => { bn.playing = false; }); }
    else if (!close && bn.playing) { bn.playing = false; bn.video.pause(); }
  });
}

PROJECTS.forEach((p, i) => {
  const [li, lj] = LAYOUT[p.id] || [0, 0]; const c = lotCenter(li, lj); const col = COLORS[p.engine];
  const holder = new THREE.Group(); holder.position.copy(c); scene.add(holder);
  const info = p.id === "wahm" ? buildFort(holder, i) : THEME_BUILD[p.id] ? buildThemed(holder, p, i) : buildKit(holder, p, i, BOARD_STYLE[p.id] || "frame");
  if (!THEME_BUILD[p.id] || info.keepProp) themeProp(holder, p.id, c);   /* a themed building is its own landmark */
  /* the game's billboard: its poster, and its video while the camera is near */
  const yaw = bannerYaw(li, lj), board = mountBoard(holder, p, i, c, info, col), banner = board.banner;
  const label = [p.name, p.engineLabel || "Details coming soon", CSSCOL[p.engine]];
  const tex = { day: labelTexture(...label, "day"), night: labelTexture(...label, "night") };
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.day, transparent: true, depthWrite: false }));
  sprite.scale.set(16, 4, 1); sprite.position.set(c.x, Math.max(board.topY, info.crown || 0) + 5, c.z); sprite.userData = { label, tex }; scene.add(sprite);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: plotTag(i + 1, CSSCOL[p.engine]), transparent: true }));
  tag.rotation.x = -Math.PI / 2; tag.position.set(c.x + 8, 0.38, c.z + 12.2); scene.add(tag); notBp.push(tag);
  const pad = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.4, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(c.x, 0.2, c.z + PAD_Z); scene.add(pad);
  buildings.push({ p, i, holder, sprite, pad, center: c, padPos: pad.position.clone(), h: info.top, banner, yaw, fit: board.fit });
  const box = info.box || [0, 0, info.rx || HALF + 2.2, HALF + 2.2];   /* the main solid box: [x, z, half width, half depth], as tall as `top` */
  colliders.push({ x: c.x + box[0], z: c.z + box[1], rx: box[2], rz: box[3], h: info.top + 1 });
  (info.solids || []).forEach(([x, z, rx, rz, h, y0]) => colliders.push({ x: c.x + x, z: c.z + z, rx, rz, h, y0 }));   /* what stands taller or further out than that box: [x, z, half width, half depth, top, bottom] */
});

const plazaC = lotCenter(PLAZA_LOT[0], PLAZA_LOT[1]);
const plaza = new THREE.Group(); plaza.position.copy(plazaC); scene.add(plaza);
const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.35, 8, 48), new THREE.MeshBasicMaterial({ color: 0xFFD24A })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.5; plaza.add(ring);
const holo = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 2.4, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xFFD24A, transparent: true, opacity: 0.18, side: THREE.DoubleSide })); holo.position.y = 4.5; plaza.add(holo); nightOnly.push(holo);
/* welcome billboard at the plaza (replaces the HUD brand panel) */
function welcomeTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
  x.fillStyle = "#14213D"; x.fillRect(0, 0, 1024, 512); x.fillStyle = "#FFD24A"; x.fillRect(0, 0, 1024, 14);
  const W = 910;
  x.fillStyle = "#FFFFFF"; x.font = '400 150px "Russo One", sans-serif'; x.fillText(SHORT.toUpperCase(), 56, 190, W);
  x.fillStyle = "#EEF2F8"; x.font = "700 50px Rajdhani, sans-serif"; x.fillText("Game Developer, Unity and Unreal Engine", 60, 270, W);
  x.fillStyle = "#FFD24A"; x.font = "700 46px Rajdhani, sans-serif"; x.fillText(PROFILE.yearsExperience + "+ years  ·  " + PROJECTS.length + " projects  ·  PC, mobile and web", 60, 345, W);
  x.fillStyle = "#B8C3D6"; x.font = "600 38px Rajdhani, sans-serif"; x.fillText("Every building is one of my games.", 60, 425, W); x.fillText("Drive to a glowing ring, or press Take the tour.", 60, 470, W);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const welcome = new THREE.Group(); welcome.position.set(plazaC.x, 0, plazaC.z - 3); scene.add(welcome);
const welcomeMat = new THREE.MeshBasicMaterial({ map: welcomeTexture() });
part(welcome, new THREE.BoxGeometry(25, 13, 0.6), 0, 12.5, 0, frameMats);
part(welcome, new THREE.BoxGeometry(0.7, 6, 0.7), -8, 3, 0, frameMats); part(welcome, new THREE.BoxGeometry(0.7, 6, 0.7), 8, 3, 0, frameMats);
const welcomeScreen = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), welcomeMat); welcomeScreen.position.set(0, 12.5, 0.31); welcome.add(welcomeScreen);
/* controls painted on the road at the spawn point */
function paintTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 220; const x = c.getContext("2d");
  x.fillStyle = "rgba(20,33,61,.85)"; x.textAlign = "center";
  const thumbs = document.body.classList.contains("touch");   /* a phone has a thumb stick and buttons, not keys */
  x.font = "700 78px Rajdhani, sans-serif"; x.fillText(thumbs ? "PUSH THE STICK TO DRIVE" : "W A S D  TO DRIVE", 512, 92, 980);
  x.font = "700 50px Rajdhani, sans-serif"; x.fillText(thumbs ? "HOLD UP TO FLY  ·  HOLD BOOST TO GO FAST  ·  TAP A BILLBOARD TO WATCH" : "SHIFT BOOST  ·  HOLD F FLY UP  ·  HOLD E FLY DOWN  ·  E OPEN", 512, 178, 980);
  return new THREE.CanvasTexture(c);
}
const paint = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.3), new THREE.MeshBasicMaterial({ map: paintTexture(), transparent: true }));
paint.rotation.x = -Math.PI / 2; paint.position.set(plazaC.x, 0.38, plazaC.z + 8); scene.add(paint); notBp.push(paint);
/* district signs on the main avenue */
function signTexture(t) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 140; const x = c.getContext("2d");
  x.fillStyle = "#1E6B3A"; x.fillRect(0, 0, 640, 140); x.strokeStyle = "#FFFFFF"; x.lineWidth = 6; x.strokeRect(8, 8, 624, 124);
  x.fillStyle = "#FFFFFF"; x.font = "700 62px Rajdhani, sans-serif"; x.textBaseline = "middle"; x.fillText(t, 40, 74, 500);
  x.beginPath(); x.moveTo(560, 44); x.lineTo(600, 70); x.lineTo(560, 96); x.closePath(); x.fill();
  return new THREE.CanvasTexture(c);
}
const signs = [];
DISTRICTS.forEach((d, j) => {
  const c = lotCenter(2, j); const sx = c.x + PITCH / 2 - 6, sz = c.z + PITCH / 2 - 6;
  const pole = dual(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 8), detailMats.day), detailMats.day, detailMats.night); pole.position.set(sx, 4.5, sz); scene.add(pole);
  const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture(d), depthWrite: false })); sg.scale.set(11, 2.4, 1); sg.position.set(sx, 9.5, sz); scene.add(sg); notBp.push(sg); signs.push({ sg, d });
});
/* special buildings: About (studio) and Contact (radio tower) */
const studioMats = { day: new THREE.MeshStandardMaterial({ color: 0xF5F3EE, roughness: 0.6 }), night: new THREE.MeshStandardMaterial({ color: 0x2A3550, emissive: 0x1A2236 }) };
const goldMats = { day: new THREE.MeshStandardMaterial({ color: 0xFFD24A, roughness: 0.5 }), night: new THREE.MeshBasicMaterial({ color: 0xFFD24A }) };
const greenMats = { day: new THREE.MeshStandardMaterial({ color: 0x2FBF63, roughness: 0.5 }), night: new THREE.MeshBasicMaterial({ color: 0x7EE08F }) };
const redLight = new THREE.MeshBasicMaterial({ color: 0xFF3B3B });
function infoTexture(kind) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 576; const x = c.getContext("2d"); const W = 940;
  x.fillStyle = "#0B0F17"; x.fillRect(0, 0, 1024, 576);
  if (kind === "about") {
    const edu = PROFILE.education[0];
    x.fillStyle = "#FFFFFF"; x.font = '400 92px "Russo One", sans-serif'; x.fillText(SHORT.toUpperCase(), 48, 120, W);
    x.fillStyle = "#EEF2F8"; x.font = "700 42px Rajdhani, sans-serif"; x.fillText("Game developer, Unity and Unreal Engine", 50, 180, W);
    x.fillStyle = "#FFD24A"; x.font = "700 40px Rajdhani, sans-serif"; x.fillText(PROFILE.yearsExperience + "+ years  ·  " + PROJECTS.length + " projects  ·  PC, mobile and web", 50, 240, W);
    x.fillStyle = "#B8C3D6"; x.font = "600 34px Rajdhani, sans-serif";
    x.fillText("Unity · Unreal Engine 5 · C# · C++ · Blueprints · WebGL · Multiplayer", 50, 310, W);
    if (edu) x.fillText(edu.degree + ", " + edu.school + ", " + edu.period.split(/\s*[–-]\s*/).pop(), 50, 360, W);
    if (REVIEWS[0]) {
      x.fillStyle = "#FFD24A"; x.font = "700 36px Rajdhani, sans-serif"; x.fillText("★★★★★  " + PROFILE.upworkRating + " Upwork client review", 50, 440, W);
      x.fillStyle = "#EEF2F8"; x.font = "italic 600 32px Rajdhani, sans-serif"; x.fillText("“Excellent work on a complex Zombie AI system for our", 50, 488, W); x.fillText("Unreal Engine multiplayer survival game.”", 50, 528, W);
    }
  } else {
    x.fillStyle = "#FFFFFF"; x.font = '400 70px "Russo One", sans-serif'; x.fillText("Let's build your", 48, 120, W); x.fillText("next game.", 48, 200, W);
    x.fillStyle = "#B8C3D6"; x.font = "600 36px Rajdhani, sans-serif"; x.fillText("Open to freelance projects and full-time roles in Unity or Unreal.", 50, 265, W);
    x.fillStyle = "#7EE08F"; x.font = "700 46px Rajdhani, sans-serif"; x.fillText(EMAIL, 50, 360, W);
    x.fillStyle = "#EEF2F8"; x.font = "700 40px Rajdhani, sans-serif"; x.fillText(GITHUB.replace(/^https?:\/\//, ""), 50, 425, W);
    x.fillStyle = "#B8C3D6"; x.font = "600 32px Rajdhani, sans-serif"; x.fillText(document.body.classList.contains("touch") ? "Park on the ring and tap Open for buttons to email me or start a project." : "Park on the ring and press E for buttons to email me or start a project.", 50, 510, W);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
SPECIALS.forEach((sp, k) => {
  const idx = PROJECTS.length + k, [li, lj] = SPECIAL_LOTS[sp.kind], c = lotCenter(li, lj);
  const holder = new THREE.Group(); holder.position.copy(c); scene.add(holder); let top;
  if (sp.kind === "about") {
    part(holder, new THREE.BoxGeometry(22, 9, 18), 0, 4.5, -2, studioMats, idx);
    part(holder, new THREE.BoxGeometry(14, 6, 10), -2, 12, -4, studioMats, idx);
    part(holder, new THREE.BoxGeometry(18, 5, 0.4), 0, 3.5, 7.2, glassMats);
    part(holder, new THREE.BoxGeometry(22.4, 0.9, 18.4), 0, 9.2, -2, goldMats);
    top = 16;
  } else {
    part(holder, new THREE.BoxGeometry(10, 5, 10), 0, 2.5, 0, studioMats, idx);
    part(holder, new THREE.CylinderGeometry(0.9, 1.6, 44, 8), 0, 22, 0, detailMats, idx);
    [12, 22, 32].forEach((y) => part(holder, new THREE.TorusGeometry(3.2 - y / 20, 0.25, 6, 24), 0, y, 0, greenMats));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), redLight); bulb.position.y = 44.8; holder.add(bulb); nightOnly.push(bulb);
    top = 46;
  }
  const label = [sp.name, sp.sub, sp.color];
  const tex = { day: labelTexture(...label, "day"), night: labelTexture(...label, "night") };
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.day, transparent: true, depthWrite: false }));
  sprite.scale.set(16, 4, 1); sprite.position.set(c.x, Math.max(top, BANNER_TOP) + 5, c.z); sprite.userData = { label, tex }; scene.add(sprite);
  const pad = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.4, 40), new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(c.x, 0.2, c.z + PAD_Z); scene.add(pad);
  /* info banner in front of the special building, same frame as the project banners */
  const yaw = bannerYaw(li, lj), ig = new THREE.Group(); ig.position.set(0, 0, BZ); ig.rotation.y = yaw; holder.add(ig);
  bannerFrame(ig, idx);
  const infoMat = new THREE.MeshBasicMaterial({ map: infoTexture(sp.kind) });
  bannerScreen(ig, infoMat, idx);
  const iplate = bannerPlate(ig, new THREE.MeshBasicMaterial({ map: nameplateTexture({ name: sp.name, engineLabel: sp.sub }, sp.color) }));
  fontsReady.then(() => { infoMat.map = infoTexture(sp.kind); infoMat.needsUpdate = true; iplate.material.map = nameplateTexture({ name: sp.name, engineLabel: sp.sub }, sp.color); iplate.material.needsUpdate = true; });
  buildings.push({ p: null, special: sp.kind, color: sp.color, i: idx, holder, sprite, pad, center: c, padPos: pad.position.clone(), h: top, banner: { video: null }, yaw });
  colliders.push({ x: c.x, z: c.z, rx: HALF + 2.2, rz: HALF + 2.2, h: top + 1 }); bannerColliders(c, yaw);
});
function relabel() {
  const m = look === "day" ? "day" : "night";
  buildings.forEach((b) => { b.sprite.material.map = b.sprite.userData.tex[m]; b.sprite.material.needsUpdate = true; });
}
fontsReady.then(() => {
  buildings.forEach((b) => { const l = b.sprite.userData.label; b.sprite.userData.tex = { day: labelTexture(...l, "day"), night: labelTexture(...l, "night") }; });
  welcomeMat.map = welcomeTexture(); welcomeMat.needsUpdate = true; paint.material.map = paintTexture(); paint.material.needsUpdate = true;
  signs.forEach(({ sg, d }) => { sg.material.map = signTexture(d); sg.material.needsUpdate = true; });
  relabel();
});

/* small modelling helpers */
const SKIN = 0xC99872;
const M = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, extra || {}));
function box(g, w, h, d, c, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === "number" ? M(c) : c); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
function ball(g, r, c, x, y, z, sy) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), typeof c === "number" ? M(c) : c); m.position.set(x, y, z); if (sy) m.scale.y = sy; m.castShadow = true; g.add(m); return m; }
function limb(parent, w, h, c, x, y) { const pv = new THREE.Group(); pv.position.set(x, y, 0); parent.add(pv); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), M(c)); m.position.y = -h / 2; m.castShadow = true; pv.add(m); return pv; }

/* ---------- waterfront: animated sea shader, seawall, beaches, bridges, lighthouse, pier, sailboats ---------- */
/* the shore: the island's edge is no straight line. Sand is heaped all the way round the square of land: wide and rounded at the four
   corners, widest toward the south-west, with capes and bays along it. beachW() is how wide it is, seen from the middle of the island at each
   bearing. The sand leaves the land at its own level, dips to a flat beach and then slopes under the sea. Two small islands lie off the
   north and east shores, each joined to the city by a short bridge */
const SAND_Y = -0.9, SEA_Y = -1.6, RAMP_Y = -2.4;   /* the heights of the flat of the beach, of the sea, and of the foot of the sand's slope */
const SHORE = { base: 18, sw: 14, corner: 16, least: 0.35, waves: [[2, 0.9, 0.3], [3, 0.6, 0.24], [5, 1.3, 0.18], [11, 0.4, 0.1]] };   /* waves: [how many round the island, phase, strength] */
const smooth = (e0, e1, v) => { const q = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return q * q * (3 - 2 * q); };
const beachW = (x, z) => { const t = Math.atan2(z, x); let n = 1; SHORE.waves.forEach(([k, ph, a]) => { n += a * Math.sin(t * k + ph); });
  return (SHORE.base + SHORE.sw * (0.5 + 0.5 * Math.cos(t - 2.356)) + SHORE.corner * (0.5 - 0.5 * Math.cos(4 * t))) * Math.max(SHORE.least, n); };
const sandY = (u) => SAND_Y * smooth(0, 0.22, u) + (RAMP_Y - SAND_Y) * smooth(0.35, 1, u);   /* the height of the sand, `u` of the way from the land to the foot of the slope */
let BEACH_UW = 0.5; for (let k = 0, lo = 0.35, hi = 1; k < 30; k++) { BEACH_UW = (lo + hi) / 2; if (sandY(BEACH_UW) > SEA_Y) lo = BEACH_UW; else hi = BEACH_UW; }   /* how far down the sand the sea reaches */
/* a point on the beach: out from the land's edge at (bx, bz) along (nx, nz), `u` of the way across */
const beachAt = (bx, bz, nx, nz, u) => { let d = u * beachW(bx, bz); for (let k = 0; k < 4; k++) d = u * beachW(bx + nx * d, bz + nz * d); return { x: bx + nx * d, z: bz + nz * d, y: sandY(u), turn: Math.atan2(nx, nz), d }; };
/* the two small islands: where each lies, how big it is, and a phase that shapes its outline. The first has the marina, the second the park */
const ISLES = [{ x: -0.5 * PITCH, z: -LZ - 104, r: 44, ph: 0.7 }, { x: LX + 104, z: 0.5 * PITCH, r: 40, ph: 2.1 }], ISLE_TOP = 0.4;
const isleR = (s, a) => s.r * (1 + 0.14 * Math.sin(a * 3 + s.ph) + 0.09 * Math.sin(a * 5 + s.ph * 2));   /* how far an island reaches at bearing `a` from its middle, to the foot of its slope */
const isleY = (q) => ISLE_TOP + (RAMP_Y - ISLE_TOP) * smooth(0.55, 1, q);   /* its height, `q` of the way out: flat on top, then down under the sea */
let ISLE_QW = 0.8; for (let k = 0, lo = 0.55, hi = 1; k < 30; k++) { ISLE_QW = (lo + hi) / 2; if (isleY(ISLE_QW) > SEA_Y) lo = ISLE_QW; else hi = ISLE_QW; }
const isleAt = (s, a, q) => { const d = isleR(s, a) * q; return { x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, y: isleY(q) }; };
const glsl = (v) => Number.isInteger(v) ? v + ".0" : String(v);   /* a number as the shader wants it written */
const seaUniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
  uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x0B5FA0) }, uShallow: { value: new THREE.Color(0x35D4CB) },
  uSky: { value: new THREE.Color(0xBFE3F5) }, uSun: { value: new THREE.Vector3(0.5, 0.75, 0.4).normalize() }, uGlint: { value: 1.0 }, uFoam: { value: 1.0 },
  uLand: { value: new THREE.Vector2(LX, LZ) }, uWater: { value: BEACH_UW }, uIsle: { value: ISLES.map((i) => new THREE.Vector4(i.x, i.z, i.r, i.ph)) }, uIsleW: { value: ISLE_QW },
}]);
/* shore(): how far a point of the sea is from the nearest waterline, the main island's or one of the small islands'. beachW() and isle()
   are the same shapes as in the script above, written out from the same numbers. The waves calm toward the waterline, the colour lightens
   and the foam gathers there */
const SEA_COMMON = `
    uniform float uTime, uWater, uIsleW; uniform vec2 uLand; uniform vec4 uIsle[2];
    float sdBox(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
    float beachW(vec2 p){
      float t = atan(p.y, p.x), n = 1.0` + SHORE.waves.map(([k, ph, a]) => ` + ${glsl(a)} * sin(t * ${glsl(k)} + ${glsl(ph)})`).join("") + `;
      return (${glsl(SHORE.base)} + ${glsl(SHORE.sw)} * (0.5 + 0.5 * cos(t - 2.356)) + ${glsl(SHORE.corner)} * (0.5 - 0.5 * cos(4.0 * t))) * max(${glsl(SHORE.least)}, n);
    }
    float isle(vec2 p, vec4 s){ vec2 d = p - s.xy; float a = atan(d.y, d.x); return length(d) - s.z * uIsleW * (1.0 + 0.14 * sin(a * 3.0 + s.w) + 0.09 * sin(a * 5.0 + s.w * 2.0)); }
    float shore(vec2 p){ return min(sdBox(p, vec2(0.0), uLand) - beachW(p) * uWater, min(isle(p, uIsle[0]), isle(p, uIsle[1]))); }`;
/* LITE (phones): out at sea the distance to the shore comes from the mesh's corners and is not worked out again for every pixel, and
   the three finest ripples are left out. Near the shore, where the foam needs it exact, it is worked out per pixel as on a computer */
const seaMat = new THREE.ShaderMaterial({
  uniforms: seaUniforms, fog: true, defines: LOWPOWER ? { LITE: 1 } : {},
  vertexShader: SEA_COMMON + `
    varying vec3 vW; varying float vCalm, vSd;
    #include <fog_pars_vertex>
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vSd = shore(wp.xz);
      vCalm = mix(0.1, 1.0, smoothstep(2.0, 70.0, vSd));   /* the swell dies away toward the shore */
      wp.y += (sin(wp.x*0.045+uTime*0.8)*0.45 + sin(wp.z*0.06+uTime*1.05)*0.35 + sin((wp.x+wp.z)*0.12+uTime*1.6)*0.18) * vCalm; vW = wp.xyz;
      vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  /* the surface is shaded per pixel from the slope of a field of ripples, so the mesh's own cells never show */
  fragmentShader: SEA_COMMON + `
    uniform float uGlint, uFoam; uniform vec3 uDeep, uShallow, uSky, uSun; varying vec3 vW; varying float vCalm, vSd;
    #include <common>
    #include <fog_pars_fragment>
    vec2 ripple(vec2 p, vec2 k, float w, float a){ return k * a * cos(dot(p, k) + uTime * w); }
    void main(){
      vec2 p = vW.xz;
      #ifdef LITE
      float sd = vSd; if (sd < 60.0) sd = shore(p);
      #else
      float sd = shore(p);
      #endif
      vec2 g = ripple(p, vec2(0.045, 0.0), 0.8, 0.45) + ripple(p, vec2(0.0, 0.06), 1.05, 0.35) + ripple(p, vec2(0.12, 0.12), 1.6, 0.18);
      vec2 q = p + 5.0 * vec2(sin(p.y * 0.071 + uTime * 0.2), sin(p.x * 0.063 - uTime * 0.17));   /* the small ripples are bent out of line, so their glints do not fall in rows */
      g = g * vCalm + ripple(q, vec2(0.62, 0.31), 2.1, 0.11) + ripple(q, vec2(-0.27, 0.78), -1.7, 0.09);
      #ifndef LITE
      g += ripple(q, vec2(1.25, -0.85), 2.9, 0.035) + ripple(q, vec2(0.9, 1.6), -2.4, 0.022) + ripple(q, vec2(-0.71, -0.43), 1.3, 0.05);
      #endif
      vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - vW);
      float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      /* pale over the sand at the water's edge, turquoise in the shallows, deep blue far out */
      vec3 col = mix(uShallow, mix(uShallow, uDeep, 0.6), smoothstep(4.0, 34.0, sd));
      col = mix(col, uDeep, smoothstep(26.0, 130.0, sd));
      col = mix(mix(uShallow, vec3(1.0), 0.42), col, smoothstep(0.0, 11.0, sd));
      col = mix(col, uSky, clamp(fres * 0.6, 0.0, 0.7));
      vec3 hv = normalize(uSun + v); float spec = pow(max(dot(n, hv), 0.0), 220.0);
      col += vec3(1.0, 0.96, 0.85) * spec * 1.6 * uGlint;
      /* foam: a broken edge where the water meets the shore, a line that washes in and out, and rollers that travel in from the open sea */
      float tear = sin(p.x*0.21 + uTime*0.7) * sin(p.y*0.17 - uTime*0.5);
      float edge = 1.0 - smoothstep(0.0, 1.5 + 0.9 * tear, sd);
      float wash = 1.0 - smoothstep(0.0, 0.75, abs(sd - (2.6 + 1.9 * sin(uTime*0.9 + (p.x + p.y)*0.05))));
      float roll = pow(max(sin(sd*0.55 + uTime*1.1 + tear*1.2), 0.0), 14.0) * (1.0 - smoothstep(6.0, 36.0, sd)) * smoothstep(0.5, 3.0, sd) * smoothstep(-0.25, 0.45, tear + 0.3);
      col = mix(col, vec3(0.97, 0.99, 1.0), clamp(edge + wash * 0.8 + roll * 0.75, 0.0, 1.0) * 0.9 * uFoam);
      gl_FragColor = vec4(col, 1.0);
      #include <fog_fragment>
    }`,
});
const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, LOWPOWER ? 96 : 160, LOWPOWER ? 96 : 160), seaMat);
sea.rotation.x = -Math.PI / 2; sea.position.y = SEA_Y; scene.add(sea); notBp.push(sea);
function seaLook(mode) {
  const day = mode === "day";
  seaUniforms.uDeep.value.set(day ? 0x0B5FA0 : 0x061325); seaUniforms.uShallow.value.set(day ? 0x35D4CB : 0x0F3B4A);
  seaUniforms.uSky.value.set(day ? 0xBFE3F5 : 0x16233D); seaUniforms.uGlint.value = day ? 1.0 : 0.55; seaUniforms.uFoam.value = day ? 1.0 : 0.45;
}
/* the sand: columns run out from the land's edge all the way round, along each side and in a fan round each corner; rows run across from
   the land to the foot of the slope. It starts at the land's own height and colour, so no edge shows; dry with low dunes on the flat of the
   beach, damp where the waves reach, wet below. The two islands are made the same way, ring by ring from the middle, with grass on top */
{ const mats = { day: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, map: sandTex }), night: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x16234B, roughness: 1, side: THREE.DoubleSide, map: sandTex }) };
  const dry = new THREE.Color(0xE2BE88), damp = new THREE.Color(0xC4A873), wet = new THREE.Color(0x977F58), grass = new THREE.Color(0x86C96C), c = new THREE.Color();
  /* a sheet of ground from a grid of points [x, y, z, colour], `R` to a column */
  const sheet = (pts, R) => { const pos = [], col = [], uv = [], idx = []; pts.forEach(([x, y, z, k]) => { pos.push(x, y, z); col.push(k.r, k.g, k.b); uv.push(x / 22, z / 22); });
    for (let j = 0; j < pts.length / R - 1; j++) for (let k = 0; k < R - 1; k++) { const a = j * R + k, b = a + R; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = dual(new THREE.Mesh(g, mats.day), mats.day, mats.night); m.receiveShadow = true; scene.add(m); notBp.push(m); };
  const US = [0, 0.07, 0.14, 0.22, 0.3, 0.4, 0.5, 0.58, BEACH_UW, 0.76, 0.88, 1].sort((a, b) => a - b), cols = [], pts = [];
  const fan = (cx, cz, a0) => { for (let k = 1; k < 18; k++) { const a = a0 + k / 18 * Math.PI / 2; cols.push([cx, cz, Math.cos(a), Math.sin(a)]); } };
  for (let x = LX; x >= -LX; x -= 4) cols.push([x, LZ, 0, 1]); fan(-LX, LZ, Math.PI / 2);
  for (let z = LZ; z >= -LZ; z -= 4) cols.push([-LX, z, -1, 0]); fan(-LX, -LZ, Math.PI);
  for (let x = -LX; x <= LX; x += 4) cols.push([x, -LZ, 0, -1]); fan(LX, -LZ, Math.PI * 1.5);
  for (let z = -LZ; z <= LZ; z += 4) cols.push([LX, z, 1, 0]); fan(LX, LZ, 0);
  cols.push(cols[0]);
  cols.forEach(([bx, bz, nx, nz]) => US.forEach((u) => { const q = beachAt(bx, bz, nx, nz, u);
    pts.push([q.x, q.y + 0.13 * Math.sin(q.x * 0.23 + 0.7) * Math.sin(q.z * 0.19 + 1.9) * smooth(0.05, 0.2, u) * (1 - smooth(0.3, 0.5, u)), q.z, c.copy(dry).lerp(damp, smooth(0.46, 0.6, u)).lerp(wet, smooth(0.58, 0.72, u)).clone()]); }));
  sheet(pts, US.length);
  const QS = [0, 0.25, 0.45, 0.55, 0.63, 0.71, ISLE_QW, 0.9, 1].sort((a, b) => a - b);
  ISLES.forEach((s) => { const ip = []; for (let j = 0; j <= 48; j++) QS.forEach((q) => { const p = isleAt(s, j / 48 * Math.PI * 2, q);
      ip.push([p.x, p.y, p.z, c.copy(grass).lerp(dry, smooth(0.42, 0.6, q)).lerp(damp, smooth(0.66, 0.78, q)).lerp(wet, smooth(0.76, 0.9, q)).clone()]); });
    sheet(ip, QS.length); }); }
/* lighthouse out on the south-west cape, with a sweeping beam at night */
const lh = new THREE.Group(); { const cape = beachAt(-LX, LZ, -Math.SQRT1_2, Math.SQRT1_2, 0.5); lh.position.set(cape.x, 0, cape.z); } scene.add(lh); notBp.push(lh);
{ const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 3.2, 20), M(0xB9B2A2)); base.position.y = -1.5; base.receiveShadow = true; lh.add(base); }   /* a stone foot, now that it stands on the beach */
for (let k = 0; k < 6; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - k * 0.18, 2.8 - k * 0.18, 4, 16), M(k % 2 ? 0xD94141 : 0xFFFFFF)); seg.position.y = 2 + k * 4; seg.castShadow = true; lh.add(seg); }
const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 12), new THREE.MeshBasicMaterial({ color: 0xFFF2B0 })); lamp.position.y = 25.3; lh.add(lamp);
const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.4, 12), M(0x26282E)); cap.position.y = 27.8; lh.add(cap);
const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 80, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xFFF2B0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
beam.rotation.z = Math.PI / 2; beam.position.set(40, 0, 0); const beamPivot = new THREE.Group(); beamPivot.position.y = 25.3; beamPivot.add(beam); lh.add(beamPivot); nightOnly.push(beamPivot);
/* wooden pier on the south beach */
const pierMat = M(0x9C7653);
const pier = new THREE.Group(); pier.position.set(0.5 * PITCH, -0.4, LZ + 20); scene.add(pier); notBp.push(pier);
const pd = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 70), pierMat); pd.position.z = 35; pd.castShadow = true; pier.add(pd);
for (let k = 0; k < 70; k += 10) [-2.6, 2.6].forEach((o) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 8), pierMat); post.position.set(o, -2.2, k + 2); pier.add(post); });
/* sailboats */
const boats = [];
function makeSailboat(color) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.9, 1.4, 4, 1), M(0xFFFFFF)); hull.scale.set(1, 1, 3.4); hull.rotation.y = Math.PI / 4; hull.position.y = -0.9; g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.2, 7), M(0xC89B6D)); deck.position.y = -0.2; g.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 11, 6), M(0xEEEEEE)); mast.position.set(0, 5.3, 0.5); g.add(mast);
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(0, 10); shape.lineTo(4.6, 0.6); shape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 })); sail.rotation.y = Math.PI / 2; sail.position.set(0, 0.3, 0.6); g.add(sail);
  const jib = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide })); jib.scale.set(0.7, 0.75, 1); jib.rotation.y = -Math.PI / 2; jib.position.set(0, 0.3, 0.4); g.add(jib);
  scene.add(g); notBp.push(g); return g;
}
/* the boats sail round the island on a rounded rectangle, `rx` by `rz` from its middle: far enough out to clear the shore, the sand's slope
   under the water, the end of the pier and the two small islands. (An oval cut across the island's corners, and so across the sand.) */
[[0xFF5A5F, 0, 0.018], [0x4DB6FF, 1, -0.013], [0xFFD24A, 2, 0.011], [0x7EE08F, 3, -0.009]].forEach(([c, k, sp]) => boats.push({ g: makeSailboat(c), rx: LX + 178 + k * 26, rz: LZ + 178 + k * 26, sp, a: k * 1.6 }));
/* where boat `b` is after sailing `s` along its course: four straight sides joined by quarter circles */
function boatAt(b, s) {
  const R = 150, hx = b.rx - R, hz = b.rz - R, q = Math.PI * R / 2, P = 4 * (hx + hz + q); s = ((s % P) + P) % P;
  const legs = [[hz * 2, (u) => [b.rx, -hz + u]], [q, (u) => [hx + R * Math.cos(u / R), hz + R * Math.sin(u / R)]], [hx * 2, (u) => [hx - u, b.rz]], [q, (u) => [-hx - R * Math.sin(u / R), hz + R * Math.cos(u / R)]],
    [hz * 2, (u) => [-b.rx, hz - u]], [q, (u) => [-hx - R * Math.cos(u / R), -hz - R * Math.sin(u / R)]], [hx * 2, (u) => [-hx + u, -b.rz]], [q, (u) => [hx + R * Math.sin(u / R), -hz - R * Math.cos(u / R)]]];
  for (const [len, at] of legs) { if (s <= len) return at(s); s -= len; }
  return [b.rx, -hz];
}
function stepWater(dt) {
  seaUniforms.uTime.value += dt * (reduceMotion ? 0.3 : 1);
  seaUniforms.uSun.value.copy(sun.position).normalize();
  beamPivot.rotation.y += dt * 0.6;
  boats.forEach((b) => { b.a += b.sp * dt * (reduceMotion ? 0.5 : 1);
    const [bx, bz] = boatAt(b, b.a * 230), [nx, nz] = boatAt(b, b.a * 230 + (b.sp < 0 ? -2 : 2));   /* 230: about the old oval's radius, so the boats keep their speed */
    b.g.position.set(bx, Math.sin(t * 1.2 + b.a * 3) * 0.25, bz);
    b.g.rotation.y = Math.atan2(nx - bx, nz - bz);
    b.g.rotation.z = Math.sin(t * 0.9 + b.a * 2) * 0.06; });
}

/* ---------- game characters: one hero per building, with its own props and idle ---------- */
/* Placeholders built from primitives. In the real site each project supplies media.character (GLB with Idle/Wave clips). */
const CHARACTERS = {
  "kingdomland": { type: "thobe", label: "KingdomLand citizen", hi: "Welcome to KingdomLand!" },
  "nayzak": { type: "hooded", label: "NAYZAK", hi: "NAYZAK is coming soon." },
  "wahm": { type: "mystery", label: "WAHM", hi: "WAHM: character coming soon" },
  "kick-arena": { type: "mystery", label: "Kick Arena", hi: "Kick Arena: character coming soon" },
  "tamr": { type: "mystery", label: "Tamr", hi: "Tamr: character coming soon" },
  "mars-simulation": { type: "astronaut", label: "Mars explorer", hi: "Ready for the Mars mission?" },
  "orionmeta": { type: "avatar", label: "OrionMeta avatar", hi: "Join me in the metaverse!" },
  "kungfu-karate": { type: "fighter", label: "Karate fighter", hi: "Hi-yah! Fight me in KungFu Karate!" },
  "mototraffic-rider": { type: "rider", label: "Moto rider", hi: "Let’s race through traffic!" },
  "fps-commando": { type: "soldier", label: "Commando", hi: "Mission briefing inside, soldier." },
  "boba-tea": { type: "shopkeeper", label: "Boba shop owner", hi: "One boba tea coming up!" },
  "reader-bee": { type: "bee", label: "Reader Bee", hi: "Buzz! Let’s read together!" },
  "bank-manager": { type: "banker", label: "Bank manager", hi: "Welcome to the bank!" },
  "bank-atm": { type: "teller", label: "ATM helper", hi: "Insert card to learn banking!" },
  "virtual-mom": { type: "parent", label: "Virtual Mom", hi: "Busy day at home today!" },
  /* the six projects added after the prototype, in the same style */
  "you-will-die": { type: "zombie", label: "Zombie", hi: "Braaains… You Will Die!" },
  "sales-bets-game": { type: "banker", label: "The dealmaker", hi: "Place your bets. The city is open!" },
  "hack-and-slash-arpg": { type: "swordsman", label: "Serath", hi: "Blades ready. Face the boss!" },
  "space-fighter": { type: "marine", label: "Space marine", hi: "Gear up, pilot!" },
  "scifi-sim-escape": { type: "robot", label: "Enforcer", hi: "Intruder detected. Can you escape?" },
  "island-of-deceit": { type: "pirate", label: "Pirate", hi: "Arr! Can ye spot the traitor?" },
};
function makeHero(type, accent) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const H = { g, body, type, armR: null, armL: null, legs: null, x: {} };
  if (type === "bee") {
    const bee = new THREE.Group(); body.add(bee); H.x.bee = bee;
    ball(bee, 1.1, 0xFFC93C, 0, 0, 0, 1.0).scale.set(1, 1, 1.35);
    [-0.35, 0.35].forEach((z) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 24), M(0x1C1C1C)); r.position.z = z; bee.add(r); });
    ball(bee, 0.65, 0xFFC93C, 0, 0.35, 1.45);
    ball(bee, 0.12, 0x111111, -0.25, 0.5, 2.02); ball(bee, 0.12, 0x111111, 0.25, 0.5, 2.02);
    [-1, 1].forEach((sd) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), M(0x111111)); a.position.set(sd * 0.25, 1.15, 1.6); a.rotation.z = sd * 0.4; bee.add(a); ball(bee, 0.1, 0x111111, sd * 0.45, 1.55, 1.6); });
    H.x.wings = [-1, 1].map((sd) => { const w = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), new THREE.MeshStandardMaterial({ color: 0xE8F6FF, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); w.position.set(sd * 0.9, 1.0, -0.2); w.rotation.set(-Math.PI / 2, 0, 0); bee.add(w); return w; });
    const book = new THREE.Group(); book.position.set(0, -0.6, 1.6); bee.add(book);
    [-1, 1].forEach((sd) => { const pg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 1.1), M(0xFFFFFF)); pg.position.x = sd * 0.46; pg.rotation.z = sd * 0.2; book.add(pg); });
    return H;
  }
  if (type === "mystery") {
    const sil = new THREE.Group(); body.add(sil);
    const mat = new THREE.MeshStandardMaterial({ color: accent, transparent: true, opacity: 0.35, emissive: accent, emissiveIntensity: 0.4 });
    const tor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 0.55), mat); tor.position.y = 1.75; sil.add(tor);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), mat); hd.position.y = 2.62; sil.add(hd);
    [-0.22, 0.22].forEach((x) => { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.36), mat); lg.position.set(x, 0.6, 0); sil.add(lg); });
    const qc = document.createElement("canvas"); qc.width = 128; qc.height = 128; const qx = qc.getContext("2d"); qx.fillStyle = "#FFFFFF"; qx.font = "700 110px Rajdhani, sans-serif"; qx.textAlign = "center"; qx.fillText("?", 64, 104);
    const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(qc), transparent: true })); q.scale.set(1.6, 1.6, 1); q.position.y = 3.8; body.add(q); H.x.q = q;
    return H;
  }
  const pal = { shirt: accent, pants: 0x2B3242, skin: SKIN };
  const set = (o) => Object.assign(pal, o);
  const PALS = { fighter: { shirt: 0xF4F4F2, pants: 0xF4F4F2 }, soldier: { shirt: 0x4E5D3A, pants: 0x3E4A2E }, rider: { shirt: 0x1C1F26, pants: 0x2A2F3A },
    astronaut: { shirt: 0xF2F2F0, pants: 0xF2F2F0 }, shopkeeper: { shirt: 0xF5B7C8, pants: 0x3A3A48 }, banker: { shirt: 0x1F2D4A, pants: 0x1F2D4A },
    teller: { shirt: 0x6A7484, pants: 0x3A4150 }, thobe: { shirt: 0xFAFAF7, pants: 0xFAFAF7 }, hooded: { shirt: 0x1E2129, pants: 0x1E2129 },
    avatar: { shirt: 0x4DB6FF, pants: 0x2A6FB0 }, parent: { shirt: 0xE57AA6, pants: 0xE57AA6 },
    zombie: { shirt: 0x5C4B3C, pants: 0x3A3A4A, skin: 0x8FB36B }, tanker: { shirt: 0x6B705C, pants: 0x3F4238 }, swordsman: { shirt: 0x6A4C93, pants: 0x2B2D42 },
    marine: { shirt: 0x3D5A80, pants: 0x293241, skin: 0x6C8FB5 }, robot: { shirt: 0x5C6670, pants: 0x3D444B, skin: 0x9AA3AD }, pirate: { shirt: 0xF1E3C6, pants: 0x2B2D42 } };
  if (PALS[type]) set(PALS[type]);
  if (type === "thobe" || type === "hooded" || type === "parent") {
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.62, type === "parent" ? 1.05 : 0.82, 2.2, 14), M(pal.shirt)); robe.position.y = 1.1; robe.castShadow = true; body.add(robe);
  } else if (type !== "rider") {
    H.legs = [limb(body, 0.36, 1.15, pal.pants, -0.22, 1.15), limb(body, 0.36, 1.15, pal.pants, 0.22, 1.15)];
  }
  box(body, 1.0, 1.1, 0.55, pal.shirt, 0, 1.75, 0);
  const head = ball(body, 0.38, pal.skin, 0, 2.62, 0); H.x.head = head;
  H.armL = limb(body, 0.28, 1.0, pal.shirt, -0.66, 2.22); H.armR = limb(body, 0.28, 1.0, pal.shirt, 0.66, 2.22);
  if (type === "fighter") {
    box(body, 1.04, 0.16, 0.6, 0x111111, 0, 1.25, 0); box(body, 0.82, 0.14, 0.82, 0xD94141, 0, 2.8, 0);
    const tail = box(body, 0.1, 0.5, 0.08, 0xD94141, 0.1, 2.6, -0.42); tail.rotation.x = 0.4;
    H.armL.rotation.x = -1.3; H.armR.rotation.x = -1.0; H.armL.rotation.z = 0.25; H.armR.rotation.z = -0.25;
  }
  if (type === "soldier") {
    ball(body, 0.46, 0x3E4A2E, 0, 2.76, 0, 0.72); box(body, 1.08, 0.9, 0.7, 0x2F3A24, 0, 1.8, -0.05); box(body, 0.8, 1.0, 0.4, 0x2F3A24, 0, 1.9, -0.55);
    const rifle = new THREE.Group(); rifle.position.set(0.35, 1.95, 0.55); body.add(rifle); H.x.rifle = rifle;
    box(rifle, 0.2, 0.26, 2.0, 0x1C1C1C, 0, 0, 0.2); box(rifle, 0.14, 0.4, 0.2, 0x1C1C1C, 0, -0.3, -0.2); box(rifle, 0.08, 0.08, 0.8, 0x111111, 0, 0.05, 1.5);
    H.armR.rotation.x = -1.35; H.armL.rotation.x = -1.35; H.armL.rotation.z = 0.55;
  }
  if (type === "rider") {
    const bike = new THREE.Group(); body.add(bike); H.x.bike = bike;
    const wheelGeo = new THREE.TorusGeometry(0.62, 0.2, 10, 24);
    [-1.25, 1.25].forEach((z) => { const w = new THREE.Mesh(wheelGeo, M(0x111214)); w.rotation.y = Math.PI / 2; w.position.set(0, 0.62, z); bike.add(w); });
    box(bike, 0.5, 0.55, 1.9, 0xD94141, 0, 1.15, 0); box(bike, 0.55, 0.3, 0.9, 0x1C1C1C, 0, 1.48, -0.35); box(bike, 1.1, 0.1, 0.1, 0x888888, 0, 1.75, 0.95);
    body.position.y = 0; H.x.head.material = M(0xD94141, { metalness: 0.3, roughness: 0.3 }); H.x.head.scale.setScalar(1.25); box(body, 0.62, 0.22, 0.1, 0x1D2633, 0, 2.66, 0.44);
    [-0.22, 0.22].forEach((x) => { const lg = limb(body, 0.36, 1.05, pal.pants, x, 1.35); lg.rotation.x = -1.1; });
    body.children.forEach((c) => { if (c !== bike) c.position.y += 0.2; });
    H.armL.rotation.x = -1.2; H.armR.rotation.x = -1.2; H.armL.rotation.z = 0.15; H.armR.rotation.z = -0.15;
  }
  if (type === "astronaut") {
    head.material = M(0xF2F2F0); head.scale.setScalar(1.4);
    const v = ball(body, 0.36, M(0xC8941E, { metalness: 0.8, roughness: 0.15 }), 0, 2.64, 0.26, 0.9); v.scale.z = 0.55;
    box(body, 0.85, 1.1, 0.5, 0xDADAD6, 0, 1.85, -0.52);
    const flag = new THREE.Group(); flag.position.set(-1.2, 0, 0.2); body.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 6), M(0xDDDDDD)); pole.position.y = 2.1; flag.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0, 8, 1), new THREE.MeshStandardMaterial({ color: 0xFF8A3D, side: THREE.DoubleSide })); cloth.position.set(0.8, 3.65, 0); flag.add(cloth); H.x.cloth = cloth;
    H.armL.rotation.z = 0.5; H.armL.rotation.x = -0.4;
  }
  if (type === "shopkeeper") {
    box(body, 0.84, 1.25, 0.05, 0xFFFFFF, 0, 1.55, 0.3);
    const cart = new THREE.Group(); cart.position.set(1.6, 0, 0.9); body.add(cart);
    box(cart, 2.0, 1.3, 1.0, 0xFFF4E6, 0, 0.9, 0); box(cart, 2.3, 0.12, 1.3, 0xFF8FB1, 0, 2.9, 0);
    [-0.9, 0.9].forEach((x) => box(cart, 0.08, 1.5, 0.08, 0xCCCCCC, x, 2.15, 0.5));
    [-0.5, 0, 0.5].forEach((x, k) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.45, 10), M([0xC08A5B, 0xF5B7C8, 0x8FD3A8][k])); c.position.set(x, 1.8, 0.2); cart.add(c); });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.55, 12), M(0xB98557)); cup.position.set(0, -1.05, 0.2); H.armR.add(cup);
  }
  if (type === "banker" || type === "teller") {
    box(body, 0.16, 0.7, 0.05, 0xD94141, 0, 1.85, 0.3); box(body, 0.5, 0.12, 0.05, 0xFFFFFF, 0, 2.25, 0.3);
    if (type === "banker") { box(H.armL, 0.85, 0.65, 0.22, 0x5A3A22, 0, -1.15, 0); ball(body, 0.42, 0x222222, 0, 2.95, 0, 0.35); }
    else {
      const atm = new THREE.Group(); atm.position.set(1.7, 0, 0.2); body.add(atm);
      box(atm, 1.4, 2.6, 0.9, 0x2B3A55, 0, 1.3, 0); box(atm, 1.0, 0.7, 0.05, new THREE.MeshBasicMaterial({ color: 0x6FE3FF }), 0, 1.9, 0.46); box(atm, 0.6, 0.08, 0.05, 0x111111, 0, 1.25, 0.46);
      box(H.armR, 0.5, 0.05, 0.32, 0x2F6FD6, 0, -1.0, 0.2);
    }
  }
  if (type === "parent") {
    ball(body, 0.44, 0x3A2A22, 0, 2.72, -0.1);
    const kid = makeHero("generic", 0x4DB6FF); kid.g.scale.setScalar(0.55); kid.g.position.set(1.2, 0, 0.2); body.add(kid.g); H.x.kid = kid;
  }
  if (type === "thobe") {
    ball(body, 0.45, 0xFFFFFF, 0, 2.73, -0.02, 0.8);
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.64, 1.05, 14, 1, true), M(0xC8343A, { side: THREE.DoubleSide })); sh.position.set(0, 2.45, -0.08); body.add(sh);
    box(body, 0.9, 0.1, 0.9, 0x111111, 0, 3.0, 0);
    const sign = new THREE.Group(); sign.position.set(-1.4, 0, 0.3); body.add(sign);
    box(sign, 0.12, 3.0, 0.12, 0x8A6A4A, 0, 1.5, 0); box(sign, 1.8, 1.0, 0.1, 0x2FBF63, 0, 2.9, 0);
    H.x.sign = sign;
  }
  if (type === "hooded") {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.15, 14), M(0x1E2129)); hood.position.set(0, 2.88, -0.05); body.add(hood);
    head.material = M(0x0B0C10);
    H.x.eyes = [-0.13, 0.13].map((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6FE3FF })); e.position.set(x, 2.66, 0.34); body.add(e); return e; });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: 0xFF8A3D })); orb.position.set(0.9, 2.2, 0.6); body.add(orb); H.x.orb = orb;
  }
  if (type === "avatar") {
    body.traverse((o) => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x1E6FB0); o.material.emissiveIntensity = 0.7; o.material.transparent = true; o.material.opacity = 0.85; } });
    H.x.halos = [0.7, 1.0].map((r, k) => { const h = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: k ? 0x9FE3FF : 0xFFD24A })); h.position.y = k ? 1.2 : 3.3; h.rotation.x = Math.PI / 2; body.add(h); return h; });
  }
  if (type === "zombie") {
    box(body, 1.04, 0.5, 0.6, 0x3A3026, 0, 1.45, 0.02);
    H.armL.rotation.x = -1.45; H.armR.rotation.x = -1.35; H.x.head.position.x = 0.08;
  }
  if (type === "tanker") {
    box(body, 0.84, 0.18, 0.84, 0x3F4238, 0, 2.9, 0); box(body, 0.6, 0.12, 0.1, 0x1C1C1C, 0, 2.7, 0.38);
    const tank = new THREE.Group(); tank.position.set(2.1, 0, 0.3); body.add(tank); H.x.tank = tank;
    box(tank, 1.8, 0.7, 2.6, 0x5B8C5A, 0, 0.5, 0); box(tank, 2.0, 0.4, 2.8, 0x2B2D30, 0, 0.2, 0);
    const turret = new THREE.Group(); turret.position.y = 1.1; tank.add(turret); H.x.turret = turret;
    box(turret, 1.1, 0.5, 1.1, 0x4A7449, 0, 0, 0); box(turret, 0.18, 0.18, 1.6, 0x333333, 0, 0, 1.1);
  }
  if (type === "swordsman") {
    box(body, 1.1, 0.14, 0.62, 0x2B2D42, 0, 1.3, 0);
    const sword = box(H.armR, 0.1, 0.1, 1.8, M(0xE0E6ED, { metalness: 0.8, roughness: 0.2 }), 0, -1.0, 0.8);
    box(H.armL, 0.9, 1.0, 0.1, 0x8A6A4A, 0, -0.8, 0.25); H.x.sword = sword;
    H.armL.rotation.x = -0.6;
  }
  if (type === "marine") {
    ball(body, 0.46, 0x3D5A80, 0, 2.72, 0, 0.95); box(body, 0.6, 0.18, 0.1, new THREE.MeshBasicMaterial({ color: 0x6FE3FF }), 0, 2.72, 0.42);
    box(body, 1.12, 0.6, 0.66, 0x293241, 0, 2.05, 0);
    const gun = new THREE.Group(); gun.position.set(0.35, 1.95, 0.55); body.add(gun);
    box(gun, 0.24, 0.3, 1.5, 0x1C1C1C, 0, 0, 0.1); box(gun, 0.1, 0.1, 0.5, 0x6FE3FF, 0, 0.05, 0.95);
    H.armR.rotation.x = -1.35; H.armL.rotation.x = -1.35; H.armL.rotation.z = 0.55;
  }
  if (type === "robot") {
    H.x.head.material = M(0x9AA3AD, { metalness: 0.6, roughness: 0.3 });
    box(body, 0.6, 0.1, 0.05, new THREE.MeshBasicMaterial({ color: 0xFF3B3B }), 0, 2.66, 0.38);
    box(body, 0.06, 0.6, 0.06, 0x5C6670, 0, 3.25, 0); ball(body, 0.1, 0xFF3B3B, 0, 3.6, 0);
    box(body, 1.2, 0.3, 0.7, 0x3D444B, 0, 2.35, 0);
  }
  if (type === "pirate") {
    box(body, 0.84, 0.16, 0.84, 0xD94141, 0, 2.86, 0); box(body, 0.16, 0.12, 0.05, 0x111111, 0.13, 2.68, 0.36);
    box(body, 1.04, 0.14, 0.6, 0x5A3A22, 0, 1.3, 0);
    box(H.armR, 0.08, 0.08, 1.4, M(0xCFD6DD, { metalness: 0.8, roughness: 0.2 }), 0, -1.0, 0.6);
  }
  return H;
}
function charLabel(text, sub, color) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 150; const x = c.getContext("2d");
  x.fillStyle = "rgba(255,255,255,.96)"; x.strokeStyle = color; x.lineWidth = 7;
  const r = 30; x.beginPath(); x.moveTo(r, 4); x.arcTo(636, 4, 636, 146, r); x.arcTo(636, 146, 4, 146, r); x.arcTo(4, 146, 4, 4, r); x.arcTo(4, 4, 636, 4, r); x.closePath(); x.fill(); x.stroke();
  x.textAlign = "center"; x.fillStyle = "#14213D"; x.font = "700 54px Rajdhani, sans-serif"; x.fillText(text, 320, 68, 590);
  x.fillStyle = color; x.font = "700 36px Rajdhani, sans-serif"; x.fillText(sub, 320, 118, 590);
  return new THREE.CanvasTexture(c);
}
/* speech bubble: wraps to up to three lines */
function bubbleTex(text) {
  const c = document.createElement("canvas"); c.width = 720; c.height = 230; const x = c.getContext("2d");
  x.font = "700 40px Rajdhani, sans-serif";
  const lines = []; let cur = "";
  text.split(/\s+/).forEach((w) => { const t = cur ? cur + " " + w : w; if (x.measureText(t).width > 650 && cur) { lines.push(cur); cur = w; } else cur = t; });
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].replace(/\s*\S*$/, "") + "…"; }
  const bh = 34 + lines.length * 46, B = bh + 6;
  x.fillStyle = "#FFFFFF"; x.strokeStyle = "#14213D"; x.lineWidth = 6;
  x.beginPath(); x.moveTo(40, 6); x.arcTo(714, 6, 714, B, 34); x.arcTo(714, B, 6, B, 34); x.lineTo(150, B); x.lineTo(110, B + 36); x.lineTo(110, B); x.arcTo(6, B, 6, 6, 34); x.arcTo(6, 6, 714, 6, 34); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = "#14213D"; x.font = "700 40px Rajdhani, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((l, k) => x.fillText(l, 360, 6 + 17 + 23 + k * 46, 660));
  const tex = new THREE.CanvasTexture(c); tex.offset.y = 0; return tex;
}
/* what each character says while you are parked: its greeting, then the project's talk lines (or its summary) */
function talkLines(p, hi) {
  const more = p.talk.length ? p.talk : (p.summary.match(/[^.!?]+[.!?]+/g) || []).map((x) => x.trim()).slice(0, 2);
  return [hi, ...more];
}
/* real 3D characters: a project's media.character GLB replaces the placeholder figure; clips named Idle / Wave are used when present */
const gltf = new GLTFLoader();
function loadCharacter(f, url) {
  gltf.load(url, (res) => {
    const model = res.scene;
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box3 = new THREE.Box3().setFromObject(model), size = box3.getSize(new THREE.Vector3());
    const k = 3.2 / Math.max(size.y, 0.001);   /* about the placeholder's height; the stage scales it 2x */
    model.scale.setScalar(k); model.position.set(-(box3.min.x + size.x / 2) * k, -box3.min.y * k, -(box3.min.z + size.z / 2) * k);
    f.body.visible = false; f.g.add(model);
    if (res.animations.length) {
      const mixer = new THREE.AnimationMixer(model), find = (re) => res.animations.find((a) => re.test(a.name));
      const idle = mixer.clipAction(find(/idle/i) || res.animations[0]), wave = find(/wave|greet|talk|hello/i);
      idle.play(); f.glb = { mixer, idle, wave: wave ? mixer.clipAction(wave) : null, waving: false };
    } else f.glb = { mixer: null };
  }, undefined, () => console.warn("character model failed to load: " + url));
}
const figures = [];
PROJECTS.forEach((p, i) => {
  const ch = CHARACTERS[p.id] || { type: "mystery", label: p.name, hi: p.name };
  const b = buildings[i], col = COLORS[p.engine], css = CSSCOL[p.engine];
  /* the stage stands in the banner's own frame (8 left of centre, 1.8 in front of the screen), so it stays in front of an angled banner */
  const cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), sx = -8, sz = 1.8;
  const spot = new THREE.Group(); spot.position.set(b.center.x + sx * cs + sz * sn, 0.3, b.center.z + BZ - sx * sn + sz * cs); scene.add(spot); notBp.push(spot);
  /* hero stage: a low disc with a glowing ring in the engine colour, and a light cone at night */
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.5, 28), M(0x1E2533)); stage.position.y = 0.25; stage.receiveShadow = true; spot.add(stage);
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: col })); glowRing.rotation.x = Math.PI / 2; glowRing.position.y = 0.52; spot.add(glowRing);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.6, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); cone.position.y = 7.3; spot.add(cone); nightOnly.push(cone);
  const H = makeHero(ch.type, col); H.g.position.y = 0.5; H.g.scale.setScalar(2.0); H.g.rotation.y = 0.5; spot.add(H.g);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: charLabel(ch.label, p.name, css), depthWrite: false })); tag.scale.set(6.8, 1.6, 1); tag.position.set(0, 7.4, 0); spot.add(tag);
  const bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(ch.hi), depthWrite: false, transparent: true })); bub.scale.set(6.6, 1.55, 1); bub.position.set(0, 8.3, 0); bub.visible = false; spot.add(bub);
  bub.scale.set(6.6, 6.6 * 230 / 720, 1);
  const fig = Object.assign(H, { i, spot, tag, bub, label: ch.label, hi: ch.hi, lines: talkLines(p, ch.hi), talkK: -1, talkT: 0, css, phase: i * 0.9, glb: null });
  figures.push(fig);
  if (p.media.character) loadCharacter(fig, p.media.character);
});
fontsReady.then(() => figures.forEach((f) => {
  f.tag.material.map = charLabel(f.label, PROJECTS[f.i].name, f.css); f.tag.material.needsUpdate = true; f.talkK = -1; }));
/* solid props: the welcome billboard and hero stages */
colliders.push({ x: plazaC.x, z: plazaC.z - 3, rx: 13.5, rz: 1.8, h: 19.5 });
figures.forEach((f) => colliders.push({ x: f.spot.position.x, z: f.spot.position.z, rx: 3, rz: 3, h: 10 }));
/* pedestrians walking the sidewalks */
/* a light pedestrian: body, head and arms baked into one vertex-coloured mesh, plus two legs that swing from the hip */
const tinted = (geo, hex) => { const col = new THREE.Color(hex), n = geo.attributes.position.count, arr = new Float32Array(n * 3); for (let k = 0; k < n; k++) { arr[k * 3] = col.r; arr[k * 3 + 1] = col.g; arr[k * 3 + 2] = col.b; } geo.setAttribute("color", new THREE.BufferAttribute(arr, 3)); return geo; };
const SHIRTS = [0xD94141, 0x2F6FD6, 0x3BAA6B, 0xF0B429, 0x8E5BD9, 0xF4F4F2, 0xE57AA6, 0x26282E], SKINS = [0xE0AC86, 0xC58C62, 0x8D5A3B, 0xF0C4A0], HAIRS = [0x2A1C14, 0x15161A, 0x6B4A2E, 0x3A2C22];
const PANTS = [0x2D3442, 0x5A4B3C, 0x39424F, 0x1F2A44].map((c) => ({ day: new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), night: new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.45), roughness: 0.8 }) }));
const pedLegGeo = new THREE.BoxGeometry(0.27, 1.05, 0.3); pedLegGeo.translate(0, -0.525, 0);
function makePed(k) {
  const g = new THREE.Group(), shirt = SHIRTS[k % SHIRTS.length], skin = SKINS[(k * 3) % SKINS.length], thobe = k % 5 === 3, parts = [];
  const add = (geo, hex, x, y, z) => parts.push(tinted(bake(geo, x, y, z), hex));
  if (thobe) {   /* a long white thobe and a head cloth, for a city set in Riyadh */
    add(new THREE.BoxGeometry(0.7, 1.95, 0.42), 0xF4F2EA, 0, 1.05, 0); add(new THREE.BoxGeometry(0.17, 0.85, 0.19), 0xF4F2EA, -0.43, 1.55, 0); add(new THREE.BoxGeometry(0.17, 0.85, 0.19), 0xF4F2EA, 0.43, 1.55, 0);
    add(new THREE.SphereGeometry(0.24, 14, 10), skin, 0, 2.3, 0); add(new THREE.BoxGeometry(0.58, 0.36, 0.56), k % 2 ? 0xF4F2EA : 0xC9413A, 0, 2.42, -0.06); add(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 12), 0x15161A, 0, 2.6, -0.03);
  } else {
    add(new THREE.BoxGeometry(0.62, 0.95, 0.36), shirt, 0, 1.55, 0); add(new THREE.BoxGeometry(0.16, 0.82, 0.18), shirt, -0.4, 1.58, 0); add(new THREE.BoxGeometry(0.16, 0.82, 0.18), shirt, 0.4, 1.58, 0);
    add(new THREE.SphereGeometry(0.24, 14, 10), skin, 0, 2.3, 0); add(new THREE.SphereGeometry(0.255, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), HAIRS[k % HAIRS.length], 0, 2.34, -0.02);
  }
  const body = dual(new THREE.Mesh(mergeGeos(parts), propMat.day), propMat.day, propMat.night); body.castShadow = true; g.add(body);
  const pants = PANTS[k % PANTS.length], legs = thobe ? null : [-0.16, 0.16].map((x) => { const l = dual(new THREE.Mesh(pedLegGeo, pants.day), pants.day, pants.night); l.position.set(x, 1.07, 0); g.add(l); return l; });
  g.scale.setScalar(0.92 + ((k * 7) % 5) * 0.035); scene.add(g); notBp.push(g);
  return { g, legs };
}
const walkers = [];
(LOWPOWER ? [[0, 3], [1, 3], [2, 3], [3, 3], [0, 4], [1, 1], [2, 0], [3, 0]] : [[0, 3], [1, 3], [2, 3], [3, 3], [0, 4], [1, 4], [1, 2], [3, 2], [1, 1], [2, 0], [3, 0], [0, 1]]).forEach(([li, lj], k) => {
  walkers.push(Object.assign(makePed(k), { c: lotCenter(li, lj), t: k / 8, sp: (k % 2 ? 1 : -1) * (0.014 + (k % 3) * 0.003) }));
});
function rectPos(t, h) { const L = 8 * h, d = (((t % 1) + 1) % 1) * L;
  if (d < 2 * h) return [-h + d, -h, Math.PI / 2]; if (d < 4 * h) return [h, -h + d - 2 * h, 0]; if (d < 6 * h) return [h - (d - 4 * h), h, -Math.PI / 2]; return [-h, h - (d - 6 * h), Math.PI]; }
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function stepPeople(dt, now) {
  const s0 = now / 1000, still = reduceMotion;
  figures.forEach((f) => {
    const s = s0 + f.phase, here = (arrivedIdx === f.i) || (near === f.i);
    /* turn toward the car when it is close, otherwise face the street at an angle */
    const wx = f.spot.position.x, wz = f.spot.position.z, dx = state.x - wx, dz = state.z - wz;
    const close = Math.hypot(dx, dz) < 34 && view === "drive";
    const want = close ? Math.atan2(dx, dz) : 0.5; f.g.rotation.y += angDiff(want, f.g.rotation.y) * Math.min(1, dt * 4);
    f.bub.visible = here && view !== "simple"; f.tag.visible = !f.bub.visible;   /* the bubble takes the name tag's place while talking */
    /* while parked, the character talks through its lines, one every few seconds */
    if (here && (f.talkK < 0 || now - f.talkT > 4500)) {
      f.talkK = f.talkK < 0 ? 0 : (f.talkK + 1) % f.lines.length; f.talkT = now;
      if (f.bub.material.map) f.bub.material.map.dispose();
      f.bub.material.map = bubbleTex(f.lines[f.talkK]); f.bub.material.needsUpdate = true;
    } else if (!here && f.talkK >= 0) f.talkK = -1;
    if (f.glb) {
      if (f.glb.wave && here !== f.glb.waving) { f.glb.waving = here; if (here) { f.glb.wave.reset().fadeIn(0.3).play(); f.glb.idle.fadeOut(0.3); } else { f.glb.idle.reset().fadeIn(0.3).play(); f.glb.wave.fadeOut(0.3); } }
      if (f.glb.mixer) f.glb.mixer.update(dt);
      return;
    }
    if (still) return;
    const T = f.type;
    if (T === "fighter") { const k = (s % 3) / 3; const kick = k > 0.7 ? Math.sin((k - 0.7) / 0.3 * Math.PI) : 0; f.legs[1].rotation.x = -kick * 1.5; f.legs[0].rotation.x = kick * 0.2; f.armR.rotation.x = -1.0 - Math.max(0, Math.sin(s * 5)) * 0.6; f.body.position.y = Math.abs(Math.sin(s * 4)) * 0.08; }
    if (T === "soldier" || T === "marine") { f.body.rotation.y = Math.sin(s * 0.7) * 0.3; f.body.position.y = Math.sin(s * 2) * 0.03; }
    if (T === "rider") { f.body.rotation.z = Math.sin(s * 1.3) * 0.12; f.x.bike.children.forEach((c, k) => { if (k < 2) c.rotation.x += dt * 2; }); }
    if (T === "astronaut") { f.body.position.y = 0.4 + Math.sin(s * 1.2) * 0.35; f.x.cloth.rotation.y = Math.sin(s * 3) * 0.35; }
    if (T === "avatar") { f.body.position.y = 0.6 + Math.sin(s * 2) * 0.25; f.x.halos[0].rotation.z += dt * 1.5; f.x.halos[1].rotation.z -= dt * 2; f.body.rotation.y += dt * 0.4; }
    if (T === "bee") { const a = s * 0.9; f.x.bee.position.set(Math.cos(a) * 1.6, 3.2 + Math.sin(s * 3) * 0.4, Math.sin(a) * 1.6); f.x.bee.rotation.y = -a; f.x.wings.forEach((w, k) => { w.rotation.y = (k ? -1 : 1) * Math.sin(s * 40) * 0.6; }); }
    if (T === "shopkeeper") { f.armR.rotation.x = -0.6 - Math.max(0, Math.sin(s * 1.5)) * 1.6; }
    if (T === "hooded") { f.x.orb.position.set(Math.cos(s * 1.4) * 1.0, 2.2 + Math.sin(s * 2.1) * 0.3, Math.sin(s * 1.4) * 1.0); f.x.orb.rotation.y += dt * 3; f.x.eyes.forEach((e) => { e.visible = Math.sin(s * 7) > -0.92; }); }
    if (T === "mystery") { f.x.q.position.y = 3.8 + Math.sin(s * 2) * 0.3; }
    if (T === "thobe") { f.x.sign.rotation.z = Math.sin(s * 1.1) * 0.06; }
    if (T === "parent") { f.x.kid.g.position.y = Math.abs(Math.sin(s * 3)) * 0.25; }
    if (T === "zombie") { f.body.rotation.z = Math.sin(s * 1.3) * 0.12; f.legs[0].rotation.x = Math.sin(s * 1.3) * 0.3; f.legs[1].rotation.x = -Math.sin(s * 1.3) * 0.3; }
    if (T === "tanker") { f.x.turret.rotation.y = Math.sin(s * 0.6) * 0.8; }
    if (T === "swordsman" || T === "pirate") { f.armR.rotation.x = -0.6 - Math.max(0, Math.sin(s * 2.4)) * 1.4; }
    if (T === "robot") { f.x.head.rotation.y = Math.sin(s * 0.9) * 0.7; f.body.position.y = Math.abs(Math.sin(s * 2)) * 0.05; }
    /* wave at the visitor when they park here */
    if (f.armR && T !== "soldier" && T !== "rider" && T !== "marine" && T !== "zombie") {
      if (here) { f.armR.rotation.x = -0.2; f.armR.rotation.z = -2.5 + Math.sin(s * 9) * 0.35; }
      else if (T !== "fighter" && T !== "shopkeeper") { f.armR.rotation.z += (0 - f.armR.rotation.z) * Math.min(1, dt * 5); }
      else f.armR.rotation.z += (-0.25 - f.armR.rotation.z) * Math.min(1, dt * 5);
    }
  });
  walkers.forEach((w) => {
    w.t += w.sp * dt * (still ? 0.5 : 1); const [x, z, r] = rectPos(w.t, LOT / 2 - 0.6);
    w.g.position.set(w.c.x + x, 0.3, w.c.z + z); w.g.rotation.y = w.sp > 0 ? r : r + Math.PI;
    if (w.legs && !still) { const a = Math.sin(now / 160 + w.t * 50) * 0.55; w.legs[0].rotation.x = a; w.legs[1].rotation.x = -a; }
  });
}

/* the lots the street kit dresses (see STREET_MODELS below): all of them */
const STREETKIT_LOTS = [];
for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) STREETKIT_LOTS.push([i, j]);
/* palms: only their places are noted here. The street kit draws them all as one instanced mesh, inside this group */
const palms = new THREE.Group(); scene.add(palms);
const palmSpots = [];
function addPalm(x, z) { palmSpots.push([x, z]); }
for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
  const c = lotCenter(i, j);
  if (PARK_LOTS.some(([a, b]) => a === i && b === j)) { [[-7, -7], [0, -8], [7, -6], [-6, 2], [6, 3], [-2, 8], [8, 9], [-9, 9], [9, -9], [1, 1], [-9, -2]].forEach(([dx, dz]) => addPalm(c.x + dx * LOT / 28, c.z + dz * LOT / 28)); continue; }
  [[-(LOT / 2 - 1.5), -(LOT / 2 - 1.5)], [LOT / 2 - 1.5, -(LOT / 2 - 1.5)]].forEach(([dx, dz]) => addPalm(c.x + dx, c.z + dz));   /* front corners stay clear so banners are never blocked */
}
{ const nx = Math.round((LX - 8) * 2 / 21), nz = Math.round((LZ - 8) * 2 / 19);
  for (let k = 0; k <= nx; k++) { const x = -LX + 8 + k * (LX - 8) * 2 / nx; if (Math.abs(x - ISLES[0].x) > 11) addPalm(x, -LZ + 8); addPalm(x, LZ - 8); }
  for (let k = 1; k < nz; k++) { const z = -LZ + 8 + k * (LZ - 8) * 2 / nz; addPalm(-LX + 8, z); if (Math.abs(z - ISLES[1].z) > 11) addPalm(LX - 8, z); } }   /* corners come from the x rows only; none where a bridge's road crosses the row */

/* ---------- street kit: greenery and street furniture ----------
   Trees with lumpy, shaded crowns, a palm with real fronds, hedges, flower beds, benches, bins, a bus stop, a bike rack and so on,
   at a middle level of detail: rounded shapes rather than bare boxes. Each kind is one instanced mesh, so a whole city of them costs about
   a dozen draw calls. Every lot in STREETKIT_LOTS gets a set, thinner on phones; the palms of the beach, the park and the lots are drawn here too. */
const STREET_MODELS = (() => {
  const bark = 0x7A5A3A, g2 = 0x55AB57, soil = 0x5A4632, iron = 0x2B2F36, wood = 0x9A6B3F, steel = 0xC9CED6, blue = 0x2F6FD6, stone = 0xB9B4A8;
  const petals = [0xF2789F, 0xFFD24A, 0xFFFFFF, 0xE8503A, 0xB388FF];
  const GREEN = [0x2C7038, 0x4DA24C, 0x9EDB70], DEEP = [0x23633F, 0x3F9455, 0x86CF7A], PINK = [0xBF4C7B, 0xEE89AD, 0xFFD9E4];   /* a crown's shade, middle and sunlit colours */
  const SEG = LOWPOWER ? [9, 6] : [16, 10];   /* how finely a leaf mass is cut: coarser on phones */
  const V = new THREE.Vector3(), TINT = new THREE.Color();
  /* gives every vertex that shares a place one normal, so a bent or swollen shape is shaded without a seam */
  const weld = (g) => { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, sum = {}, keys = [];
    for (let k = 0; k < p.count; k++) { const key = keys[k] = Math.round(p.getX(k) * 1e3) + "," + Math.round(p.getY(k) * 1e3) + "," + Math.round(p.getZ(k) * 1e3), s = sum[key] || (sum[key] = new THREE.Vector3()); s.x += n.getX(k); s.y += n.getY(k); s.z += n.getZ(k); }
    for (let k = 0; k < p.count; k++) { V.copy(sum[keys[k]]).normalize(); n.setXYZ(k, V.x, V.y, V.z); } return g; };
  /* a leaf mass: a ball swollen into soft bumps. `seed` changes the bumps, `sy` squashes or stretches it */
  const lump = (r, seed, sy = 1, seg = SEG) => { const g = new THREE.SphereGeometry(r, seg[0], seg[1]), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { V.fromBufferAttribute(p, k).normalize(); const d = r * (1 + 0.13 * (Math.sin(V.x * 3.1 + seed) * Math.cos(V.y * 2.7 + seed * 1.7) + 0.5 * Math.sin(V.z * 3.9 + seed * 0.6 + V.x * 1.9)));   /* broad, shallow bumps, so the cut of the ball does not show as facets */
      p.setXYZ(k, V.x * d, V.y * d * sy, V.z * d); }
    return weld(g); };
  /* shades a leaf mass by where each vertex sits in the crown round (cx, cy, 0): darker underneath and toward the middle, lighter on top */
  const shade = ([dark, mid, light], cx, cy, R) => (c, x, y, z) => { const up = Math.max(-1, Math.min(1, (y - cy) / R)), out = Math.min(1, Math.hypot(x - cx, y - cy, z) / R);
    c.set(mid).lerp(TINT.set(up > 0 ? light : dark), Math.abs(up) * 0.85).lerp(TINT.set(dark), (1 - out) * 0.5); };
  /* a crown: leaf masses [radius, x, y, z, stretch] round (cx, cy, 0), about R across */
  const crown = (K, cols, cx, cy, R, parts, seg) => parts.forEach(([r, x, y, z, sy], k) => { K.Geo(lump(r, k * 2.3 + cy, sy, seg), cols[1], x, y, z).userData.paint = shade(cols, cx, cy, R); });
  /* a trunk that swells at the root, tapers, and leans until its top stands `bend` off its base */
  const trunk = (K, h, r0, r1, bend, col) => { const g = new THREE.CylinderGeometry(1, 1, h, 10, 6, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + h / 2, t = y / h, rad = (r0 + (r1 - r0) * t) * (1 + 0.8 * Math.exp(-y * 2.8)); p.setXYZ(k, p.getX(k) * rad + bend * t * t, y, p.getZ(k) * rad); }
    K.Geo(weld(g), col, 0, 0, 0).userData.paint = (c, x, y) => { c.lerp(TINT.set(0x3A2A1C), Math.max(0, 0.5 - 0.5 * y / h)); }; };
  /* a bough from (sx, sy, sz), leaning `tilt` from upright toward the compass turn `turn` */
  const bough = (K, sx, sy, sz, len, tilt, turn, col) => { const ax = -Math.sin(tilt) * Math.cos(turn), ay = Math.cos(tilt), az = Math.sin(tilt) * Math.sin(turn);
    const b = K.Cy(0.07, 0.13, len, col, sx + ax * len / 2, sy + ay * len / 2, sz + az * len / 2, 7); b.rotation.order = "YXZ"; b.rotation.set(0, turn, tilt); };
  /* a palm frond: a blade that leaves the trunk at `rise` above level and bends down by `droop`, folded along its midrib, with toothed edges.
     Both faces are built, since a blade is seen from above and from below */
  const frond = (len, rise, droop, W, N) => { const pos = [], idx = [], n = (N + 1) * 3; let y = 0, z = 0;
    for (let j = 0; j <= N; j++) { const w = W * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * j / N)), 0.6) * (j % 2 || j === N ? 1 : 0.7), a = rise - (rise + droop) * Math.pow((j + 0.5) / N, 1.3);
      pos.push(-w, y - w * 0.45, z, 0, y, z, w, y - w * 0.45, z); y += Math.sin(a) * len / N; z += Math.cos(a) * len / N; }
    for (let j = 0; j < N; j++) for (let s = 0; s < 2; s++) { const a = j * 3 + s, b = a + 1, c = a + 4, d = a + 3; idx.push(a, c, b, a, d, c, n + a, n + b, n + c, n + a, n + c, n + d); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos.concat(pos), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 4), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  /* a tree pit in the pavement */
  const pit = (K) => { K.Bb(2, 0.05, 2, 0x8C939A, 0, 0, 0); K.Bb(1.6, 0.07, 1.6, soil, 0, 0, 0); };
  /* a small coarse ball: a flower head, a coconut */
  const dot = (K, r, col, x, y, z) => K.Geo(new THREE.SphereGeometry(r, 6, 4), col, x, y, z);
  /* a thin hoop standing upright along x: a bike wheel, a rack */
  const hoop = (K, R, r, col, x, y, z) => K.Geo(new THREE.TorusGeometry(R, r, 5, 14), col, x, y, z);
  return {
    tools: { lump, dot, hoop },   /* shared with the beach kit */
    /* a broad tree */
    treeRound(K) { pit(K); trunk(K, 3.5, 0.3, 0.16, 0.3, bark); [0.5, 2.6, 4.5].forEach((turn) => bough(K, 0.22, 2.9, 0, 1.7, 0.8, turn, bark));
      crown(K, GREEN, 0.3, 5.2, 2.9, [[1.85, 0.3, 5, 0], [1.4, 1.5, 4.6, 0.4], [1.35, -0.9, 4.5, -0.35], [1.3, 0.4, 4.5, 1.3], [1.3, 0.3, 4.6, -1.3], [1.3, 0.35, 6.3, 0.05]]); },
    /* a tall, narrow tree */
    treeTall(K) { pit(K); trunk(K, 2.7, 0.24, 0.15, 0.08, bark);
      crown(K, DEEP, 0.08, 5.3, 3.7, [[1.3, 0.08, 3.5, 0, 1.25], [1.2, 0.2, 5, 0.1, 1.35], [0.98, 0, 6.5, -0.05, 1.4], [0.7, 0.1, 7.9, 0, 1.5], [0.85, 0.5, 4.1, -0.55, 1.15]]); },
    /* a tree in blossom */
    treeBlossom(K) { pit(K); trunk(K, 3.1, 0.25, 0.14, -0.3, 0x5E4332); [0.3, 2.3, 4.3].forEach((turn) => bough(K, -0.2, 2.6, 0, 1.5, 0.85, turn, 0x5E4332));
      crown(K, PINK, -0.3, 4.8, 2.5, [[1.55, -0.3, 4.6, 0], [1.2, 0.85, 4.3, 0.4], [1.15, -1.35, 4.2, -0.3], [1.1, -0.2, 4.2, 1.1], [1.05, -0.3, 4.3, -1.15], [1.15, -0.2, 5.7, 0]]); },
    /* a palm: a leaning trunk ringed with leaf scars, coconuts, and two tiers of fronds. Lighter on phones */
    palm(K) { const H = 7.2, top = 1.5, rings = LOWPOWER ? 8 : 12, F = LOWPOWER ? 11 : 13, N = LOWPOWER ? 5 : 7, g = new THREE.CylinderGeometry(1, 1, H, 8, rings, true), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k) + H / 2, t = y / H, rad = (0.3 - 0.13 * t) * (1 + 0.6 * Math.exp(-y * 2.2)) * (Math.round(t * rings) % 2 ? 1.1 : 0.93); p.setXYZ(k, p.getX(k) * rad + top * t * t, y, p.getZ(k) * rad); }
      K.Geo(weld(g), 0x9A7B55, 0, 0, 0).userData.paint = (c, x, y) => { c.lerp(TINT.set(0x5E4630), 0.55 - 0.4 * y / H); };
      K.S(0.42, 0x6E5A36, top, H + 0.05, 0, true); [[0.3, 0.2], [-0.28, 0.12], [0.02, -0.32]].forEach(([a, b]) => dot(K, 0.21, 0x5A3A22, top + a, H - 0.3, b));
      const leafy = (c, x, y, z) => { c.lerp(TINT.set(0xB4E86C), Math.min(1, Math.hypot(x - top, z) / 3.4) * 0.6); };
      for (let f = 0; f < F; f++) { const low = f % 2, o = K.Geo(frond(low ? 3.3 : 3.7, low ? 0.2 : 0.8, low ? 1.3 : 1.05, low ? 0.5 : 0.56, N), low ? 0x3F8E3E : 0x4FA646, top, H + (low ? 0 : 0.15), 0); o.rotation.y = f / F * Math.PI * 2 + (low ? 0.2 : 0); o.userData.paint = leafy; } },
    bush(K) { crown(K, GREEN, 0, 0.55, 1.25, [[0.82, 0, 0.55, 0], [0.64, 0.66, 0.48, 0.2], [0.6, -0.5, 0.6, -0.3]], LOWPOWER ? [9, 6] : [12, 8]); },
    hedge(K) { const leaf = (c, x, y) => { c.lerp(TINT.set(0x8FD46E), Math.max(0, Math.min(1, (y - 0.3) / 0.85)) * 0.75); };
      K.Bb(3, 0.7, 0.95, 0x2F7A3B, 0, 0, 0).userData.paint = leaf; const top = K.Cy(0.475, 0.475, 3, 0x2F7A3B, 0, 0.7, 0, 10); top.rotation.z = Math.PI / 2; top.userData.paint = leaf; },
    flowerBed(K) { K.Bb(3.2, 0.22, 1.4, 0xC9C2B5, 0, 0, 0); K.Bb(2.9, 0.3, 1.1, soil, 0, 0, 0);
      for (let k = 0; k < 8; k++) { const x = -1.1 + (k % 4) * 0.73, z = k < 4 ? -0.26 : 0.26; K.S(0.3, g2, x, 0.38, z, true); dot(K, 0.19, petals[(k * 3) % 5], x, 0.64, z); } },
    bench(K) { [-0.85, 0.85].forEach((x) => { K.Bb(0.1, 0.48, 0.55, iron, x, 0, 0); K.B(0.1, 0.7, 0.08, iron, x, 0.8, -0.3).rotation.x = -0.15; K.Bb(0.08, 0.06, 0.5, iron, x, 0.7, 0.02); });
      [-0.18, 0, 0.18].forEach((z) => K.Bb(2, 0.06, 0.15, wood, 0, 0.48, z)); [0.72, 0.98].forEach((y) => { K.B(2, 0.16, 0.05, wood, 0, y, -0.32 - (y - 0.72) * 0.15).rotation.x = -0.15; }); },
    bin(K) { K.Cb(0.3, 0.25, 0.85, 0x2F6F4E, 0, 0, 0, 12); K.Cb(0.33, 0.33, 0.08, 0x1D2026, 0, 0.85, 0, 12); K.Cb(0.2, 0.33, 0.14, 0x2F6F4E, 0, 0.93, 0, 12); },
    hydrant(K) { const red = 0xD9372C; K.Cb(0.24, 0.26, 0.1, red, 0, 0, 0, 10); K.Cb(0.17, 0.19, 0.62, red, 0, 0.1, 0, 10); K.S(0.19, red, 0, 0.74, 0, true); K.Cb(0.06, 0.06, 0.12, steel, 0, 0.88, 0, 6);
      [-1, 1].forEach((sd) => { K.Cy(0.08, 0.08, 0.16, steel, sd * 0.22, 0.45, 0, 8).rotation.z = Math.PI / 2; }); },
    bollard(K) { K.Cb(0.11, 0.13, 0.85, iron, 0, 0, 0, 10); K.Cb(0.115, 0.115, 0.12, 0xF0B429, 0, 0.6, 0, 10); K.S(0.13, iron, 0, 0.87, 0, true); },
    /* three hoops and two bikes */
    bikeRack(K) { for (let k = 0; k < 3; k++) hoop(K, 0.38, 0.035, steel, 0, 0.38, -0.8 + k * 0.8);
      [[-0.4, 0xD9372C], [0.4, 0x2F6FD6]].forEach(([z, c]) => { [-0.5, 0.5].forEach((x) => hoop(K, 0.34, 0.035, 0x15161A, x, 0.37, z)); K.B(0.75, 0.045, 0.045, c, -0.05, 0.6, z).rotation.z = 0.25; K.B(0.6, 0.045, 0.045, c, -0.15, 0.45, z).rotation.z = -0.45;
        K.B(0.045, 0.5, 0.045, c, 0.42, 0.6, z).rotation.z = -0.3; K.B(0.045, 0.4, 0.045, c, -0.28, 0.62, z); K.B(0.24, 0.05, 0.11, 0x15161A, -0.3, 0.84, z); K.B(0.045, 0.045, 0.42, 0x15161A, 0.36, 0.86, z); }); },
    busStop(K) { [-1.6, 1.6].forEach((x) => K.Bb(0.1, 2.3, 0.1, iron, x, 0, -0.6)); K.Bb(3.6, 0.1, 1.55, blue, 0, 2.3, -0.05); K.Bb(3.7, 0.06, 1.65, 0x1E4FA0, 0, 2.4, -0.05);
      K.B(3.1, 1.5, 0.05, 0xA9D8F2, 0, 1.4, -0.62); K.B(0.05, 1.5, 1, 0xA9D8F2, -1.6, 1.4, -0.1); K.Bb(2.2, 0.07, 0.4, wood, 0, 0.5, -0.32); [-0.9, 0.9].forEach((x) => K.Bb(0.08, 0.5, 0.3, iron, x, 0, -0.32));
      K.Bb(0.08, 2.9, 0.08, iron, 2.05, 0, 0.5); K.B(0.62, 0.62, 0.06, blue, 2.05, 2.6, 0.5); K.B(0.36, 0.2, 0.07, 0xFFFFFF, 2.05, 2.6, 0.5); K.B(1, 1.3, 0.06, 0xF0B429, 1.05, 1.4, -0.58); },
    planter(K) { K.Cb(0.75, 0.6, 0.65, stone, 0, 0, 0, 10); K.Cb(0.68, 0.68, 0.06, soil, 0, 0.62, 0, 10); K.Sm(0.62, g2, 0, 0.95, 0); [[0.4, 0.2], [-0.35, 0.3], [0.05, -0.45], [-0.3, -0.25], [0.35, -0.3]].forEach(([x, z], k) => dot(K, 0.16, petals[k], x, 1.25 - Math.abs(x) * 0.35, z)); },
    mailbox(K) { K.Bb(0.5, 0.75, 0.42, blue, 0, 0.35, 0); K.Cy(0.21, 0.21, 0.5, blue, 0, 1.1, 0, 10).rotation.z = Math.PI / 2; [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]].forEach(([x, z]) => K.Bb(0.05, 0.35, 0.05, iron, x, 0, z)); K.B(0.3, 0.04, 0.03, iron, 0, 0.95, 0.215); },
  };
})();
{
  const P = {}, bands = [], DENSE = !LOWPOWER;
  const mownMats = { day: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...lawnOffset }), night: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x2A3C30, roughness: 1, ...lawnOffset }) };
  /* a piece of the kit at (x, z); `y` is the ground it stands on: 0.3 pavement, 0.33 lawn */
  const put = (name, x, z, ry = 0, s = 1, y = 0.3) => (P[name] || (P[name] = [])).push([x, y, z, ry, s]);
  /* true when nothing solid that reaches below `tall` stands within `rad` of (x, z), and no palm. Buildings, billboard legs, landmarks and
     the characters' stages all have colliders, so a piece that passes this stands in none of them */
  const clear = (x, z, rad, tall) => !colliders.some((c) => (c.y0 || 0) < tall && insideCollider(c, x, z, rad)) && !palmSpots.some(([px, pz]) => Math.hypot(px - x, pz - z) < rad + 1);
  palmSpots.forEach(([x, z], k) => put("palm", x, z, k * 2.4, 0.88 + (k * 37 % 10) / 36));
  /* the two small islands: palms round the marina, trees and bushes in the park. Each is [bearing from the island's middle, how far out] */
  [[0.2, 0.42], [2.5, 0.4], [3.35, 0.44], [4.2, 0.4], [5.5, 0.42], [1.05, 0.46]].forEach(([a, q], k) => { const o = isleAt(ISLES[0], a, q); put("palm", o.x, o.z, k * 1.9, 0.85 + k % 3 * 0.08, o.y); });
  [[0.45, 0.4], [1.3, 0.42], [2.15, 0.36], [4.05, 0.38], [4.9, 0.42], [5.75, 0.36]].forEach(([a, q], k) => { const o = isleAt(ISLES[1], a, q); put(["treeRound", "treeBlossom", "treeTall"][k % 3], o.x, o.z, k * 2.1, 0.95, o.y); });
  [[0.9, 0.46], [2.6, 0.46], [4.5, 0.47], [5.3, 0.46]].forEach(([a, q], k) => { const o = isleAt(ISLES[1], a, q); put("bush", o.x, o.z, k * 1.3, 1.1, o.y); });
  STREETKIT_LOTS.forEach(([li, lj]) => {
    const c = lotCenter(li, lj), taken = [], plain = [...PARK_LOTS, PLAZA_LOT].some(([a, b]) => a === li && b === lj);   /* plain: the park and the plaza, which have no plot tag and no path */
    let sd = (li * 31 + lj * 17 + 7) % 2147483647; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647;
    const turn = () => rnd() * Math.PI * 2, size = () => 0.9 + rnd() * 0.25, chance = (p) => rnd() < p;
    /* stands a piece at (dx, dz) from the lot's middle if the spot is free: nothing solid there, no other piece of the kit, and on the
       lawn neither the plot tag nor the path. `rad` is the room it needs, `tall` its height. Says whether it stands */
    const place = (name, dx, dz, ry, s, rad, tall, lawn) => {
      if (lawn && !plain && ((Math.abs(dx - 8) < 3.4 + rad && Math.abs(dz - 12.2) < 1.1 + rad) || (Math.abs(dx) < 2.7 + rad && dz > 9.8 - rad))) return false;
      if (taken.some(([x, z, r]) => Math.hypot(x - dx, z - dz) < r + rad) || !clear(c.x + dx, c.z + dz, rad, tall)) return false;
      taken.push([dx, dz, rad]); put(name, c.x + dx, c.z + dz, ry, s, lawn ? 0.33 : 0.3); return true; };
    /* a bus stop on some left pavements and a bike rack on some right ones, so the lots are not all alike */
    if (DENSE && (li + 2 * lj) % 4 === 0) place("busStop", -18.35, 1, -Math.PI / 2, 1.2, 2.3, 3.5);
    if (DENSE && (2 * li + lj) % 3 === 1) place("bikeRack", 18.4, 0.4, 0, 1.3, 1.5, 1.5);
    /* trees in pits along the side pavements and the back one, each tried a little further along if its spot is taken.
       The front stays low, so the board and the character's stage are never hidden */
    const kind = () => { const r = rnd(); return r < 0.55 ? "treeRound" : r < 0.88 ? "treeTall" : "treeBlossom"; };
    const tree = (dx, dz, ax, az) => { const name = kind(), ry = turn(), s = size(); [0, 1, -1, 2].some((k) => place(name, dx + ax * k * 4.5, dz + az * k * 4.5, ry, s, 1.8, 9)); };
    (DENSE ? [-12.5, 1] : [-6]).forEach((z) => [-1, 1].forEach((s) => tree(s * 18.3, z + (rnd() - 0.5) * 3, 0, -1)));
    (DENSE ? [-7, 7] : [0]).forEach((x) => tree(x + (rnd() - 0.5) * 4, -18.3, 1, 0));
    if (DENSE) { for (let x = -15; x <= 15; x += 3) place("hedge", x, -16.3, 0, 1, 1.45, 1.3, true);
      [-1, 1].forEach((s) => { for (let z = -13.5; z <= -4.5; z += 3) place("hedge", s * 16.3, z, Math.PI / 2, 1, 1.45, 1.3, true); }); }
    let bushes = DENSE ? 3 : 1;
    [[-13.6, 12.6], [14.3, -13.9], [14.6, 14.4], [-14.3, -13.9], [-15.2, 5.2], [15, -5]].sort(() => rnd() - 0.5).forEach(([x, z]) => { if (bushes && place("bush", x, z, turn(), 1 + rnd() * 0.4, 1.1, 1.5, true)) bushes--; });
    if (DENSE) { if (chance(0.75)) place("flowerBed", -13.4, 16.1, 0, 1, 1.05, 1, true); if (chance(0.75)) place("flowerBed", 12.4, 16.1, 0, 1, 1.05, 1, true);
      [-3.9, 3.9].forEach((x) => place("planter", x, 18.2, turn(), 1.15, 0.9, 1.6)); }
    if (place("bench", -13.6, 18.4, 0, 1.3, 1.05, 1.5)) place("bin", -11.7, 18.75, 0, 1.3, 0.45, 1.3);
    if (DENSE && chance(0.6) && place("bench", 9.6, 18.3, 0, 1.3, 1.05, 1.5)) place("bin", 11.6, 18.5, 0, 1.3, 0.45, 1.3);
    if (DENSE && chance(0.4)) place("bench", 18.3, 11, Math.PI / 2, 1.3, 1.05, 1.5);
    if (DENSE) { if (chance(0.5)) place("hydrant", 15.6, 18.9, 0, 1.3, 0.4, 1.2); if (chance(0.4)) place("mailbox", 6.4, 18.6, 0, 1.3, 0.45, 1.6);
      [-17.3, -16, 17.4].forEach((x) => place("bollard", x, 19, 0, 1.3, 0.25, 1.2)); }
    /* the lawn, mown in two greens, in place of the lot's plain one and at the same height, so the plot tag and the path lie on it as before */
    if (lawnAt[li + "," + lj]) world.remove(lawnAt[li + "," + lj]);
    for (let k = 0; k < 8; k++) { const z0 = -17 + k * 4.25, z1 = z0 + 4.25, col = k % 2 ? 0x6FB45A : 0x7FC066, PZ = 10.3;
      const piece = (x0, x1, a, b) => { if (b - a > 0.01) bands.push([c.x + (x0 + x1) / 2, c.z + (a + b) / 2, x1 - x0, b - a, col]); };
      if (plain) { piece(-17, 17, z0, z1); continue; }
      piece(-17, 17, z0, Math.min(z1, PZ)); if (z1 > PZ) { piece(-17, -2.55, Math.max(z0, PZ), z1); piece(2.55, 17, Math.max(z0, PZ), z1); } }
  });
  const I = new THREE.Object3D(), SHADOW = { treeRound: 1, treeTall: 1, treeBlossom: 1, palm: 1, hedge: 1, bench: 1, busStop: 1 };   /* the kinds big enough for their shadow to matter */
  Object.keys(P).forEach((name) => { const K = shapeKit(); STREET_MODELS[name](K);
    const m = dual(new THREE.InstancedMesh(bakedGeo(K.solid, true), propMat.day, P[name].length), propMat.day, propMat.night);
    P[name].forEach(([x, y, z, ry, s], k) => { I.position.set(x, y, z); I.rotation.set(0, ry, 0); I.scale.setScalar(s); I.updateMatrix(); m.setMatrixAt(k, I.matrix); });
    m.castShadow = !!SHADOW[name]; m.receiveShadow = true; m.frustumCulled = false;
    if (name === "palm") palms.add(m); else { scene.add(m); notBp.push(m); } });   /* the palms group is hidden as a whole in the blueprint look */
  /* a soft pool of light under each palm at night */
  { const glow = new THREE.InstancedMesh(new THREE.CircleGeometry(1.4, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xFFD98A, transparent: true, opacity: 0.3 }), palmSpots.length);
    palmSpots.forEach(([x, z], k) => { I.position.set(x, 0.35, z); I.rotation.set(0, 0, 0); I.scale.setScalar(1); I.updateMatrix(); glow.setMatrixAt(k, I.matrix); }); glow.frustumCulled = false; palms.add(glow); nightOnly.push(glow); }
  if (bands.length) { const K = shapeKit(); bands.forEach(([x, z, w, d, col]) => K.B(w, 0.004, d, col, x, 0.33, z));
    const m = dual(new THREE.Mesh(bakedGeo(K.solid, true), mownMats.day), mownMats.day, mownMats.night); m.receiveShadow = true; world.add(m); notBp.push(m); }
}

/* ---------- beach kit ----------
   On the sand: umbrellas with sunbeds wherever the beach is wide enough, and round the south-west corner a lifeguard tower, a volleyball
   net, surfboards, a boat, sandcastles and rocks; buoys in the water. On the two small islands: a marina with jetties and moored boats,
   and a park with a pavilion; a short arched bridge joins each to the city. PREVIEW, on the south-west corner only: a boardwalk along the
   land's edge with a rail, lamps and benches. Everything here is merged into one mesh, so it costs one draw call. */
{
  const K = shapeKit(), { lump, dot, hoop } = STREET_MODELS.tools, TINT = new THREE.Color();
  const wood = 0xA9825A, woodDark = 0x7E5F41, white = 0xF4F1EA, iron = 0x2B2F36, red = 0xD9372C;
  /* one thing: `model` built at (x, y, z), turned and scaled. The model is told where it stands, for shading that depends on it */
  const item = (model, x, y, z, turn = 0, s = 1, ...more) => { K.at(x, y, z, turn, s); model({ x, y, z, s }, ...more); K.at(); };
  /* one panel of an umbrella's canopy, from the tip down to the rim between two bearings; both faces, since it is seen from below too */
  const gore = (R, h, a0, a1) => { const am = (a0 + a1) / 2, p = [0, h, 0, Math.cos(a0) * R, 0, Math.sin(a0) * R, Math.cos(am) * R * 1.05, 0.12, Math.sin(am) * R * 1.05, Math.cos(a1) * R, 0, Math.sin(a1) * R];
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p.concat(p), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(16), 2)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]); g.computeVertexNormals(); return g; };
  const umbrella = (b, c1, c2) => { K.Cy(0.07, 0.07, 3.3, white, 0, 1.65, 0, 6); for (let k = 0; k < 8; k++) K.Geo(gore(2.5, 0.9, k * Math.PI / 4, (k + 1) * Math.PI / 4), k % 2 ? c2 : c1, 0, 3.15, 0); dot(K, 0.12, c1, 0, 4.12, 0); };
  /* a sunbed, its back raised at the landward end, with a towel on it */
  const sunbed = (b, towel) => { [[-0.32, -0.55], [0.32, -0.55], [-0.32, 0.75], [0.32, 0.75]].forEach(([x, z]) => K.Bb(0.07, 0.3, 0.07, white, x, 0, z)); K.Bb(0.78, 0.07, 1.5, white, 0, 0.3, 0.15);
    K.B(0.78, 0.07, 0.8, white, 0, 0.6, -0.91).rotation.x = 0.7; K.Bb(0.62, 0.03, 1.3, towel, 0, 0.37, 0.2); };
  const tower = () => { [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].forEach(([x, z]) => K.Bb(0.2, 2.7, 0.2, wood, x, 0, z)); K.Bb(3.2, 0.16, 3.2, wood, 0, 2.7, 0);
    K.Bb(2.3, 1.7, 2.1, white, 0, 2.86, -0.3); K.Bb(2.36, 0.4, 2.16, red, 0, 3.5, -0.3); K.B(1.2, 0.7, 0.06, 0x2A3A4A, 0, 3.75, 0.78); K.Co(2.1, 0.9, red, 0, 5.01, -0.3, 4).rotation.y = Math.PI / 4;
    [-1.5, 1.5].forEach((x) => K.Bb(0.08, 0.9, 0.08, wood, x, 2.86, 1.5)); K.Bb(3.1, 0.08, 0.08, wood, 0, 3.7, 1.5);
    K.B(1, 0.1, 4.1, wood, 0, 1.39, 3.1).rotation.x = 0.75;   /* a ramp down to the sand */
    K.Bb(0.06, 2.2, 0.06, white, 1.3, 4.5, -1.2); K.B(0.9, 0.5, 0.04, red, 1.78, 6.4, -1.2); hoop(K, 0.38, 0.09, 0xF08A24, -1.19, 3.6, 0.3).rotation.y = Math.PI / 2; };
  const ball = (b) => { K.S(0.45, white, 0, 0.45, 0, true).userData.paint = (c, x, y, z) => { c.set([0xE8503A, 0xFFD24A, 0x2F6FD6, 0xFFFFFF, 0x3DAA6D, 0xFFFFFF][Math.floor((Math.atan2(z - b.z, x - b.x) + Math.PI) / (Math.PI / 3)) % 6]); }; };
  const castle = () => { const sand = 0xD8B878, dark = 0xC9A866; K.Cb(1.1, 1.25, 0.5, sand, 0, 0, 0, 12); K.Cb(0.5, 0.6, 1.1, sand, 0, 0.5, 0, 10); K.Cob(0.55, 0.5, dark, 0, 1.6, 0, 10);
    [[0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]].forEach(([x, z]) => { K.Cb(0.26, 0.3, 0.85, sand, x, 0, z, 8); K.Cob(0.3, 0.35, dark, x, 0.85, z, 8); });
    K.Bb(0.03, 0.6, 0.03, white, 0, 2.1, 0); K.B(0.34, 0.2, 0.02, 0xE8503A, 0.18, 2.6, 0); };
  /* a surfboard stuck upright in the sand, with a stripe down it */
  const board = (b, col, lean) => { K.at(b.x, b.y, b.z, 0, b.s, 0, lean); K.Geo(new THREE.SphereGeometry(1, 10, 8).scale(0.3, 1.2, 0.06), col, 0, 1.05, 0); K.Geo(new THREE.SphereGeometry(1, 8, 8).scale(0.07, 1.15, 0.068), white, 0, 1.05, 0); };
  const rock = (b, seed, sy) => { K.Geo(lump(1, seed, sy, [9, 6]), 0x93969B, 0, 0.3, 0).userData.paint = (c, x, y) => { c.lerp(TINT.set(0x5A5D63), Math.max(0, Math.min(1, (b.y + 0.7 * b.s - y) / (1.1 * b.s))) * 0.65); }; };
  /* a volleyball net and the lines of its court */
  const net = () => { [-4.2, 4.2].forEach((x) => K.Cb(0.09, 0.09, 2.5, white, x, 0, 0, 8)); K.B(8.4, 0.95, 0.04, 0xE4E9EF, 0, 1.95, 0); K.B(8.4, 0.09, 0.07, 0x2F6FD6, 0, 2.45, 0);
    [[0, -4.5, 9, 0.12], [0, 4.5, 9, 0.12], [-4.5, 0, 0.12, 9], [4.5, 0, 0.12, 9]].forEach(([x, z, w, d]) => K.Bb(w, 0.03, d, white, x, 0.02, z)); };
  /* a rowing boat drawn up on the sand: the lower half of a stretched ball, a floor inside it, two thwarts and an oar */
  const boat = (b) => { K.Geo(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.95, 0.75, 2.5), white, 0, 0.78, 0).userData.paint = (c, x, y) => { if (y > b.y + 0.5 * b.s) c.set(0x2F6FD6); };
    K.Geo(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(0.9, 1, 2.42), woodDark, 0, 0.62, 0); [-0.7, 0.5].forEach((z) => K.B(1.6, 0.07, 0.34, wood, 0, 0.72, z)); K.B(0.07, 0.07, 3, wood, 0.75, 0.84, 0.2).rotation.y = 0.15; };
  const buoy = (b) => { K.S(0.55, red, 0, 0, 0, true).userData.paint = (c, x, y) => { if (Math.abs(y - b.y) < 0.2) c.set(0xFFFFFF); }; K.Cb(0.05, 0.05, 1.1, white, 0, 0.4, 0, 6); dot(K, 0.1, 0xFFD24A, 0, 1.55, 0); };
  const towel = (b, col) => { K.Bb(0.9, 0.025, 1.7, col, 0, 0, 0); K.Bb(0.9, 0.03, 0.22, white, 0, 0, 0.5); };

  /* ---- on the sand. `at` gives a place `u` of the way across the beach, out from the wall at (bx, bz) along (nx, nz); things face the sea */
  const cols = [[0xE8503A, white], [0x2F6FD6, white], [0xF2B632, white], [0x2FA37A, white], [0xF2789F, white]], towels = [0x2FA3A0, 0xF08A24, 0xE8503A, 0x4D7BD9];
  const south = (x, u) => beachAt(x, LZ, 0, 1, u), west = (z, u) => beachAt(-LX, z, -1, 0, u), north = (x, u) => beachAt(x, -LZ, 0, -1, u), east = (z, u) => beachAt(LX, z, 1, 0, u), bend = (a, u) => beachAt(-LX, LZ, Math.cos(a), Math.sin(a), u);
  const put = (model, q, turn, s, ...more) => item(model, q.x, q.y, q.z, q.turn + (turn || 0), s || 1, ...more);
  let n = 0;
  /* an umbrella with two sunbeds under it; `side` is the way along the shore */
  const set = (q, sx, sz) => { const [c1, c2] = cols[n % 5]; put(umbrella, q, n * 0.7, 1, c1, c2);
    [-1.5, 1.6].forEach((o, k) => item(sunbed, q.x + sx * o + Math.sin(q.turn) * 0.7, q.y, q.z + sz * o + Math.cos(q.turn) * 0.7, q.turn + (k ? -0.08 : 0.1), 1, towels[(n + k) % 4])); n++; };
  const kept = (x, z) => (x > -128 && x < -108 && z > LZ) || (x > -160 && x < -134 && z > LZ);   /* room for the lifeguard tower and the volleyball court */
  for (let x = 172; x > -LX; x -= 15) { const q = south(x, 0.24 + (n % 2) * 0.1); if (q.d > 5 && beachW(x, LZ) * BEACH_UW > 12 && !kept(q.x, q.z) && Math.abs(x - 0.5 * PITCH) > 8) set(q, 1, 0); }
  for (let z = LZ - 14; z > -172; z -= 15) { const q = west(z, 0.24 + (n % 2) * 0.1); if (q.d > 5 && beachW(-LX, z) * BEACH_UW > 12) set(q, 0, 1); }
  /* fewer on the north and east shores, and none where the bridges land */
  for (let x = -160; x < 170; x += 27) { const q = north(x, 0.27); if (q.d > 5 && beachW(x, -LZ) * BEACH_UW > 12 && Math.abs(x - ISLES[0].x) > 18) set(q, 1, 0); }
  for (let z = -160; z < 170; z += 27) { const q = east(z, 0.27); if (q.d > 5 && beachW(LX, z) * BEACH_UW > 12 && Math.abs(z - ISLES[1].z) > 18) set(q, 0, 1); }
  put(tower, south(-118, 0.2)); [[-112.6, 0.1], [-111.6, -0.14], [-110.5, 0.05]].forEach(([x, lean], k) => put(board, south(x, 0.12), 0, 1, [0xF08A24, 0x2FA3A0, 0xE8503A][k], lean));
  put(net, south(-147, 0.26)); put(ball, south(-143.5, 0.34)); put(castle, south(-91, 0.42), 0.4, 0.9); put(ball, south(-88.5, 0.4), 0, 0.8); put(towel, south(-77, 0.4), 0.3, 1, 0xE8503A); put(towel, south(-104, 0.44), -0.2, 1, 0x4D7BD9);
  put(boat, bend(2.05, 0.5), 1.2); put(castle, west(126, 0.4), 1, 1); put(towel, west(96, 0.42), 0.2, 1, 0xF08A24);
  [[2.5, 0.63, 1.9, 1, 0.7], [2.62, 0.6, 1.2, 4, 0.8], [2.42, 0.68, 1, 7, 0.6], [2.7, 0.52, 1.5, 2, 0.75]].forEach(([a, u, s, seed, sy]) => put(rock, bend(a, u), seed, s, seed, sy));   /* rocks at the water's edge by the lighthouse */
  [[158, 0.62, 1.6, 3], [152, 0.75, 1.1, 8], [163, 0.5, 1.2, 5]].forEach(([x, u, s, seed]) => put(rock, south(x, u), seed, s, seed, 0.7));   /* and in clusters at the water's edge here and there round the island */
  [[-142, 0.62, 1.7, 6], [-135, 0.75, 1.1, 9], [-148, 0.5, 1.2, 1]].forEach(([z, u, s, seed]) => put(rock, west(z, u), seed, s, seed, 0.7));
  [[70, 0.62, 1.5, 2], [76, 0.72, 1, 7], [-120, 0.64, 1.3, 4]].forEach(([x, u, s, seed]) => put(rock, north(x, u), seed, s, seed, 0.7));
  [[-95, 0.62, 1.6, 5], [-88, 0.74, 1.1, 3], [120, 0.64, 1.2, 9]].forEach(([z, u, s, seed]) => put(rock, east(z, u), seed, s, seed, 0.7));
  [south(-70, 1.9), south(110, 2), west(60, 1.9), west(-90, 2.2), north(100, 2), east(-100, 2)].forEach((q) => item(buoy, q.x, SEA_Y + 0.25, q.z));   /* buoys, well out beyond the foot of the sand */

  /* ---- PREVIEW: the boardwalk, on the south-west corner. Two runs along the land's edge: south from XB to the corner, west from ZB to the corner */
  const XB = -62, ZB = 62, IN = 6.6, deckMats = { day: new THREE.MeshStandardMaterial({ color: 0xC99C6C, roughness: 0.9 }), night: new THREE.MeshStandardMaterial({ color: 0x2E3447, roughness: 1 }) };
  { const pc = document.createElement("canvas"); pc.width = 256; pc.height = 64; const g = pc.getContext("2d");   /* planks: eight to a tile, each its own shade, with a dark seam */
    for (let k = 0; k < 8; k++) { const v = 205 + ((k * 37) % 5) * 9; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(k * 32, 0, 32, 64); g.fillStyle = "rgba(60,40,20,0.55)"; g.fillRect(k * 32, 0, 2, 64); g.fillStyle = "rgba(60,40,20,0.12)"; g.fillRect(k * 32 + 10 + (k % 3) * 5, 0, 1, 64); }
    const tex = new THREE.CanvasTexture(pc); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; deckMats.day.map = deckMats.night.map = tex; }
  /* a deck `len` long and `wid` wide centred on (x, z); `turned` when it runs north-south. Its planks lie across it */
  const deck = (len, wid, x, z, turned) => { const g = new THREE.PlaneGeometry(len, wid).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * len / 4.4);
    const m = dual(new THREE.Mesh(g, deckMats.day), deckMats.day, deckMats.night); m.position.set(x, 0.09, z); if (turned) m.rotation.y = Math.PI / 2; m.receiveShadow = true; scene.add(m); notBp.push(m); };
  const SL = XB + LX - 0.6, WL = LZ - IN - ZB;   /* the lengths of the two runs */
  deck(SL, IN - 0.9, (XB - LX + 0.6) / 2, LZ - 0.9 - (IN - 0.9) / 2, false); deck(WL, IN - 0.9, -LX + 0.9 + (IN - 0.9) / 2, ZB + WL / 2, true);
  /* a run of rail from a to b at the fixed coordinate c: posts, a top rail and a mid rail. `ns` when it runs north-south */
  const rail = (a, b, c, ns) => { const len = b - a, mid = (a + b) / 2, P = (along, y, w, h, d) => ns ? K.B(d, h, w, wood, c, y, along) : K.B(w, h, d, wood, along, y, c);
    for (let t = a; t <= b + 0.01; t += len / Math.max(1, Math.round(len / 3))) P(t, 0.65, 0.14, 1.1, 0.14); P(mid, 1.2, len + 0.14, 0.1, 0.18); P(mid, 0.7, len, 0.07, 0.08); };
  /* a lamp on the landward edge of the deck: its lantern glows at night */
  const lampAt = (x, z, dx, dz) => { K.Cb(0.09, 0.11, 3.5, iron, x, 0.09, z, 8); K.B(dx ? 0.9 : 0.09, 0.09, dz ? 0.9 : 0.09, iron, x + dx * 0.4, 3.55, z + dz * 0.4); K.G(0.36, 0.44, 0.36, 0xFFE2A0, x + dx * 0.8, 3.25, z + dz * 0.8); K.B(0.46, 0.07, 0.46, iron, x + dx * 0.8, 3.51, z + dz * 0.8); };
  { const gaps = [-100, -150], ends = [XB, ...gaps.flatMap((g) => [g + 2.2, g - 2.2]), -LX + 0.2]; for (let k = 0; k < ends.length; k += 2) rail(ends[k + 1], ends[k], LZ + 0.35, false);   /* the gaps are the ways down to the sand */
    K.B(SL, 0.18, 0.24, woodDark, (XB - LX + 0.6) / 2, 0.1, LZ - IN); for (let x = XB - 6; x > -LX + 8; x -= 21) { lampAt(x, LZ - IN + 0.5, 0, 1); item(() => STREET_MODELS.bench(K), x - 10.5, 0.09, LZ - IN + 1.1, 0, 1.3); } }
  { const gaps = [100, 150], ends = [ZB, ...gaps.flatMap((g) => [g - 2.2, g + 2.2]), LZ + 0.35]; for (let k = 0; k < ends.length; k += 2) rail(ends[k], ends[k + 1], -LX - 0.35, true);
    K.B(0.24, 0.18, WL, woodDark, -LX + IN, 0.1, ZB + WL / 2); for (let z = ZB + 6; z < LZ - IN - 4; z += 21) { lampAt(-LX + IN - 0.5, z, -1, 0); item(() => STREET_MODELS.bench(K), -LX + IN - 1.1, 0.09, z + 10.5, -Math.PI / 2, 1.3); } }

  /* ---- the two small islands and the bridges to them */
  const [marina, park] = ISLES, stone = 0xB9B2A2, blue = 0x2F6FD6;
  /* a low arched bridge from (x0, z0) to (x1, z1): a deck that rises to the middle, with a kerb and a rail each side and a line down
     it, on three pairs of piers, and a lamp at each end */
  const span = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len, turn = Math.atan2(dx, dz), N = 14, Wd = 12, seg = len / N, rise = (t) => 0.3 + 2.4 * Math.sin(Math.PI * t);
    for (let k = 0; k < N; k++) { const tm = (k + 0.5) / N; K.at(x0 + dx * len * tm, rise(tm), z0 + dz * len * tm, turn, 1, -Math.atan2(rise((k + 1) / N) - rise(k / N), seg));
      K.B(Wd, 0.5, seg + 0.25, 0x4A4D54, 0, -0.25, 0); K.B(0.16, 0.02, seg * 0.55, 0xE8B93A, 0, 0.011, 0);
      [-1, 1].forEach((sd) => { const e = sd * (Wd / 2 - 0.25); K.B(0.5, 0.75, seg + 0.25, 0xD9D3C7, e, 0, 0); K.B(0.12, 1, 0.12, white, e, 0.85, 0); K.B(0.1, 0.1, seg + 0.25, white, e, 1.35, 0); K.B(0.07, 0.07, seg + 0.25, white, e, 0.9, 0); }); }
    K.at();
    [0.25, 0.5, 0.75].forEach((t) => [-1, 1].forEach((sd) => K.Cb(0.7, 0.85, rise(t) + 3.2, stone, x0 + dx * len * t + dz * sd * 3.6, -3.4, z0 + dz * len * t - dx * sd * 3.6, 10)));
    [[x0, z0], [x1, z1]].forEach(([x, z]) => [-1, 1].forEach((sd) => lampAt(x + dz * sd * 7, z - dx * sd * 7, 0, 0))); };
  /* a stretch of road from the edge of the city to the foot of a bridge */
  const stub = (w, d, x, y, z) => { const g = new THREE.PlaneGeometry(w, d); tileUV(g, w / 14, d / 14); const m = dual(new THREE.Mesh(g, roadMats.day), roadMats.day, roadMats.night); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); notBp.push(m); };
  { const land = isleAt(marina, Math.PI / 2, 0.44); span(marina.x, -LZ + 3, marina.x, land.z); stub(18, LZ - 3 - EZ, marina.x, 0.1, -(EZ + LZ - 3) / 2); }
  { const land = isleAt(park, Math.PI, 0.44); span(LX - 3, park.z, land.x, park.z); stub(LX - 3 - EX, 18, (EX + LX - 3) / 2, 0.05, park.z); }
  /* the marina: a harbour office, crates, two jetties out from the far shore, rowing boats and two yachts moored at them */
  { const T = ISLE_TOP; K.at(marina.x - 9, T, marina.z - 3, 0.3); K.Bb(6, 3, 4.6, white, 0, 0, 0); K.Bb(6.3, 0.35, 4.9, blue, 0, 3, 0); K.Co(3.6, 1.5, blue, 0, 4.1, 0, 4).rotation.y = Math.PI / 4; K.B(1.1, 1.9, 0.08, 0x2A3A4A, -1.4, 0.95, 2.32); K.B(1.6, 1, 0.08, 0x9FD8F2, 1.3, 1.9, 2.32); K.B(3.2, 0.6, 0.08, blue, 0, 3.65, 2.5); K.at();
    [[7, 4, 1.1], [8.3, 4.6, 0.8], [7.6, 4.2, 0.7]].forEach(([x, z, w], k) => K.Bb(w, w, w, k % 2 ? woodDark : wood, marina.x + x, T + (k === 2 ? 1.1 : 0), marina.z + z));
    item(() => STREET_MODELS.bench(K), marina.x + 3, T, marina.z + 9, Math.PI, 1.3); lampAt(marina.x - 2, marina.z - 9, 0, -1); lampAt(marina.x + 11, marina.z - 4, 0, -1);
    [-7, 9].forEach((ox, j) => { const z0 = isleAt(marina, -Math.PI / 2, 0.6).z, L = 30; K.B(3, 0.25, L, wood, marina.x + ox, -0.5, z0 - L / 2 + 3); K.B(3, 0.25, 6, wood, marina.x + ox, -0.05, z0 + 3.5).rotation.x = 0.16;
      for (let k = 0; k < 5; k++) [-1.3, 1.3].forEach((e) => K.Cb(0.16, 0.16, 3, woodDark, marina.x + ox + e, -3, z0 - 2 - k * 6, 6));
      [[-3.3, -9, 0.1], [3.4, -17, 3.2], [-3.3, -24, -0.1]].forEach(([e, dz, turn]) => item(boat, marina.x + ox + e, SEA_Y - 0.35, z0 + dz, turn));
      const yacht = makeSailboat(j ? 0xFFD24A : 0x4DB6FF); yacht.position.set(marina.x + ox + (j ? 6 : -6), 0, z0 - 30); yacht.rotation.y = j ? 0.3 : -0.2; }); }
  /* the park: a round path, a pavilion in the middle, benches, flower beds and lamps */
  { const T = ISLE_TOP; K.Geo(new THREE.RingGeometry(9.4, 11, 40).rotateX(-Math.PI / 2), 0xD9D3C7, park.x, T + 0.03, park.z); K.Geo(new THREE.CircleGeometry(4.6, 24).rotateX(-Math.PI / 2), 0xCFC6B4, park.x, T + 0.04, park.z);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; K.Cb(0.16, 0.16, 3, white, park.x + Math.cos(a) * 3.6, T, park.z + Math.sin(a) * 3.6, 8); }
    K.Co(4.9, 1.7, 0xC2573F, park.x, T + 3.85, park.z, 6); K.Cb(4.3, 4.3, 0.18, white, park.x, T + 2.9, park.z, 6); dot(K, 0.22, 0xE8B93A, park.x, T + 4.85, park.z);
    [0.5, 2.1, 4.2].forEach((a) => item(() => STREET_MODELS.bench(K), park.x + Math.cos(a) * 12.4, T, park.z + Math.sin(a) * 12.4, Math.atan2(-Math.cos(a), -Math.sin(a)), 1.3));
    [1.3, 5.2].forEach((a) => item(() => STREET_MODELS.flowerBed(K), park.x + Math.cos(a) * 7.2, T, park.z + Math.sin(a) * 7.2, -a));
    [0, 2.6, 3.9].forEach((a) => lampAt(park.x + Math.cos(a) * 12.6, park.z + Math.sin(a) * 12.6, 0, 0)); }

  const m = dual(new THREE.Mesh(bakedGeo(K.solid, true), propMat.day), propMat.day, propMat.night); m.castShadow = true; m.receiveShadow = true; scene.add(m); notBp.push(m);
  Object.keys(K.glow).forEach((col) => { const mats = gm(+col), gl = dual(new THREE.Mesh(bakedGeo(K.glow[col], false), mats.day), mats.day, mats.night); scene.add(gl); notBp.push(gl); });
}

/* sky life (day): soft drifting clouds, birds, and a plane towing a banner */
const clouds = new THREE.Group(); scene.add(clouds); dayOnly.push(clouds);
const cloudDrift = [], birds = [];
{
  const pc = document.createElement("canvas"); pc.width = pc.height = 128; const px = pc.getContext("2d"), gr = px.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.85)"); gr.addColorStop(0.7, "rgba(255,255,255,.3)"); gr.addColorStop(1, "rgba(255,255,255,0)"); px.fillStyle = gr; px.fillRect(0, 0, 128, 128);
  /* Each cloud is many soft puffs, painted once onto its own picture and shown as a single sprite. As separate sprites they were a
     draw call apiece, several hundred in all, each blended over the last: a heavy load for a phone, and from the city the clouds are
     far enough away that one flat picture looks the same */
  const tint = ["#FFFFFF", "#E9EEF5", "#B9C4D6"].map((col) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.fillStyle = col; x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = "destination-in"; x.drawImage(pc, 0, 0); return c; });
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, NC = LOWPOWER ? 8 : 16, PX = LOWPOWER ? 3 : 5;   /* PX: picture pixels to one unit of cloud */
  for (let k = 0; k < NC; k++) { const g = new THREE.Group(), L = 24 + rnd() * 30, n = Math.round(L * (LOWPOWER ? 0.45 : 0.7)), puffs = [];
    for (let q = 0; q < n; q++) { const u = rnd() * 2 - 1, edge = 1 - u * u, y = rnd() * rnd() * 15 * edge, base = rnd() < 0.3, kind = base ? 2 : y > 4 ? 0 : 1, sc = (14 + rnd() * 14) * (0.55 + edge * 0.6); puffs.push({ kind, w: sc * 1.25, h: sc, x: u * L, y: base ? -1.5 - rnd() * 1.5 : y, z: (rnd() - 0.5) * 12 }); }
    puffs.sort((p1, p2) => p1.z - p2.z);   /* furthest first, as separate sprites would have been drawn */
    const x0 = Math.min(...puffs.map((f) => f.x - f.w / 2)), x1 = Math.max(...puffs.map((f) => f.x + f.w / 2)), y0 = Math.min(...puffs.map((f) => f.y - f.h / 2)), y1 = Math.max(...puffs.map((f) => f.y + f.h / 2));
    const cv = document.createElement("canvas"); cv.width = Math.ceil((x1 - x0) * PX); cv.height = Math.ceil((y1 - y0) * PX); const cx = cv.getContext("2d");
    puffs.forEach((f) => { cx.globalAlpha = 0.95 - f.kind * 0.05; cx.drawImage(tint[f.kind], (f.x - f.w / 2 - x0) * PX, (y1 - f.y - f.h / 2) * PX, f.w * PX, f.h * PX); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false })); sp.scale.set(x1 - x0, y1 - y0, 1); sp.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); g.add(sp);
    /* clouds circle the city on a wide ring, so one never drifts through the Spectate camera */
    const a = k / NC * Math.PI * 2 + rnd() * 0.3, r = (250 + rnd() * 170) * SCALE; g.position.set(Math.cos(a) * r, 105 + rnd() * 45, Math.sin(a) * r); clouds.add(g); cloudDrift.push({ g, a, r, sp: 0.004 + rnd() * 0.005 }); }
  const bm = new THREE.MeshBasicMaterial({ color: 0x20242C, side: THREE.DoubleSide }), wg = new THREE.PlaneGeometry(1.3, 0.38); wg.translate(0.65, 0, 0);
  for (let k = 0; k < (LOWPOWER ? 6 : 16); k++) { const g = new THREE.Group(), a = new THREE.Mesh(wg, bm), b = new THREE.Mesh(wg, bm); a.rotation.x = b.rotation.x = -Math.PI / 2; b.scale.x = -1; g.add(a, b); clouds.add(g);
    birds.push({ g, a, b, cx: (rnd() - 0.5) * 140, cz: (rnd() - 0.5) * 140, r: 20 + rnd() * 30, y: 62 + rnd() * 24, ph: rnd() * 6.3, sp: 0.2 + rnd() * 0.15 }); }
}
const skyPlane = new THREE.Group(); clouds.add(skyPlane);
let skyProp = null, skyBanner = null;
{
  /* the plane: a single-engine high-wing tourer about 18 long, flying toward -x, so the banner it tows reads from the plane outward for
     anyone looking north. One merged mesh, plus a propeller that turns */
  const K = shapeKit(), S = 1.6, white = 0xF4F4F2, red = 0xC94F43, dark = 0x23262D;
  const foil = (chord, thick, span) => new THREE.CylinderGeometry(1, 1, span, 12).rotateX(Math.PI / 2).scale(chord / 2, thick / 2, 1);   /* a wing: an oval section, `span` long */
  K.at(0, 0, 0, 0, S);
  K.Geo(new THREE.LatheGeometry([[0, 5.3], [0.5, 5.05], [0.92, 4.3], [1.15, 3], [1.2, 1.4], [1.1, 0], [0.85, -2], [0.5, -4], [0.22, -5.6], [0, -5.8]].map(([rad, y]) => new THREE.Vector2(rad, y)), 16).rotateZ(-Math.PI / 2), white, 0, 0, 0)
    .userData.paint = (c, x, y) => { if (x > 4.25 * S || Math.abs(y - 0.05 * S) < 0.2 * S) c.set(red); };   /* a red nose and a red stripe along the side */
  K.Geo(new THREE.SphereGeometry(1, 12, 8).scale(1.7, 0.72, 0.86), 0x27445E, 1.3, 0.92, 0);   /* the canopy */
  K.Geo(foil(2.2, 0.26, 13.4), white, 1.1, 1.32, 0); [-1, 1].forEach((sd) => { K.Geo(foil(2.2, 0.27, 1.5), red, 1.1, 1.32, sd * 6); K.B(0.1, 2.4, 0.16, white, 1.2, 0.45, sd * 1.85).rotation.x = sd * 0.78; });   /* the wing, its red tips and its struts */
  K.Geo(foil(1.2, 0.16, 4.8), white, -5, 0.15, 0); K.Geo(new THREE.CylinderGeometry(0.42, 1, 1.9, 12).scale(0.85, 1, 0.08), red, -5.05, 1.15, 0).rotation.z = 0.22;   /* the tailplane, and a fin that narrows toward its top */
  K.Cy(0.62, 0.9, 0.5, dark, 5.05, 0, 0, 14).rotation.z = -Math.PI / 2; K.Co(0.34, 0.75, red, 5.6, 0, 0, 12).rotation.z = -Math.PI / 2;   /* the engine cowl and the spinner */
  [-1, 1].forEach((sd) => { K.B(0.12, 1.3, 0.12, white, 1.7, -1.3, sd * 1.05).rotation.x = sd * 0.35; K.Cy(0.42, 0.42, 0.26, dark, 1.7, -1.95, sd * 1.35, 12).rotation.x = Math.PI / 2; });   /* the wheels */
  K.Cy(0.2, 0.2, 0.14, dark, -5.2, -0.62, 0, 8).rotation.x = Math.PI / 2; K.at();
  const craft = new THREE.Group(); craft.rotation.y = Math.PI; skyPlane.add(craft);   /* the model's nose points along +x; turned round, it flies toward -x */
  craft.add(new THREE.Mesh(bakedGeo(K.solid, true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })));
  skyProp = new THREE.Group(); skyProp.position.x = 5.9 * S; craft.add(skyProp);
  skyProp.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.8 * S, 0.5), new THREE.MeshStandardMaterial({ color: dark })));
  { const blur = new THREE.Mesh(new THREE.CircleGeometry(1.95 * S, 24), new THREE.MeshBasicMaterial({ color: 0xE8EAEE, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); blur.rotation.y = Math.PI / 2; skyProp.add(blur); }
  /* the banner: a long sheet that ripples, hung from a pole on a bridle at the end of a tow line */
  const BW = 46, BH = 7.5, LEAD = 27, redMat = new THREE.MeshStandardMaterial({ color: red }), mk = (geo, x, y, z) => { const m = new THREE.Mesh(geo, redMat); m.position.set(x, y, z); skyPlane.add(m); return m; };
  const bc = document.createElement("canvas"); bc.width = 2048; bc.height = 334;
  const drawBanner = () => { const x = bc.getContext("2d"); x.fillStyle = "#FFD24A"; x.fillRect(0, 0, 2048, 334); x.fillStyle = "#14213D"; x.fillRect(0, 0, 2048, 22); x.fillRect(0, 312, 2048, 22); x.fillRect(0, 0, 22, 334); x.fillRect(2026, 0, 22, 334);
    x.textAlign = "center"; x.textBaseline = "middle"; x.font = "168px 'Russo One', Rajdhani, sans-serif"; x.fillText(SHORT.toUpperCase() + "  ·  GAME DEVELOPER", 1024, 150, 1900);
    x.font = "62px 'Russo One', Rajdhani, sans-serif"; x.fillText("UNITY   ·   UNREAL ENGINE", 1024, 264, 1900); };
  drawBanner(); const bt = new THREE.CanvasTexture(bc); bt.anisotropy = 4; fontsReady.then(() => { drawBanner(); bt.needsUpdate = true; });
  skyBanner = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH, 46, 1), new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide })); skyBanner.position.set(LEAD + BW / 2, -1, 0); skyPlane.add(skyBanner);
  mk(new THREE.BoxGeometry(0.14, BH + 0.7, 0.14), LEAD, -1, 0); mk(new THREE.BoxGeometry(LEAD - 6 - 5.8 * S, 0.07, 0.07), (LEAD - 6 + 5.8 * S) / 2, -0.6, 0);   /* the pole and the tow line */
  [-1, 1].forEach((sd) => { mk(new THREE.BoxGeometry(Math.hypot(6, BH / 2), 0.06, 0.06), LEAD - 3, -1 + sd * BH / 4 + 0.2 * (sd < 0 ? 1 : 1) - 0.2, 0).rotation.z = sd * Math.atan2(BH / 2 - 0.4, 6); });   /* the bridle */
  skyPlane.position.set(EXTENT + 60, 80, -30);
}
function stepSky(dt, now) {
  if (reduceMotion) return; const tt = now / 1000;
  { const on = Math.floor(tt * 2.5) % 2; marqueeMats[0].color.setHex(on ? 0xFFF3B0 : 0x8A6A1E); marqueeMats[1].color.setHex(on ? 0x8A6A1E : 0xFFF3B0); }   /* the billboards' marquee bulbs blink in turn */
  cloudDrift.forEach((o) => { o.a += o.sp * dt; o.g.position.x = Math.cos(o.a) * o.r; o.g.position.z = Math.sin(o.a) * o.r; });
  birds.forEach((b) => { const a = tt * b.sp + b.ph; b.g.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(a * 2.3) * 2, b.cz + Math.sin(a) * b.r); b.g.rotation.y = -a - Math.PI / 2; const w = Math.sin(tt * 9 + b.ph) * 0.7; b.a.rotation.y = w; b.b.rotation.y = -w; });
  skyPlane.position.x -= 12 * dt; if (skyPlane.position.x < -EXTENT - 120) skyPlane.position.x = EXTENT + 80; skyPlane.position.y = 80 + Math.sin(tt * 0.6) * 1.4;
  if (skyProp) skyProp.rotation.x += dt * 34;
  if (skyBanner) { const bp = skyBanner.geometry.attributes.position; for (let k = 0; k < bp.count; k++) { const u = (bp.getX(k) + 23) / 46; bp.setZ(k, Math.sin(u * 10 - tt * 5) * 0.95 * Math.pow(u, 0.7)); } bp.needsUpdate = true; }   /* the banner ripples, more toward its free end */
  fortFlags.forEach((f, k) => { f.rotation.y = Math.sin(tt * 3 + k) * 0.35; });
  themeTicks.forEach((f) => f(tt));
}

/* the player's ship: a compact scout craft that hovers, so it looks right going forwards, backwards, up and down, and turning on the spot.
   Its nose points along +z (the canopy and two headlights are at that end, red tail lights at the other); it banks on body.rotation.z and pitches on body.rotation.x.
   The thrusters fire for what it is doing: the rear pair to go forward, the front pair to brake and reverse, side jets to turn, the four below to hover and climb */
const car = new THREE.Group(); scene.add(car);
const body = new THREE.Group(); car.add(body);
const shellMat = new THREE.MeshStandardMaterial({ color: 0xE8ECF2, metalness: 0.6, roughness: 0.3 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1A2030, metalness: 0.5, roughness: 0.4 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0xFFD24A, metalness: 0.3, roughness: 0.4 });
const glowBlue = new THREE.MeshBasicMaterial({ color: 0x6FE3FF });
function shipMesh(geos, mat, shadow = true) { const m = new THREE.Mesh(mergeGeos(geos), mat); m.castShadow = shadow; body.add(m); return m; }
/* a shape turned (about x, then y) and moved into place */
const placed = (g, x, y, z, ax = 0, ay = 0) => { if (ax) g.rotateX(ax); if (ay) g.rotateY(ay); g.translate(x, y, z); return g; };
/* a ball stretched into a hull: narrower and lower toward the nose, a little lower at the tail */
function hullGeo(rx, ry, rz, y) {
  const g = new THREE.SphereGeometry(1, 28, 16), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const t = p.getZ(k), nose = t > 0 ? t * t : 0, tail = t < 0 ? t * t : 0; p.setXYZ(k, p.getX(k) * rx * (1 - 0.45 * nose), p.getY(k) * ry * (1 - 0.3 * nose - 0.15 * tail) + y, t * rz); }
  g.computeVertexNormals(); return g;
}
const SIDES = [-1, 1], POD_X = 2.75;   /* an engine pod on each side, with a nozzle at both ends */
/* white: the hull and the stubs that hold the pods */
shipMesh([hullGeo(2.5, 0.8, 3.1, 0.2), ...SIDES.map((sd) => placed(new THREE.BoxGeometry(1.1, 0.26, 1.5), sd * 2.15, 0.1, -0.2))], shellMat);
/* dark: a rim round the hull, the pods, the lift thruster cups and the skids */
shipMesh([hullGeo(2.64, 0.2, 3.22, 0.2), ...SIDES.flatMap((sd) => [placed(new THREE.CylinderGeometry(0.5, 0.5, 3.4, 14), sd * POD_X, 0.1, -0.2, Math.PI / 2),
  placed(new THREE.BoxGeometry(0.18, 0.12, 2.6), sd * 1.1, -0.86, 0), placed(new THREE.BoxGeometry(0.1, 0.4, 0.1), sd * 1.1, -0.66, 0.9), placed(new THREE.BoxGeometry(0.1, 0.4, 0.1), sd * 1.1, -0.66, -0.9),
  placed(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), sd * 1.3, -0.4, 1.5), placed(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), sd * 1.3, -0.4, -1.5)])], darkMat);
/* the site's yellow: a band at each end of the pods, a bar across the nose and a stripe down the back */
shipMesh([...SIDES.flatMap((sd) => [placed(new THREE.CylinderGeometry(0.54, 0.54, 0.35, 14), sd * POD_X, 0.1, 1.05, Math.PI / 2), placed(new THREE.CylinderGeometry(0.54, 0.54, 0.35, 14), sd * POD_X, 0.1, -1.45, Math.PI / 2)]),
  placed(new THREE.BoxGeometry(1.2, 0.07, 0.24), 0, 0.68, 2.25), placed(new THREE.BoxGeometry(0.24, 0.07, 1.6), 0, 0.95, -1.2)], accentMat);
const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ color: 0x223a5e, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.85 }));
canopy.scale.set(1, 0.52, 1.35); canopy.position.set(0, 0.72, 0.85); body.add(canopy);
/* lit: the nozzles (rear, front, below), the headlights, and the red tail lights */
shipMesh(SIDES.flatMap((sd) => [placed(new THREE.CircleGeometry(0.38, 14), sd * POD_X, 0.1, -1.91, 0, Math.PI), placed(new THREE.CircleGeometry(0.28, 12), sd * POD_X, 0.1, 1.51),
  placed(new THREE.SphereGeometry(0.15, 8, 6), sd * 0.4, 0.2, 2.86), placed(new THREE.CircleGeometry(0.42, 14), sd * 1.3, -0.56, 1.5, Math.PI / 2), placed(new THREE.CircleGeometry(0.42, 14), sd * 1.3, -0.56, -1.5, Math.PI / 2)]), glowBlue, false);
shipMesh(SIDES.map((sd) => placed(new THREE.BoxGeometry(0.5, 0.14, 0.12), sd * 0.5, 0.25, -2.95)), new THREE.MeshBasicMaterial({ color: 0xFF4D4D }), false);
/* thruster flames: each a cone that grows from its nozzle along `dir`, and disappears when it is not firing */
const flameMat = new THREE.MeshBasicMaterial({ color: 0x6FE3FF, transparent: true, opacity: 0.55, depthWrite: false });
function thruster(x, y, z, dx, dy, dz, r) { const dir = new THREE.Vector3(dx, dy, dz), m = new THREE.Mesh(new THREE.ConeGeometry(r, 1.6, 10, 1, true), flameMat); m.quaternion.setFromUnitVectors(UP, dir); m.visible = false; body.add(m); return { m, at: new THREE.Vector3(x, y, z), dir }; }
function setFlame(f, s) { f.m.visible = s > 0.06; if (!f.m.visible) return; f.m.scale.set(1, s, 1); f.m.position.copy(f.at).addScaledVector(f.dir, 0.8 * s); }
const thrust = {
  rear: SIDES.map((sd) => thruster(sd * POD_X, 0.1, -1.93, 0, 0, -1, 0.34)), front: SIDES.map((sd) => thruster(sd * POD_X, 0.1, 1.53, 0, 0, 1, 0.24)),
  down: [[-1.3, 1.5], [1.3, 1.5], [-1.3, -1.5], [1.3, -1.5]].map(([x, z]) => thruster(x, -0.58, z, 0, -1, 0, 0.3)),
  left: [thruster(-3.26, 0.1, 1, -1, 0, 0, 0.17), thruster(3.26, 0.1, -1.4, 1, 0, 0, 0.17)],    /* turning left: one pushes the nose over, the other the tail */
  right: [thruster(3.26, 0.1, 1, 1, 0, 0, 0.17), thruster(-3.26, 0.1, -1.4, -1, 0, 0, 0.17)],
};
const under = new THREE.Mesh(new THREE.CircleGeometry(2.8, 24), new THREE.MeshBasicMaterial({ color: 0x6FE3FF, transparent: true, opacity: 0.25 })); under.rotation.x = -Math.PI / 2; under.position.y = 0.06; car.add(under);
const carLight = new THREE.PointLight(0x6FE3FF, 1.2, 16); carLight.position.y = 1.5; car.add(carLight);
const state = { x: plazaC.x, z: plazaC.z + 42, h: Math.PI, v: 0 };   /* back from the welcome sign, so that the opening shot holds the sign and the billboards beyond it */

/* traffic: small cars looping two ring roads in both directions */
/* ---------- street life: the city presented the way an open-world game presents one ----------
   Cars keep to their lane, queue behind each other and obey the traffic lights. People wait at the kerb and cross on the zebra.
   Kerbs carry parked cars and street lamps. Everything repeated is instanced, so it adds only a handful of draw calls. */
const XL = Array.from({ length: NX + 1 }, (_, k) => (k - NX / 2) * PITCH), ZL = Array.from({ length: NZ + 1 }, (_, k) => (k - NZ / 2) * PITCH);
const LANE = 3.6, CORNER = 5, STOP = 13.5, ARC = Math.PI * CORNER / 2;   /* STOP: how far before a crossing street's centre line a car's nose waits, just short of the zebra */
/* the axis with a green light at junction (i, j); "" while the lights change */
function greenAxis(i, j, tt) { const ph = (tt + ((i * 3 + j * 5) % 4) * 4) % 16; return ph < 6.5 ? "x" : ph < 8 ? "" : ph < 14.5 ? "z" : ""; }

/* a vehicle is five meshes that share their geometry with every other vehicle of its kind: paint, cabin, wheels, headlights, tail lights */
function vehicleKit(L, W, bh, cl, ch, cz, wz) {
  const box = (w, h, d, x, y, z) => bake(new THREE.BoxGeometry(w, h, d), x, y, z), wheel = (x, z) => { const g = new THREE.CylinderGeometry(0.46, 0.46, 0.42, 14); g.rotateZ(Math.PI / 2); return bake(g, x, 0.46, z); }, by = 0.4 + bh / 2;
  return { len: L, paint: mergeGeos([box(W, bh, L, 0, by, 0), box(W - 0.24, 0.12, cl - 0.3, 0, 0.46 + bh + ch, cz)]), cab: box(W - 0.3, ch, cl, 0, 0.4 + bh + ch / 2, cz),
    wheels: mergeGeos([wheel(-W / 2, wz), wheel(W / 2, wz), wheel(-W / 2, -wz), wheel(W / 2, -wz)]),
    head: mergeGeos([box(0.5, 0.22, 0.06, -W / 2 + 0.4, by + 0.1, L / 2 + 0.01), box(0.5, 0.22, 0.06, W / 2 - 0.4, by + 0.1, L / 2 + 0.01)]),
    tail: mergeGeos([box(0.5, 0.22, 0.06, -W / 2 + 0.4, by + 0.1, -L / 2 - 0.01), box(0.5, 0.22, 0.06, W / 2 - 0.4, by + 0.1, -L / 2 - 0.01)]) };
}
const KITS = { car: vehicleKit(4.6, 2.2, 0.8, 2.3, 0.72, -0.25, 1.5), van: vehicleKit(5.2, 2.3, 1.0, 3.5, 1.05, -0.6, 1.7), bus: vehicleKit(10, 2.6, 1.2, 9.4, 1.3, 0, 3.4) };
const carMats = { body: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.35 }), lamps: new THREE.MeshBasicMaterial({ vertexColors: true }), glass: new THREE.MeshStandardMaterial({ color: 0x1D2633, metalness: 0.6, roughness: 0.15 }), wheel: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 }), head: new THREE.MeshBasicMaterial({ color: 0xFFF4D6 }), tail: new THREE.MeshBasicMaterial({ color: 0xFF3B3B }), taxi: new THREE.MeshBasicMaterial({ color: 0xFFE9A8 }) };
const CAR_COLS = [0xD94141, 0xF2F2F2, 0x2F6FD6, 0x26282E, 0x3BAA6B, 0x7D8A94, 0x8E5BD9, 0xE8E0C8];
const taxiSign = new THREE.BoxGeometry(0.8, 0.26, 0.36); taxiSign.translate(0, 2.2, -0.25);
function makeCar(color, type = "car", taxi = false) {
  const g = new THREE.Group(), K = KITS[type];
  /* two meshes a vehicle, coloured by their corners: the body (paint, cabin, wheels) and the lamps. As five meshes each, the moving
     traffic alone was up to a hundred and fifty draw calls */
  const tint = (geo, hex) => { const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } const out = geo.clone(); out.setAttribute("color", new THREE.BufferAttribute(a, 3)); return out; };
  const body = new THREE.Mesh(mergeGeos([tint(K.paint, color), tint(K.cab, 0x1D2633), tint(K.wheels, 0x111214)]), carMats.body); body.castShadow = true; g.add(body);
  g.add(new THREE.Mesh(mergeGeos([tint(K.head, 0xFFF4D6), tint(K.tail, 0xFF3B3B)].concat(taxi ? [tint(taxiSign, 0xFFE9A8)] : [])), carMats.lamps));
  return g;
}
/* a lane around the rectangle of streets XL[a]..XL[b] by ZL[c]..ZL[d]: dir 1 keeps the inner lanes, -1 the outer ones, so traffic drives on the right.
   Corners are rounded. `stops` lists where a car must wait when its light is red, as a distance along the lane. */
function lanePath(a, b, c, d, dir) {
  const o = dir > 0 ? LANE : -LANE, x0 = XL[a] + o, x1 = XL[b] - o, z0 = ZL[c] + o, z1 = ZL[d] - o;
  const pts = dir > 0 ? [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] : [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], legs = [], stops = []; let D = 0;
  for (let k = 0; k < 4; k++) {
    const p = pts[k], q = pts[(k + 1) % 4], ax = p[0] !== q[0] ? 0 : 1, sg = Math.sign(q[ax] - p[ax]), len = Math.abs(q[ax] - p[ax]);
    legs.push({ p, q, ax, sg, len, D });
    const road = ax ? XL.findIndex((v) => Math.abs(v - p[0]) < LANE + 0.1) : ZL.findIndex((v) => Math.abs(v - p[1]) < LANE + 0.1);
    (ax ? ZL : XL).forEach((L, n) => { const s = sg * (L - sg * STOP - p[ax]); if (s > CORNER + 1 && s < len - CORNER) stops.push({ D: D + s - CORNER, i: ax ? road : n, j: ax ? n : road, axis: ax ? "z" : "x" }); });
    D += len - 2 * CORNER + ARC;
  }
  return { legs, stops, P: D };
}
function laneAt(path, d, out) {
  for (let k = 3; k >= 0; k--) {
    const L = path.legs[k]; if (d < L.D) continue;
    const s = d - L.D, st = L.len - 2 * CORNER, N = path.legs[(k + 1) % 4], ux = L.ax ? 0 : L.sg, uz = L.ax ? L.sg : 0, vx = N.ax ? 0 : N.sg, vz = N.ax ? N.sg : 0;
    if (s <= st) { out.x = L.p[0] + ux * (CORNER + s); out.z = L.p[1] + uz * (CORNER + s); out.hx = ux; out.hz = uz; }
    else { const u = Math.min(1, (s - st) / ARC) * Math.PI / 2, cx = L.q[0] - ux * CORNER + vx * CORNER, cz = L.q[1] - uz * CORNER + vz * CORNER, sn = Math.sin(u), cs = Math.cos(u);
      out.x = cx + (ux * sn - vx * cs) * CORNER; out.z = cz + (uz * sn - vz * cs) * CORNER; out.hx = ux * cs + vx * sn; out.hz = uz * cs + vz * sn; }
    return;
  }
}
const npcs = [];
{
  const paths = [];
  [[0, NX, 0, NZ], [1, NX - 1, 1, NZ - 1], [2, NX - 2, 2, NZ - 2], [0, 2, 0, 2], [NX - 2, NX, NZ - 2, NZ], [0, 2, NZ - 2, NZ], [NX - 2, NX, 0, 2], [1, NX - 1, 2, NZ - 2], [2, NX - 2, 1, NZ - 1]]
    .forEach(([a, b, c, d]) => { if (a < b && c < d) [1, -1].forEach((dir) => paths.push(lanePath(a, b, c, d, dir))); });
  for (let k = 0, N = LOWPOWER ? 12 : 30; k < N; k++) {
    const path = paths[(k * 7) % paths.length], type = k % 10 === 4 ? "bus" : k % 5 === 2 ? "van" : "car", taxi = type === "car" && k % 4 === 1;
    const m = makeCar(taxi ? 0xF4B81C : type === "bus" ? 0xC8402F : CAR_COLS[k % CAR_COLS.length], type, taxi); scene.add(m);
    const c = { m, path, d: (k * 53.3) % path.P, v: 8, vmax: (type === "bus" ? 9 : 11) + (k % 4), len: KITS[type].len, x: 0, z: 0, hx: 0, hz: 1 }; laneAt(path, c.d, c); npcs.push(c);
  }
}
/* kerbside detail, all instanced */
const streetBits = new THREE.Group(); scene.add(streetBits); notBp.push(streetBits);
const sigCols = { go: new THREE.Color(0x35E07A), wait: new THREE.Color(0xFFC83D), stop: new THREE.Color(0xFF4136) }, sigState = [];
let sigLamps, sigTick = 0;
{
  const I = new THREE.Object3D(), put = (mesh, n, x, y, z, ry = 0) => { I.position.set(x, y, z); I.rotation.set(0, ry, 0); I.updateMatrix(); mesh.setMatrixAt(n, I.matrix); };
  const nJ = (NX + 1) * (NZ + 1); let n = 0, q = 0;
  /* zebra crossings: seven bars on each of the four arms of every junction */
  const zebraMats = { day: new THREE.MeshBasicMaterial({ color: 0xF4F1E8 }), night: new THREE.MeshBasicMaterial({ color: 0x55668F }) }, zebra = dual(new THREE.InstancedMesh(new THREE.BoxGeometry(3, 0.02, 1.3), zebraMats.day, nJ * 28), zebraMats.day, zebraMats.night);
  XL.forEach((X) => ZL.forEach((Z) => { for (let b = 0; b < 7; b++) { const o = (b - 3) * 2.5; put(zebra, n++, X - 11.5, 0.115, Z + o); put(zebra, n++, X + 11.5, 0.115, Z + o); put(zebra, n++, X + o, 0.135, Z - 11.5, Math.PI / 2); put(zebra, n++, X + o, 0.135, Z + 11.5, Math.PI / 2); } }));
  /* traffic lights: a pole on two opposite corners of each junction, with one lamp facing each street */
  const poles = dual(new THREE.InstancedMesh(mergeGeos([bake(new THREE.CylinderGeometry(0.16, 0.2, 6, 8), 0, 3, 0), bake(new THREE.BoxGeometry(0.75, 1.9, 0.75), 0, 6.3, 0)]), frameMats.day, nJ * 2), frameMats.day, frameMats.night); poles.castShadow = true;
  sigLamps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.46, 0.46), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }), nJ * 4); n = 0;
  XL.forEach((X, i) => ZL.forEach((Z, j) => { sigState.push({ i, j, s: null }); [[1, 1], [-1, -1]].forEach(([sx, sz]) => { const px = X + sx * 9.9, pz = Z + sz * 9.9; put(poles, n++, px, 0.3, pz); put(sigLamps, q++, px, 6.95, pz); put(sigLamps, q++, px, 6.25, pz, Math.PI / 2); }); }));
  for (let k = 0; k < nJ * 4; k++) sigLamps.setColorAt(k, sigCols.stop);
  /* street lamps: one on each side of every block, with a pool of light on the road at night */
  const nL = NX * NZ * 2, headMats = { day: new THREE.MeshStandardMaterial({ color: 0xE9E9E4 }), night: new THREE.MeshBasicMaterial({ color: 0xFFE9A8 }) };
  const lamps = dual(new THREE.InstancedMesh(mergeGeos([bake(new THREE.CylinderGeometry(0.13, 0.18, 7.2, 8), 0, 3.6, 0), bake(new THREE.BoxGeometry(2.4, 0.14, 0.14), 1.1, 7.2, 0)]), frameMats.day, nL), frameMats.day, frameMats.night); lamps.castShadow = true;
  const heads = dual(new THREE.InstancedMesh(bake(new THREE.BoxGeometry(1.0, 0.18, 0.5), 2.1, 7.1, 0), headMats.day, nL), headMats.day, headMats.night);
  const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(5.5, 20), new THREE.MeshBasicMaterial({ color: 0xFFD98A, transparent: true, opacity: 0.16, depthWrite: false }), nL); n = 0;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const c = lotCenter(i, j); [[1, 0], [-1, Math.PI]].forEach(([sx, ry]) => { put(lamps, n, c.x + sx * 18.7, 0.3, c.z - 9, ry); put(heads, n, c.x + sx * 18.7, 0.3, c.z - 9, ry); I.position.set(c.x + sx * 21, 0.22, c.z - 9); I.rotation.set(-Math.PI / 2, 0, 0); I.updateMatrix(); pools.setMatrixAt(n, I.matrix); n++; }); }
  scene.add(pools); nightOnly.push(pools);
  /* parked cars along the kerbs of the north-south streets, clear of the landing rings */
  const spots = []; let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  XL.forEach((X) => { for (let j = 0; j < NZ; j++) [-1, 1].forEach((side) => { const zc = (j - (NZ - 1) / 2) * PITCH; [-9, 4].forEach((dz) => { if (rnd() < (LOWPOWER ? 0.12 : 0.34)) spots.push([X + side * 7.5, zc + dz + rnd() * 3, side < 0 ? 0 : Math.PI]); }); }); });
  const K = KITS.car, pPaint = new THREE.InstancedMesh(K.paint, new THREE.MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.45, roughness: 0.35 }), spots.length), pCab = new THREE.InstancedMesh(K.cab, carMats.glass, spots.length), pWheel = new THREE.InstancedMesh(K.wheels, carMats.wheel, spots.length), pc = new THREE.Color();
  spots.forEach(([x, z, ry], k) => { [pPaint, pCab, pWheel].forEach((mesh) => put(mesh, k, x, 0, z, ry)); pPaint.setColorAt(k, pc.set(CAR_COLS[(k * 3) % CAR_COLS.length])); });
  pPaint.castShadow = true; pCab.castShadow = true;
  streetBits.add(zebra, poles, sigLamps, lamps, heads, pPaint, pCab, pWheel);
}
/* people who walk the length of a street and cross at the zebras, and pairs who stand and talk */
const crossers = [], standers = [];
{
  for (let k = 0, N = LOWPOWER ? 6 : 16; k < N; k++) {
    const alongZ = k % 2 === 0, lines = alongZ ? XL : ZL, cross = alongZ ? ZL : XL, n = 1 + (k * 3) % (lines.length - 2), lo = cross[0] + 9.6, hi = cross[cross.length - 1] - 9.6;
    crossers.push(Object.assign(makePed(k + 20), { alongZ, n, fixed: lines[n] + (k % 4 < 2 ? 1 : -1) * 10.6, s: lo + ((k * 0.37) % 1) * (hi - lo), dir: k % 3 ? 1 : -1, sp: 1.5 + (k % 4) * 0.25, lo, hi, ph: k }));
  }
  if (!LOWPOWER) [[0, 3], [2, 3], [4, 3], [1, 2], [3, 1], [1, 0]].forEach(([li, lj], k) => { const c = lotCenter(li, lj); [0, 1].forEach((h) => { const p = makePed(k * 2 + h + 40); p.g.position.set(c.x - 15 + h * 1.5, 0.3, c.z + 18.3); p.base = h ? -Math.PI / 2 : Math.PI / 2; p.ph = k + h * 2; standers.push(p); }); });
}
function stepStreet(dt, now) {
  const tt = now / 1000, A = 9, slow = reduceMotion ? 0.5 : 1;
  npcs.forEach((c) => {
    let lim = c.vmax, best = 1e9, cur = null; const P = c.path.P, half = c.len / 2;
    for (const s of c.path.stops) { let g = s.D - c.d; if (g < half - 1.5) g += P; if (g < best) { best = g; cur = s; } }   /* a car whose nose is past the line is committed and looks to the next one */
    if (cur && best < 30 && greenAxis(cur.i, cur.j, tt) !== cur.axis) lim = Math.min(lim, Math.sqrt(2 * A * Math.max(best - half, 0)));
    for (const o of npcs) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, al = dx * c.hx + dz * c.hz; if (al <= 0 || al > 22 || Math.abs(dx * c.hz - dz * c.hx) > 1.8 || o.hx * c.hx + o.hz * c.hz < 0.4) continue; lim = Math.min(lim, Math.sqrt(2 * A * Math.max(al - half - o.len / 2 - 1.6, 0))); }
    c.v += Math.max(-16 * dt, Math.min(5 * dt, lim - c.v)); if (c.v < 0) c.v = 0;
    c.d = (c.d + c.v * dt * slow) % P; laneAt(c.path, c.d, c); c.m.position.set(c.x, 0, c.z); c.m.rotation.y = Math.atan2(c.hx, c.hz);
  });
  if ((sigTick = (sigTick + 1) % 10) === 0) {
    let changed = false;
    sigState.forEach((J, n) => { const s = greenAxis(J.i, J.j, tt); if (s === J.s) return; J.s = s; changed = true;
      const cx = s === "x" ? sigCols.go : s === "" ? sigCols.wait : sigCols.stop, cz = s === "z" ? sigCols.go : s === "" ? sigCols.wait : sigCols.stop;
      sigLamps.setColorAt(n * 4, cx); sigLamps.setColorAt(n * 4 + 1, cz); sigLamps.setColorAt(n * 4 + 2, cx); sigLamps.setColorAt(n * 4 + 3, cz); });
    if (changed) sigLamps.instanceColor.needsUpdate = true;
  }
  crossers.forEach((p) => {
    const cross = p.alongZ ? ZL : XL; let wait = false, onRoad = false;
    for (let m = 1; m < cross.length - 1; m++) { const rel = (p.s - cross[m]) * p.dir; if (rel > -9.7 && rel < 9.3) { onRoad = rel > -9.2; if (!onRoad) wait = (p.alongZ ? greenAxis(p.n, m, tt) : greenAxis(m, p.n, tt)) !== (p.alongZ ? "z" : "x"); break; } }
    if (!wait) p.s += p.dir * p.sp * dt * slow;
    if (p.s > p.hi) { p.s = p.hi; p.dir = -1; } else if (p.s < p.lo) { p.s = p.lo; p.dir = 1; }
    if (p.alongZ) { p.g.position.set(p.fixed, onRoad ? 0.12 : 0.3, p.s); p.g.rotation.y = p.dir > 0 ? 0 : Math.PI; } else { p.g.position.set(p.s, onRoad ? 0.12 : 0.3, p.fixed); p.g.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    if (p.legs) { const a = wait || reduceMotion ? 0 : Math.sin(now / 150 + p.ph) * 0.55; p.legs[0].rotation.x = a; p.legs[1].rotation.x = -a; }
  });
  if (!reduceMotion) standers.forEach((p) => { p.g.rotation.y = p.base + Math.sin(now / 900 + p.ph) * 0.18; });
}

/* drive input */
const keys = { up: false, down: false, left: false, right: false, boost: false, rise: false, sink: false };
const map = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", ShiftLeft: "boost", ShiftRight: "boost",
  KeyF: "rise", Space: "rise", NumpadAdd: "rise", PageUp: "rise", KeyC: "sink", NumpadSubtract: "sink", PageDown: "sink" };
/* hover flight: hold F (Space, Numpad +, Page Up) to climb, hold E (C, Numpad -, Page Down) to descend.
   E is shared with "open the building": on the ground beside a ring a fresh press opens it, anywhere else it descends. */
/* The ship starts in the air, level with the billboards and facing them. On the ground a visitor saw the street, not the work, and had
   to find out how to fly before any billboard came into view. `opening` holds until the visitor does something: while it holds, the
   prompt says what to do first */
const START_ALT = 22;
const fly = { on: true, alt: START_ALT, target: START_ALT, vy: 0 }; document.body.classList.add("flying");
let opening = true, openK = 1;   /* openK: how much of the opening shot the camera still holds, 1 at the start, easing to 0 once the visitor acts */

/* ---------- sound ----------
   Quiet, and made here rather than loaded from files: a low hum over the city, the wash of the sea near the shore, wind up high, the
   ship's engine, birds by day and crickets by night. Browsers allow sound only after the visitor has clicked or pressed a key, so it
   starts then. It falls silent while a video is open (the video has its own sound), on the 1-page site and when the tab is hidden. The
   button in the top bar turns it off, and that choice is remembered. */
const sound = (() => {
  const KEY = "maaz.sound", VOLUME = 0.22, btn = document.getElementById("soundBtn"); let on = true;   /* VOLUME: how loud the whole of it is, kept low */
  let ctx = null, master = null, L = null, nextBird = 0;
  try { on = localStorage.getItem(KEY) !== "off"; } catch (e) { /* storage is closed to us: sound stays on for this visit */ }
  const paint = () => { if (!btn) return; btn.setAttribute("aria-pressed", String(on)); btn.classList.toggle("off", !on); btn.title = on ? "Sound is on" : "Sound is off"; };
  /* two seconds of noise to loop: white, or "brown" (white added up, so it rumbles) */
  const noise = (brown) => { const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let k = 0; k < d.length; k++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[k] = last * 3.5; } else d[k] = w; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.start(); return src; };
  /* a layer: a source through a filter into its own volume, which step() turns up and down */
  const layer = (src, type, freq, q) => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); return { f, g }; };
  const build = () => { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    L = { city: layer(noise(true), "lowpass", 240, 0.4), sea: layer(noise(false), "bandpass", 620, 0.5), wind: layer(noise(false), "bandpass", 1100, 0.7), bugs: layer(noise(false), "bandpass", 4600, 9) };
    /* the engine: a soft low note with a fainter one an octave above, and a whoosh of air (L.jet). Pure tones, not buzzing ones, and
       silent when the ship is at rest: a steady drone sounded like a generator and soon grated */
    L.eng = ctx.createGain(); L.eng.gain.value = 0; L.lp = ctx.createBiquadFilter(); L.lp.type = "lowpass"; L.lp.frequency.value = 260; L.lp.connect(L.eng); L.eng.connect(master);
    L.osc = [["sine", 1, 0.5], ["triangle", 2, 0.1]].map(([type, mult, vol]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = vol; o.connect(g); g.connect(L.lp); o.start(); return { o, mult }; });
    L.jet = layer(noise(false), "bandpass", 420, 0.8);
    /* the crickets' trill: their band of noise turned up and down many times a second */
    const trill = ctx.createOscillator(); L.trill = ctx.createGain(); trill.frequency.value = 23; L.trill.gain.value = 0; trill.connect(L.trill); L.trill.connect(L.bugs.g.gain); trill.start();
    return true; };
  const wake = () => { if (!on) return; if (!ctx && !build()) return; if (ctx.state === "suspended") ctx.resume(); };
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
  if (btn) btn.addEventListener("click", () => { on = !on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* not remembered, that is all */ } paint(); if (on) wake(); });
  paint();
  /* the overall volume is set on a timer, not in the frame loop, so the sound still falls silent when the 3D view stops drawing */
  setInterval(() => { if (!ctx) return; const cl = document.body.classList, hush = !on || document.hidden || cl.contains("theater") || cl.contains("view-simple"); master.gain.setTargetAtTime(hush ? 0 : VOLUME, ctx.currentTime, 0.25); }, 250);
  /* a bird: a short note that slides up or down */
  const chirp = () => { if (!ctx || ctx.state !== "running") return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, f = 2200 + Math.random() * 1800;
    o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.35 : 0.75), t + 0.12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.18); };
  return {
    /* s says where the listener is and what the ship is doing: low (1 on the ground, 0 high up), town and shore (how near, 0 to 1), speed
       and thrust (0 to 1), ship (is it being flown), night */
    step(s) { if (!ctx || ctx.state !== "running") return; const t = ctx.currentTime, to = (param, v, tc = 0.25) => param.setTargetAtTime(v, t, tc);
      to(L.city.g.gain, 0.4 * s.town * (0.35 + 0.65 * s.low)); to(L.sea.g.gain, 0.16 * s.shore * (0.75 + 0.25 * Math.sin(t * 0.7)) * (0.4 + 0.6 * s.low));
      to(L.wind.g.gain, 0.04 + 0.1 * (1 - s.low) + 0.1 * s.speed); to(L.wind.f.frequency, 800 + 900 * s.speed);
      const bugs = s.night ? 0.012 * s.low : 0; to(L.bugs.g.gain, bugs); to(L.trill.gain, bugs);
      const push = s.ship ? Math.min(1, 0.7 * s.thrust + 0.5 * s.speed) : 0;   /* how hard the ship is working: nothing at rest */
      to(L.eng.gain, 0.07 * push, 0.5); to(L.lp.frequency, 220 + 160 * push, 0.4); to(L.jet.g.gain, 0.07 * push, 0.5); to(L.jet.f.frequency, 380 + 520 * s.speed, 0.4);
      L.osc.forEach(({ o, mult }) => to(o.frequency, (46 + 22 * s.speed + 6 * s.thrust) * mult, 0.35));
      if (!s.night && t > nextBird) { if (nextBird && s.low > 0.3) { chirp(); if (Math.random() < 0.6) setTimeout(chirp, 140 + Math.random() * 120); } nextBird = t + 4 + Math.random() * 9; } },
    state: () => ({ on, running: !!ctx && ctx.state === "running", master: master ? master.gain.value : 0, layers: L ? { city: L.city.g.gain.value, sea: L.sea.g.gain.value, wind: L.wind.g.gain.value, engine: L.eng.gain.value, jet: L.jet.g.gain.value, note: L.osc[0].o.frequency.value } : null }),
  };
})();
/* tells the sound what it needs each frame. The surroundings are heard from where the camera is; the engine follows the ship */
function stepSound() {
  const p = camera.position, dx = Math.abs(p.x) - LX, dz = Math.abs(p.z) - LZ, sd = Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0), wl = beachW(p.x, p.z) * BEACH_UW, cl = document.body.classList;
  sound.step({ low: 1 - Math.min(1, Math.max(0, p.y) / 90), town: 1 - smooth(0, 80, Math.max(Math.abs(p.x) - EX, Math.abs(p.z) - EZ, 0)), shore: sd > wl ? Math.max(0.7, 1 - smooth(10, 110, sd - wl)) : 1 - smooth(10, 110, wl - sd),
    speed: Math.min(1, Math.abs(state.v) / 62), thrust: keys.up ? (keys.boost ? 1 : 0.6) : keys.rise || keys.sink || keys.down ? 0.35 : 0, ship: cl.contains("view-drive"), night: cl.contains("night") });
}
const SHIP_TOP = 2.4;   /* height of the ship's top above its altitude */
const SHIP_R = 3.4;     /* the ship is treated as a disc of this radius, so no part of it (nose, engine pods) can enter a wall or a billboard, whichever way it faces */
const beneath = (c) => c.y0 !== undefined && fly.alt + SHIP_TOP < c.y0;
/* the one rectangle test every collider check uses; a collider with `rot` (radians, like rotation.y) is tested in its own frame.
   `pad` widens the rectangle on every side: the ship's own checks pass SHIP_R, the camera's pass nothing */
function colliderOffset(c, x, z) { let dx = x - c.x, dz = z - c.z; if (c.rot) { const cs = Math.cos(c.rot), sn = Math.sin(c.rot), lx = dx * cs - dz * sn; dz = dx * sn + dz * cs; dx = lx; } return [Math.abs(dx), Math.abs(dz)]; }
function insideCollider(c, x, z, pad = 0) { const [dx, dz] = colliderOffset(c, x, z); return dx < c.rx + pad && dz < c.rz + pad; }
/* how far in (x, z) is, as a fraction of the padded rectangle: under 1 is inside, smaller is deeper */
function depthIn(c, x, z, pad) { const [dx, dz] = colliderOffset(c, x, z); return Math.max(dx / (c.rx + pad), dz / (c.rz + pad)); }
function overRoof(x, z) { return colliders.some((c) => !beneath(c) && insideCollider(c, x, z, SHIP_R)); }
/* lowest height the ship may climb to while any part of it is under a raised board at (x, z); Infinity when none */
function ceilingAbove(x, z) { let m = Infinity; for (const c of colliders) if (c.y0 !== undefined && beneath(c) && insideCollider(c, x, z, SHIP_R)) m = Math.min(m, c.y0 - SHIP_TOP - 0.3); return m; }
/* move in substeps of at most 0.6 units so thin colliders cannot be tunnelled at any frame rate.
   Meeting a wall or a board, the ship slides along it when it can and otherwise stops. It never bounces back, so holding a key against a wall does not shake it */
function moveWithCollisions(dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.6)), sx = dx / n, sz = dz / n; let hit = 0;
  const solid = (c) => !(fly.alt > c.h || beneath(c));   /* not flying above it, and not passing under a raised board */
  for (let k = 0; k < n; k++) {
    const ox = state.x, oz = state.z; let nx = ox + sx, nz = oz + sz;
    for (const c of colliders) {
      if (!solid(c) || !insideCollider(c, nx, nz, SHIP_R)) continue;
      if (insideCollider(c, ox, oz, SHIP_R)) {   /* already inside (set down there by the tour, or it came down beside a wall): it may leave, never go deeper */
        if (depthIn(c, nx, nz, SHIP_R) < depthIn(c, ox, oz, SHIP_R)) { nx = ox; nz = oz; hit = 2; }
      } else {   /* slide: keep the part of the step that runs along the wall, in the wall's own frame, since a board may stand at an angle */
        const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0), lx = (nx - ox) * cs - (nz - oz) * sn, lz = (nx - ox) * sn + (nz - oz) * cs;
        const ax = ox + lx * cs, az = oz - lx * sn, bx = ox + lz * sn, bz = oz + lz * cs;
        if (!insideCollider(c, ax, az, SHIP_R)) { nx = ax; nz = az; hit = Math.max(hit, 1); } else if (!insideCollider(c, bx, bz, SHIP_R)) { nx = bx; nz = bz; hit = Math.max(hit, 1); } else { nx = ox; nz = oz; hit = 2; }
      }
    }
    /* sliding along one wall must not carry it into another */
    if ((nx !== ox || nz !== oz) && colliders.some((c) => solid(c) && insideCollider(c, nx, nz, SHIP_R) && !insideCollider(c, ox, oz, SHIP_R))) { nx = ox; nz = oz; hit = 2; }
    state.x = nx; state.z = nz;
  }
  if (hit === 2) state.v *= 0.2; else if (hit === 1) state.v *= 0.97;   /* stopped: the speed goes; sliding: most of it stays */
}
function liftOff() { fly.on = true; document.body.classList.add("flying"); closeCard(); leaveArrival(); }
function land() {
  if (overRoof(state.x, state.z)) toast("Find a street to land on.", "You are above a building. Fly over a road or a ring, then hold E to come down.", [["OK", () => {}]]);
  else fly.target = 0;
}
let near = -1;
hooks.onTheater = () => Object.keys(keys).forEach((k) => keys[k] = false);
window.addEventListener("keydown", (e) => {
  if (document.body.classList.contains("theater") && e.code !== "Escape") return;
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (view !== "drive") return;
  if (map[e.code]) { keys[map[e.code]] = true; if (e.code.startsWith("Arrow")) e.preventDefault(); }
  if (e.code === "KeyE") {
    if (near >= 0 && fly.alt < 0.5 && !keys.sink) { if (!e.repeat) openStop(near); }
    else keys.sink = true;
  }
  if (e.code === "Space" || e.code === "PageUp" || e.code === "PageDown") e.preventDefault();
  if (map[e.code] && (touring || auto)) { endTour(); cancelAuto(); }
});
window.addEventListener("keyup", (e) => { if (map[e.code]) keys[map[e.code]] = false; if (e.code === "KeyE") keys.sink = false; });
window.addEventListener("blur", () => { Object.keys(keys).forEach((k) => keys[k] = false); stick.x = stick.y = 0; });
/* phone controls, as phone games have them. The thumb stick on the left drives: up to go, down to brake and reverse, sideways to turn,
   each by as much as it is pushed. stick.x and stick.y run from -1 to 1; stick.id is the finger that holds it, -1 for none */
const stick = { x: 0, y: 0, id: -1 }, THUMBS = document.body.classList.contains("touch");   /* THUMBS: a phone or tablet, so the words on screen name its buttons and not keys */
{
  const el = $("stick"), knob = el && el.querySelector(".knob");
  const set = (x, y, reach) => {
    stick.x = x; stick.y = y; keys.up = y > 0.3; keys.down = y < -0.4;
    knob.style.transform = "translate(" + (x * reach).toFixed(1) + "px," + (-y * reach).toFixed(1) + "px)";
  };
  const aim = (e) => {
    const r = el.getBoundingClientRect(), reach = (r.width - knob.offsetWidth) / 2 + 8;   /* how far the knob travels from the middle */
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy);
    if (d > reach) { dx *= reach / d; dy *= reach / d; }
    set(dx / reach, -dy / reach, reach);
  };
  const drop = (e) => { if (e.pointerId !== stick.id) return; stick.id = -1; el.classList.remove("on"); set(0, 0, 0); };
  if (el && knob) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); if (stick.id !== -1) return; stick.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (err) { /* a finger already lifted */ } el.classList.add("on"); aim(e); });
    el.addEventListener("pointermove", (e) => { if (e.pointerId === stick.id) aim(e); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => el.addEventListener(ev, drop));
  }
}
document.querySelectorAll("#touch button").forEach((b) => {
  const k = b.dataset.k;
  if (!k) return;
  const on = (e) => { e.preventDefault(); keys[k] = true; b.classList.add("on"); }, off = () => { keys[k] = false; b.classList.remove("on"); };
  b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointerleave", off); b.addEventListener("pointercancel", off);
});
$("prompt").addEventListener("click", () => { const mode = $("prompt").dataset.mode; if (mode === "tour") { opening = false; startTour(); } else if (mode === "land") land(); else if (near >= 0) openStop(near); });

/* spectate orbit */
const orbit = { theta: 0.7, phi: 0.95, r: 190 * SCALE, target: new THREE.Vector3(0, 6, 0), goal: new THREE.Vector3(0, 6, 0), goalR: 190 * SCALE, last: 0 };
if (window.__ui) window.__city = { THREE, renderer, state, fly, orbit, camera, buildings, figures, colliders, insideCollider, moveWithCollisions, ceilingAbove, keys, stick, SHIP_R, SHIP_TOP, cityFrame, sound, setFrameCap: (s) => { frameCap = s; }, quality: () => ({ pr, prCap, frameMs, noGain, PR_MAX, PR_MIN, LOWPOWER }), tuneQuality };
const ptrs = new Map(); let down = null, pinch0 = 0, r0 = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener("pointerdown", (e) => {
  if (view !== "spectate") return;
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = orbit.goalR; }
  orbit.last = performance.now();
});
canvas.addEventListener("pointermove", (e) => {
  if (view !== "spectate" || !ptrs.has(e.pointerId)) return;
  const p = ptrs.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) {
    orbit.theta -= dx * 0.006; orbit.phi = Math.max(0.25, Math.min(1.4, orbit.phi - dy * 0.005));
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
  } else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch0 > 0) orbit.goalR = Math.max(45 * SCALE, Math.min(280 * SCALE, r0 * pinch0 / d));
    if (down) down.moved = 99;
  }
  orbit.last = performance.now();
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size === 0 && down && down.moved < 8 && performance.now() - down.t < 500) pick(e.clientX, e.clientY);
  if (ptrs.size === 0) down = null;
}
canvas.addEventListener("pointerup", endPtr); canvas.addEventListener("pointercancel", endPtr);
canvas.addEventListener("wheel", (e) => { if (view !== "spectate") return; e.preventDefault(); orbit.goalR = Math.max(45 * SCALE, Math.min(280 * SCALE, orbit.goalR * (1 + e.deltaY * 0.001))); orbit.last = performance.now(); }, { passive: false });
function pick(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if (hit) { const i = hit.object.userData.i; if (bannerPicks.has(hit.object)) openTheater(i); else openStop(i); focus(i); }
}
/* drive: tap or click a banner to watch it; the cursor shows what can be clicked */
function nearestHit(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(pickables, false)[0];
}
/* the nearest thing under the pointer must itself be a banner, so a building in front hides one behind it */
function pickBanner(cx, cy) {
  const hit = nearestHit(cx, cy);
  return hit && bannerPicks.has(hit.object) ? hit.object.userData.i : -1;
}
if (window.__ui) window.__ui.pickBanner = pickBanner;
let tap = null, hoverT = 0;
canvas.addEventListener("pointerdown", (e) => { if (view === "drive") tap = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", (e) => {
  if (view !== "drive" || !tap) return;
  const still = Math.abs(e.clientX - tap.x) + Math.abs(e.clientY - tap.y) < 8 && performance.now() - tap.t < 500; tap = null;
  if (!still) return;
  const i = pickBanner(e.clientX, e.clientY);
  if (i >= 0) { if (touring) endTour(); cancelAuto(); openTheater(i); }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || view === "simple" || e.buttons) return;
  const now = performance.now(); if (now - hoverT < 90) return; hoverT = now;
  canvas.classList.toggle("can-click", (view === "drive" ? pickBanner(e.clientX, e.clientY) >= 0 : !!nearestHit(e.clientX, e.clientY)));
});
function focus(i) { const b = buildings[i]; orbit.goal.set(b.center.x, b.h * 0.5, b.center.z); orbit.goalR = 80; orbit.last = performance.now(); }

/* hooks for the shared UI */
let camSnap = true;
function travel(i, open) {
  const b = buildings[i];
  state.x = b.padPos.x; state.z = b.padPos.z + 3; state.h = Math.PI + b.yaw; state.v = 0; camSnap = true;   /* parked facing the screen */
  if (open) arrive(i);
}
hooks.travel = travel; hooks.focus = focus;
hooks.onView = (v) => {
  Object.keys(keys).forEach((k) => keys[k] = false);
  camera.near = v === "spectate" ? 3 : 0.5; camera.updateProjectionMatrix();
  if (v === "spectate") { orbit.goal.set(state.x * 0.3, 6, state.z * 0.3); orbit.goalR = 190 * SCALE; orbit.last = 0; }
  if (v === "drive") camSnap = true;
};
hooks.onLook = (l) => {
  const bp = l === "bp", day = l === "day", mode = day ? "day" : "night";
  if (bp) { scene.background = BLUE; } else if (day) { scene.background = DAYSKY; } else { scene.background = NIGHT; }
  scene.fog = FOG[l];
  swappables.forEach((m) => { m.material = bp ? bpMat : m.userData.mats[mode]; });
  boardFaces.forEach((F) => F.meshes.forEach((m) => { m.material = day ? F.day : F.night; }));
  notBp.forEach((m) => { m.visible = !bp; });
  edgeList.forEach((e) => { e.visible = bp; });
  dayOnly.forEach((o) => { o.visible = day; }); skyDome.visible = day;
  nightOnly.forEach((o) => { o.visible = l === "night"; });
  grid.visible = bp; palms.visible = !bp;
  sun.color.set(day ? 0xFFF1D6 : 0x9aaee0); sun.intensity = day ? 1.15 : 0.55; sun.castShadow = day && !LOWPOWER;
  hemi.color.set(day ? 0xBFDDF5 : 0x6680bb); hemi.groundColor.set(day ? 0xD8B98A : 0x0a0c14); hemi.intensity = day ? 0.7 : 0.55;
  amb.intensity = day ? 0.25 : 0.5;
  carLight.intensity = day ? 0.3 : 1.2; under.material.opacity = day ? 0.12 : 0.25;
  if (bp) ground.material = groundBp;
  seaLook(day ? "day" : "night");
  relabel();
};

/* minimap */
const mm = $("minimap"), mx = mm.getContext("2d");
function drawMini() {
  const W = mm.width, s = W / (EXTENT * 2), toM = (v) => (v + EXTENT) * s;
  mx.fillStyle = look === "bp" ? "#0B2447" : look === "day" ? "#E2BE88" : "#0D1320"; mx.fillRect(0, 0, W, W);
  buildings.forEach((b) => { mx.fillStyle = b.i === near ? "#FFD24A" : (b.p ? CSSCOL[b.p.engine] : b.color); mx.fillRect(toM(b.center.x - HALF), toM(b.center.z - HALF), HALF * 2 * s, HALF * 2 * s); });
  mx.strokeStyle = look === "day" ? "#14213D" : "#FFD24A"; mx.lineWidth = 3; mx.beginPath(); mx.arc(toM(plazaC.x), toM(plazaC.z), 7 * s, 0, Math.PI * 2); mx.stroke();
  mx.save(); mx.translate(toM(state.x), toM(state.z)); mx.rotate(-state.h + Math.PI);
  mx.fillStyle = look === "day" ? "#14213D" : "#FFFFFF"; mx.beginPath(); mx.moveTo(0, -12); mx.lineTo(8, 9); mx.lineTo(-8, 9); mx.closePath(); mx.fill(); mx.restore();
}

/* keep at least ~72 degrees of horizontal view, so portrait phones still see the whole banner */
function fitFov(cam, aspect, vfov) { const hMin = 72 * Math.PI / 180; const needV = 2 * Math.atan(Math.tan(hMin / 2) / aspect) * 180 / Math.PI; cam.fov = Math.min(Math.max(vfov, needV), 100); }
let redrawOnce = false;
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); redrawOnce = true; camera.aspect = w / h; fitFov(camera, w / h, 60); camera.updateProjectionMatrix(); }
window.addEventListener("orientationchange", () => setTimeout(resize, 250));
window.addEventListener("resize", resize); resize();

/* ---------- hover-drive along the streets to a building (header links, Next, tour) ---------- */
const ROADS_X = Array.from({ length: NX + 1 }, (_, k) => (k - NX / 2) * PITCH), ROADS_Z = Array.from({ length: NZ + 1 }, (_, k) => (k - NZ / 2) * PITCH);
const nearestOf = (arr, v) => arr.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
let auto = null, autoAlt = 0, autoBank = 0;
function routeTo(to) {
  const pts = [{ x: state.x, z: state.z }];
  const z0 = nearestOf(ROADS_Z, state.z), z1 = nearestOf(ROADS_Z, to.z), x0 = nearestOf(ROADS_X, state.x);
  const onRoadZ = Math.abs(state.z - z0) < 6, onRoadX = Math.abs(state.x - x0) < 6;
  if (!onRoadZ && onRoadX) { pts.push({ x: x0, z: z1 }); }
  else { pts.push({ x: state.x, z: z0 }); if (z0 !== z1) { const xv = nearestOf(ROADS_X, (state.x + to.x) / 2); pts.push({ x: xv, z: z0 }); pts.push({ x: xv, z: z1 }); } }
  pts.push({ x: to.x, z: z1 }); pts.push({ x: to.x, z: to.z });
  return pts.filter((p, k) => k === 0 || Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z) > 1.5);
}
function driveTo(i, after) {
  closeCard(); leaveArrival();
  if (fly.on || fly.alt > 0.5) { fly.on = false; fly.target = 0; }
  const b = buildings[i], to = { x: b.padPos.x, z: b.padPos.z + 3 };
  const pts = routeTo(to);
  if (reduceMotion || pts.length < 2 || Math.hypot(to.x - state.x, to.z - state.z) < 2) { state.x = to.x; state.z = to.z; state.h = Math.PI + b.yaw; state.v = 0; arrive(i); if (after) after(); return; }
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, 0, p.z)), false, "centripetal", 0.35);
  const len = curve.getLength();
  auto = { curve, len, u: 0, i, dur: Math.min(8, Math.max(1.6, len / 52)), after, startAlt: fly.alt };
  state.v = 0; document.body.classList.add("autodrive");
}
function stepAuto(dt) {
  auto.u = Math.min(1, auto.u + dt / auto.dur);
  const e = ease(auto.u), pt = auto.curve.getPointAt(e), tg = auto.curve.getTangentAt(Math.min(e, 0.999));
  state.x = pt.x; state.z = pt.z;
  const want = auto.u < 0.88 ? Math.atan2(tg.x, tg.z) : Math.PI + buildings[auto.i].yaw, d = angDiff(want, state.h);
  state.h += d * Math.min(1, dt * (auto.u < 0.88 ? 7 : 4)); autoBank = Math.max(-1, Math.min(1, d * 2));
  /* gentle hover: lift a little as it sets off, settle as it arrives, follow the road in between */
  const k = Math.min(1, auto.u / 0.15, (1 - auto.u) / 0.15); autoAlt = 2.4 * ease(Math.max(0, k)) + auto.startAlt * (1 - Math.min(1, auto.u / 0.35));
  if (auto.u >= 1) { const a = auto; auto = null; autoAlt = 0; autoBank = 0; state.h = Math.PI + buildings[a.i].yaw; document.body.classList.remove("autodrive"); arrive(a.i); if (a.after) a.after(); }
}
/* stopping mid-drive keeps the current hover height: it moves into fly.alt and eases down from there, so the ship never drops */
function cancelAuto() { if (auto) { auto = null; fly.alt += autoAlt; autoAlt = 0; autoBank = 0; document.body.classList.remove("autodrive"); } }
hooks.driveTo = driveTo;

/* ---------- guided tour: drives the streets stop to stop ---------- */
let touring = false, tourK = -1, tourTimer = 0;
function tourIndex(id) { const p = PROJECTS.findIndex((x) => x.id === id); return p >= 0 ? p : PROJECTS.length + SPECIALS.findIndex((x) => x.kind === id); }
function startTour() { $("drawer").classList.remove("open"); hideHint(); if (view !== "drive") setView("drive"); touring = true; document.body.classList.add("touring"); tourK = -1; nextTour(); }
function nextTour() {
  clearTimeout(tourTimer); tourK++;
  if (tourK >= TOUR.length) { endTour(); return; }
  const idx = tourIndex(TOUR[tourK]);
  $("tourT").textContent = "Tour " + (tourK + 1) + " of " + TOUR.length + ": " + stopInfo(idx).name;
  $("tourNext").textContent = tourK === TOUR.length - 1 ? "Finish" : "Next stop";
  driveTo(idx, () => { if (touring && TOUR[tourK] !== "contact") tourTimer = setTimeout(() => { if (touring) nextTour(); }, 9000); });
}
function endTour() { touring = false; clearTimeout(tourTimer); document.body.classList.remove("touring"); }
hooks.tour = { start: startTour, next: nextTour, stop: endTour };

/* ---------- live city in the Simple hero (second renderer, same scene) ---------- */
const hc = $("svCity"), r2 = new THREE.WebGLRenderer({ canvas: hc, antialias: true });
r2.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOWPOWER ? 1.25 : 2));
const cam2 = new THREE.PerspectiveCamera(38, 4 / 3, 1, 2000);
let heroTheta = 0.75, heroVisible = false, heroHover = -1, heroLast = 0, heroDrag = null;
if ("IntersectionObserver" in window) new IntersectionObserver((es) => { heroVisible = es[0].isIntersecting; }).observe(hc); else heroVisible = true;
const ray2 = new THREE.Raycaster(), ndc2 = new THREE.Vector2();
function heroPick(e) {
  const r = hc.getBoundingClientRect(); ndc2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray2.setFromCamera(ndc2, cam2); const hit = ray2.intersectObjects(pickables, false)[0];
  return hit ? hit.object.userData.i : -1;
}
hc.addEventListener("pointermove", (e) => {
  heroLast = performance.now();
  if (heroDrag) { heroTheta -= (e.clientX - heroDrag.x) * 0.006; heroDrag.moved += Math.abs(e.clientX - heroDrag.x); heroDrag.x = e.clientX; }
  const i = heroPick(e); heroHover = i; const tip = $("svTip");
  if (i >= 0) { const r = hc.getBoundingClientRect(), p = stopInfo(i); tip.innerHTML = esc(p.name) + "<span>" + esc(p.sub) + " · click to drive there</span>"; tip.style.left = (e.clientX - r.left) + "px"; tip.style.top = (e.clientY - r.top) + "px"; tip.classList.add("show"); }
  else tip.classList.remove("show");
});
hc.addEventListener("pointerleave", () => { $("svTip").classList.remove("show"); heroHover = -1; heroDrag = null; });
hc.addEventListener("pointerdown", (e) => { heroDrag = { x: e.clientX, moved: 0 }; heroLast = performance.now(); });
hc.addEventListener("pointerup", (e) => { const d = heroDrag; heroDrag = null; if (d && d.moved > 6) return; const i = heroPick(e); if (i >= 0) enter3D(i); });
function renderHero(dt) {
  if (!heroVisible) return;
  const w = hc.clientWidth, h = hc.clientHeight; if (!w || !h) return;
  if (hc.width !== Math.floor(w * r2.getPixelRatio()) || hc.height !== Math.floor(h * r2.getPixelRatio())) { r2.setSize(w, h, false); cam2.aspect = w / h; fitFov(cam2, w / h, 38); cam2.updateProjectionMatrix(); }
  if (!reduceMotion && heroHover < 0 && !heroDrag && performance.now() - heroLast > 1500) heroTheta += dt * 0.12;
  cam2.position.set(Math.sin(heroTheta) * 266 * SCALE, 182 * SCALE, Math.cos(heroTheta) * 266 * SCALE); cam2.lookAt(0, 8, 0);
  buildings.forEach((b) => { b.sprite.scale.set(b.i === heroHover ? 34 : 26, b.i === heroHover ? 8.5 : 6.5, 1); });
  r2.render(scene, cam2);
}

/* intro */
look = "day"; hooks.onLook("day"); document.body.classList.add("day"); document.body.classList.remove("bp");
buildings.forEach((b) => { b.holder.scale.y = reduceMotion ? 1 : 0.001; b.sprite.visible = reduceMotion; });
let introDone = false; const introStart = performance.now();
function finishIntro() {
  if (introDone) return; introDone = true;
  buildings.forEach((b) => { b.holder.scale.y = 1; b.sprite.visible = true; });
  document.body.classList.remove("bp"); document.body.classList.add("day"); look = "day"; hooks.onLook("day");
  $("loader").classList.add("gone");
  markTried("drive"); markTried("day");
  introOver = true;
  const hash = (location.hash || "").slice(1), idx = PROJECTS.findIndex((p) => p.id === hash);
  let chosen = null; try { chosen = localStorage.getItem("maaz-choice"); } catch (e) {}
  if (idx >= 0) travel(idx, true);
  else if (hash === "simple") setView("simple");
  else if (hash === "city") setView("drive");
  else if (chosen) setView(chosen);
  else showChoice();
  scheduleHint(6000);
}
window.addEventListener("hashchange", () => { const idx = PROJECTS.findIndex((p) => p.id === location.hash.slice(1)); if (idx >= 0) goTo(idx); });
setTimeout(() => $("loader").classList.add("gone"), reduceMotion ? 0 : 700);

/* loop */
let last = performance.now(), t = 0, frameCap = null;   /* frameCap: debug only, forces every frame's dt */
const camPos = new THREE.Vector3(), look3 = new THREE.Vector3(), bannerAim = new THREE.Vector3(), fitPos = new THREE.Vector3(); let frame = 0;
/* every other building whose footprint the line from `cam` to building i's banner centre passes through (so it would block the framed view) */
function occludersOf(i, cam) {
  const b = buildings[i]; if (!b) return [];
  const ex = b.fit ? b.fit.x : b.center.x, ez = b.fit ? b.fit.z : b.center.z + BZ, n = Math.ceil(Math.hypot(cam.x - ex, cam.z - ez) / 1.5) + 1;
  return buildings.filter((o) => {
    if (o === b) return false;
    for (let k = 0; k <= n; k++) { const f = k / n; if (Math.abs(cam.x + (ex - cam.x) * f - o.center.x) < HALF + 2.2 && Math.abs(cam.z + (ez - cam.z) * f - o.center.z) < HALF + 2.2) return true; }
    return false;
  });
}
let hiddenOccluders = [];
/* hide exactly the buildings in `list` (and restore any previously hidden ones no longer listed) */
function setHidden(list) {
  hiddenOccluders.forEach((o) => { if (!list.includes(o)) { o.holder.visible = true; o.sprite.visible = true; } });
  list.forEach((o) => { o.holder.visible = false; o.sprite.visible = false; });
  hiddenOccluders = list;
}
function insideBuilding(x, y, z) {
  return buildings.some((b) => Math.abs(x - b.center.x) < HALF + 2 && Math.abs(z - b.center.z) < HALF + 2.5 && y < b.h + 2) ||
    colliders.some((c) => c.y0 !== undefined && y > c.y0 - 1 && y < c.h + 1 && insideCollider(c, x, z));   /* raised banner screens */
}
/* Keep the picture moving on a device that cannot keep up: when frames run long for a second or so, draw fewer pixels; when they run
   short for a good while, try a few more. Fewer pixels is the one saving that takes nothing out of the city.
   - Each cut is on trial for 50 frames. If it did not shorten the frames by an eighth, pixels are not what holds this device back (its
     screen may be held to 30 frames a second to save power, or its processor is the limit): the cut is undone and no more are made.
   - A raise that has to be undone within a few seconds marks the level the device can hold (prCap); it is not tried again.
   - Frames a tenth of a second apart or more are a stall or a page the browser has slowed in the background, not the device's pace */
let pr = PR_MAX, prCap = PR_MAX, frameMs = 16, slowFor = 0, quickFor = 0, raisedAt = -1e9, tuneFrom = 0, trial = null, noGain = false;
function tuneQuality(now, rawDt) {
  if (!tuneFrom) tuneFrom = now + 3000;   /* the first seconds are spent compiling shaders and starting videos: not a fair measure */
  if (now < tuneFrom || document.hidden || rawDt <= 0 || rawDt >= 0.1 || frameCap != null) return;
  frameMs += (rawDt * 1000 - frameMs) * 0.1;
  const setPr = (v) => { pr = v; renderer.setPixelRatio(pr); redrawOnce = true; slowFor = quickFor = 0; };
  if (trial) { if (++trial.n < 50) return; if (frameMs > trial.ms * 0.88) { setPr(trial.from); noGain = true; } trial = null; return; }
  if (frameMs > 25) { quickFor = 0; if (!noGain && ++slowFor > 40 && pr > PR_MIN) { if (now - raisedAt < 8000) prCap = Math.max(PR_MIN, +(pr - 0.1).toFixed(2)); trial = { from: pr, ms: frameMs, n: 0 }; setPr(Math.max(PR_MIN, +(pr - (frameMs > 40 ? 0.3 : 0.15)).toFixed(2))); } }
  else if (frameMs < 18.5) { slowFor = 0; if (++quickFor > 480 && pr < prCap) { raisedAt = now; setPr(Math.min(prCap, +(pr + 0.1).toFixed(2))); } }
  else { slowFor = 0; quickFor = 0; }
}
function step(now) { requestAnimationFrame(step); cityFrame(now); }
/* one frame of the city. `step` runs it every animation frame; the debug hook can also call it directly, to test with the page hidden */
function cityFrame(now) {
  const rawDt = Math.max(0, Math.min((now - last) / 1000, 0.25)),   /* never negative: a debug call and an animation frame can arrive out of order */
    dt = frameCap != null ? frameCap : Math.min(rawDt, 0.05); last = now; t += dt;
  if (!introDone) {
    const intro = reduceMotion ? 1 : (now - introStart) / 2200;
    buildings.forEach((b, k) => { const lp = Math.min(Math.max(intro * 1.6 - k * 0.04, 0), 1); b.holder.scale.y = Math.max(0.001, 1 - Math.pow(1 - lp, 3)); });
    if (intro >= 1) finishIntro();
  }
  if (view === "simple") { if (hiddenOccluders.length) setHidden([]); renderHero(dt); return; }   /* only the hero city draws in the 2D view */
  if (introDone) tuneQuality(now, rawDt);

  /* guided tour: hover-fly between stops, park, show the case study */
  if (auto) stepAuto(rawDt);
  if (document.body.classList.contains("cine")) { state.v *= Math.pow(0.02, dt); if (!touring && !auto && (keys.up || keys.down)) { closeCard(); leaveArrival(); } }
  /* drive physics (car coasts to a stop in spectate) */
  const driving = view === "drive";
  if (driving && !auto) {
    if (keys.rise) { if (!fly.on) liftOff(); fly.target = Math.min(90, Math.max(fly.target, fly.alt + 1.5) + 26 * dt); }
    if (keys.sink && fly.on) fly.target = Math.max(0, fly.target - 26 * dt);
  }
  if (!auto) fly.target = Math.min(fly.target, ceilingAbove(state.x, state.z));   /* never climb into a banner from below, rising or not */
  if (fly.on && fly.target <= 0 && fly.alt < 0.05) fly.on = false;
  { const diff = fly.target - fly.alt, rate = Math.sign(diff) * Math.min(Math.abs(diff) * 1.6, 9); fly.vy = rate; fly.alt += rate * dt; if (Math.abs(diff) < 0.02) fly.alt = fly.target; }
  if (!fly.on && fly.alt < 0.05) { fly.alt = 0; document.body.classList.remove("flying"); }
  const max = (keys.boost ? 62 : 38) * (fly.on ? 1.3 : 1), acc = keys.boost ? 60 : 34;
  /* the thumb stick pushed part of the way holds part of the speed; eased back gently, the ship slows to it and does not jolt */
  const top = max * (stick.id !== -1 && keys.up ? 0.45 + 0.55 * Math.min(1, (stick.y - 0.3) / 0.6) : 1);
  if (auto) state.v = 0; else if (driving && keys.up) state.v = state.v > top ? Math.max(top, state.v - 50 * dt) : Math.min(top, state.v + acc * dt); else if (driving && keys.down) state.v -= acc * 1.2 * dt; else state.v *= Math.pow(0.25, dt);
  state.v = Math.max(-14, Math.min(max, state.v));
  if (Math.abs(state.v) < 0.3 && !(driving && (keys.up || keys.down))) state.v = 0;
  const lean = Math.abs(stick.x) > 0.15 ? -Math.sign(stick.x) * Math.min(1, (Math.abs(stick.x) - 0.15) / 0.65) : 0;   /* the thumb stick turns by as much as it leans */
  const turn = driving ? Math.max(-1, Math.min(1, (keys.left ? 1 : 0) - (keys.right ? 1 : 0) + lean)) : 0;
  state.h += turn * dt * (1.6 + Math.min(Math.abs(state.v), 30) * 0.03) * (state.v < -0.5 ? -1 : 1);
  if (!auto) moveWithCollisions(Math.sin(state.h) * state.v * dt, Math.cos(state.h) * state.v * dt);
  /* descending onto a roof, a board or anything else solid is blocked: hold height above it */
  if (fly.on || fly.alt > 0) for (const c of colliders) { if (beneath(c)) continue; if (insideCollider(c, state.x, state.z, SHIP_R) && fly.alt < c.h + 0.5 && fly.target < c.h + 2) { fly.target = Math.max(fly.target, c.h + 3); if (!fly.on) fly.on = true; } }
  if (!auto) { state.x = Math.max(-EX + 4, Math.min(EX - 4, state.x)); state.z = Math.max(-EZ + 4, Math.min(EZ - 4, state.z)); }
  const alt = autoAlt + fly.alt;
  car.position.set(state.x, 1.2 + alt + (reduceMotion ? 0 : Math.sin(t * 3) * 0.12), state.z);
  car.rotation.y = state.h;
  body.rotation.z = reduceMotion ? 0 : -turn * Math.min(Math.abs(state.v) / 38, 1) * (alt > 2 ? 0.32 : 0.18);
  body.rotation.x = reduceMotion ? 0 : -(fly.vy || 0) * 0.03 - (alt > 2 ? Math.min(state.v / 70, 0.14) : 0);
  if (auto && !reduceMotion) body.rotation.z = -autoBank * 0.2;
  { /* thrusters follow what the ship is doing */
    const sp = auto ? 30 : state.v, flick = reduceMotion ? 0 : Math.sin(t * 40) * 0.08, braking = driving && !auto && keys.down, yaw = auto ? autoBank : turn * (state.v < -0.5 ? -1 : 1);
    const rear = sp > -0.5 && !braking ? 0.35 + Math.min(Math.max(sp, 0) / 38, 1.6) * 1.2 + (keys.boost && sp > 1 ? 0.6 : 0) + flick : 0, front = sp < -0.5 || braking ? 0.5 + Math.min(Math.abs(sp) / 14, 1) * 0.9 + flick : 0;
    const lift = (alt > 0.3 ? 0.45 : 0.2) + Math.max(0, fly.vy || 0) / 9 * 0.9 + flick * 0.5;
    thrust.rear.forEach((f) => setFlame(f, rear)); thrust.front.forEach((f) => setFlame(f, front)); thrust.down.forEach((f) => setFlame(f, lift));
    thrust.left.forEach((f) => setFlame(f, yaw > 0.2 ? 0.7 + flick : 0)); thrust.right.forEach((f) => setFlame(f, yaw < -0.2 ? 0.7 + flick : 0)); }
  under.material.opacity = (look === "day" ? 0.12 : 0.25) * Math.max(0.2, 1 - alt / 40);

  /* camera */
  if (driving) {
    /* higher, further chase camera; when parked on a ring it frames that building's banner and name */
    const fx = Math.sin(state.h), fz = Math.cos(state.h);
    const focusIdx = arrivedIdx >= 0 ? arrivedIdx : (auto ? -1 : near);
    frame += ((focusIdx >= 0 && Math.abs(state.v) < 12 ? 1 : 0) - frame) * (1 - Math.pow(0.08, dt));
    /* the opening shot stands further back and higher and looks further ahead, so the ship sits low in the picture and the billboards
       fill it; the first thing the visitor does eases it into the chase camera */
    openK += ((opening ? 1 : 0) - openK) * (1 - Math.pow(0.12, dt));
    const dist = 19 + Math.max(state.v, 0) * 0.1 + 14 * openK, height = 11 + 6 * openK;
    camPos.set(state.x - fx * dist, height + alt * 0.95, state.z - fz * dist);
    /* keep the camera out of buildings: pull it toward the car (and lift it) if the path is blocked */
    const ddx = camPos.x - state.x, ddz = camPos.z - state.z; let clear = 1;
    for (let k = 1; k <= 14; k++) { const f = k / 14; if (insideBuilding(state.x + ddx * f, camPos.y, state.z + ddz * f)) { clear = (k - 1) / 14; break; } }
    clear = Math.max(clear, 0.3); camPos.set(state.x + ddx * clear, camPos.y + (1 - clear) * 7, state.z + ddz * clear);
    /* parked: frame the whole banner and its nameplate, square on, at the distance where it just fits the screen
       (any building between the camera and the banner is hidden while framed: see occludersOf) */
    const fitW = arrivedIdx >= 0 ? frame : 0;   /* only an actual arrival frames the banner; merely passing a pad keeps the chase camera */
    if (fitW > 0.01) {
      const b = buildings[arrivedIdx], tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect;
      if (b.fit) {   /* a game billboard: square on to it, at the distance where the whole board just fits */
        const f = b.fit, d = Math.max((f.h / 2 + 1.6) / (tv * 0.78), (f.w / 2 + 1.6) / th) * 1.1;   /* 0.78: the letterbox bars and the header hide part of the height */
        bannerAim.set(f.x, f.y + 0.8, f.z); fitPos.set(f.x + Math.sin(f.yaw) * d, f.y + 1, f.z + Math.cos(f.yaw) * d);
      } else {   /* the About and Contact banners stand on the ground */
        const d = Math.max(BANNER_HALF_H / tv, (BW / 2 + 0.8) / th) * 1.24;
        bannerAim.set(b.center.x, BANNER_MID + 1.4, b.center.z + BZ);   /* aim a little high so the header never covers the nameplate */
        fitPos.set(b.center.x + Math.sin(b.yaw) * d, BANNER_MID + 1.5, b.center.z + BZ + Math.cos(b.yaw) * d);   /* along the banner's normal: square on */
      }
      camPos.lerp(fitPos, fitW);
    }
    setHidden(fitW > 0.5 ? occludersOf(arrivedIdx, fitPos) : []);
    if (camSnap) { camera.position.copy(camPos); camSnap = false; } else camera.position.lerp(camPos, 1 - Math.pow(auto ? 0.0002 : 0.002, rawDt));
    look3.set(state.x + fx * (12 + 60 * openK), 5 + alt * 0.85 + 5 * openK, state.z + fz * (12 + 60 * openK));
    if (fitW > 0.01) look3.lerp(bannerAim, fitW);
    camera.lookAt(look3);
  } else {
    if (hiddenOccluders.length) setHidden([]);
    if (!reduceMotion && now - orbit.last > 4000) orbit.theta += dt * 0.07;
    orbit.target.lerp(orbit.goal, 1 - Math.pow(0.02, dt));
    orbit.r += (orbit.goalR - orbit.r) * (1 - Math.pow(0.02, dt));
    camPos.set(orbit.target.x + orbit.r * Math.sin(orbit.phi) * Math.sin(orbit.theta), orbit.target.y + orbit.r * Math.cos(orbit.phi), orbit.target.z + orbit.r * Math.sin(orbit.phi) * Math.cos(orbit.theta));
    camera.position.lerp(camPos, 1 - Math.pow(0.0005, dt)); camera.lookAt(orbit.target);
  }

  /* pads */
  near = -1; let best = 7.5;
  buildings.forEach((b) => {
    const d = Math.hypot(b.padPos.x - state.x, b.padPos.z - state.z);
    if (driving && alt < 3 && d < best) { best = d; near = b.i; }
    const pulse = reduceMotion ? 1 : 1 + Math.sin(t * 3 + b.i) * 0.06;
    b.pad.scale.set(pulse, pulse, 1); b.pad.material.opacity = b.i === near ? 1 : 0.7;
    b.sprite.scale.set(driving ? 16 : 24, driving ? 4 : 6, 1);
  });
  if (opening && (touring || auto || keys.up || keys.down || keys.left || keys.right || keys.rise || keys.sink || Math.abs(stick.x) > 0.15 || document.body.classList.contains("theater"))) opening = false;
  if (near >= 0 && introDone) { $("promptText").textContent = "Open " + stopInfo(near).name; $("prompt").classList.add("show"); $("prompt").dataset.mode = "open"; }
  else if (driving && opening && introDone) { $("promptText").textContent = THUMBS ? "Tap a billboard to watch it, or tap here for the tour" : "Click a billboard to watch it, or click here for the tour"; $("prompt").classList.add("show"); $("prompt").dataset.mode = "tour"; }
  else if (driving && fly.on && introDone) { $("promptText").textContent = overRoof(state.x, state.z) ? (THUMBS ? "Flying: hold Up to climb, Down to descend" : "Flying: hold F to climb, E to descend") : THUMBS ? "Tap here to land" : "Hold E to land"; $("prompt").classList.add("show"); $("prompt").dataset.mode = "land"; }
  else $("prompt").classList.remove("show");

  if (!reduceMotion) { holo.rotation.y += dt; ring.rotation.z += dt * 0.4; }
  stepStreet(dt, now);
  updateBanners();
  stepWater(dt); stepPeople(dt, now); stepSky(dt, now); stepSound();
  if (driving) drawMini();
  /* the theater overlay covers the city: keep the last frame instead of drawing under it (redraw once after a resize clears the canvas) */
  if (!document.body.classList.contains("theater") || redrawOnce) { renderer.render(scene, camera); redrawOnce = false; }
}
requestAnimationFrame(step);
}
