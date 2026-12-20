import { parseRadius, pointOK, onward, distanceLabel } from "./near.mjs";
import { config } from "./config.js";

const $ = id => document.getElementById(id);
const count = value => new Intl.NumberFormat("en-CA").format(value);
const dateText = value => value ? new Date(value.length === 10 ? value + "T12:00:00Z" : value).toLocaleDateString("en-CA", { dateStyle: "medium", timeZone: "UTC" }) : "Not published";
const query = $("query");
const group = $("group");
const type = $("type");
const exact = $("exact");
let overview = false;
const sort = $("sort");

let near=null;
let regions={};
function setRadius(value) {
  near=value;
  overview=false;
  $("near").hidden=!near;
  sort.disabled=!!near;
  sort.querySelector('[value="best"]').textContent=near?"Nearest first":"Best match";
  if (!near) return;
  sort.value="best";
  $("km").value=String(near.km);
  $("near-label").textContent="Nearest names in "+manifest.groups.find(g=>g.id===near.group).label;
  $("near-point").textContent="Straight-line distances from "+near.point.join(", ")+". Only mapped names in this area are included. Changing areas removes the radius.";
}
let manifest;
let worker;
let latest = 0;
let currentPage = 1;
let timer;
let browse = false;
let currentRows = [];
let mapModule;

function create(tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(label, url, className) {
  const anchor = create("a", label, className);
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  return anchor;
}

function button(label, action, className) {
  const control = create("button", label, className);
  control.type = "button";
  control.addEventListener("click", action);
  return control;
}

function renderMap(rows) {
  if (!config.map || !mapModule) return;
  const inset = near && !overview ? near : null;
  const map = $("map");
  const plotted = mapModule.draw(map, rows, openRecord, inset);
  $("toggle-map").hidden = !near;
  $("toggle-map").textContent = inset ? "Show Canada" : "Show radius";
  $("map-title").textContent = inset ? "Within " + inset.km + " km" : "Map of results";
  $("map-credit").hidden = !!inset;
  const caption = inset
    ? "North is up. The centre cross marks the search point. Rings show half and full distance."
    : rows.length ? "Choose a dot or a name to open a record."
    : "Choose an area or try a search to see reference points here.";
  $("map-caption").textContent = rows.length
    ? plotted + " of " + rows.length + " records on this page plotted. " + caption + (plotted > 1 ? " Points can overlap." : "")
    : caption;
}

$("toggle-map").addEventListener("click", () => {
  overview = !overview;
  renderMap(currentRows);
});

function markRow(index, selected) {
  document.querySelectorAll(`[data-result="${index}"]`).forEach(el => {
    el.classList.toggle("selected", selected);
  });
}

for (const container of [$("map"), $("records")]) {
  for (const event of ["focusin", "focusout", "pointerover", "pointerout"]) {
    container.addEventListener(event, e => {
      const row = e.target.closest("[data-result]");
      if (row) markRow(row.dataset.result, event === "focusin" || event === "pointerover");
    });
  }
}

function saveLocation() {
  const state = new URLSearchParams();
  for (const [key, value] of [["q",query.value.trim()],["group", group.value],["type",type.value],["sort",sort.value !== "best" ? sort.value : ""],["browse",browse ? "1" : ""]]) {
    if (value) state.set(key, value);
  }
  if (exact.checked) state.set("exact", "1");
  if (currentPage > 1) state.set("page", currentPage);
  if (near) {
    state.set("near",near.point.join(","));
    state.set("km",near.km);
  }
  const hash = state.toString();
  history.replaceState(null, "", hash ? "#" + hash : location.pathname);
}

function renderIntro() {
  currentRows = [];
  $("status").textContent = "Ready to search";
  $("pages").hidden = true;
  const empty = create("div", null, "panel empty");
  empty.append(
    create("h3", config.introTitle),
    create("p", "Enter at least two characters, choose an example above, or select a filter to start."),
    button("Browse the full index", () => { browse = true; search(); }, "primary")
  );
  $("records").replaceChildren(empty);
  renderMap([]);
}

function showError(message) {
  $("status").textContent = "The index could not be loaded";
  $("pages").hidden = true;
  const error = create("div", null, "panel empty");
  error.append(create("h3", "Try loading the index again"), create("p", message), button("Reload", () => location.reload()), " ", link("Official catalogue ↗", config.source));
  $("records").replaceChildren(error);
}

function search(keepPage = false) {
  clearTimeout(timer);
  if (!manifest || !worker) return;
  if (!keepPage) currentPage = 1;
  const q = query.value.trim();
  const enough = q.length >= 2 || (exact.checked && q.length > 0);
  const allowed = enough || group.value || type.value || browse;
  latest++;
  $("show-records").hidden = true;
  $("back-search").hidden = true;
  saveLocation();
  if (!allowed) return renderIntro();
  const selected = manifest.groups.filter(item => !group.value || group.value === item.id);
  currentRows = [];
  $("records").replaceChildren();
  $("pages").hidden=true;
  renderMap([]);
  $("status").textContent = "Searching the compiled index…";
  worker.postMessage({
    id: latest, query: enough ? q : "", type: type.value, sort: sort.value, page: currentPage,
    near, exact: exact.checked, regions, shards: selected.flatMap(item => item.shards),
  });
}

function describe(row) {
  return [Number.isFinite(row[9])?distanceLabel(row[9]):"", row[1], row[3], row[4] ? `${config.dateLabel} ${dateText(row[4])}` : ""].filter(Boolean).join(" · ");
}

function openRecord(row) {
  $("detail-title").textContent = row[0];
  $("detail-meta").textContent = describe(row);
  const fields = [[config.idLabel, row[2]], ...row[5].map((value, index) => [config.fields[index], value])];
  if (config.map && row[6]) fields.push(["Coordinates", `${row[6][0].toFixed(5)}, ${row[6][1].toFixed(5)}`]);
  const details = $("detail-fields");
  details.replaceChildren(...fields.filter(([label, value]) => label && value).flatMap(([label, value]) => [create("dt", label), create("dd", value)]));
  const status = $("detail-status");
  status.textContent = "";
  const actions = $("detail-actions");
  actions.replaceChildren(link(config.officialLabel, config.officialLink(row), "button primary"));
  if (!config.map) actions.append(button("Copy corporation number", async () => {
    try { await navigator.clipboard.writeText(row[2]); status.textContent = "Corporation number copied."; }
    catch { status.textContent = `Corporation number: ${row[2]}`; }
  }));
  if (config.map && row[6]) actions.append(link("Open map ↗", `https://www.openstreetmap.org/?mlat=${row[6][0]}&mlon=${row[6][1]}#map=11/${row[6].join("/")}`, "button"));
  actions.append(button("Copy result search", async () => {
    const url = new URL(location.href);
    url.hash = new URLSearchParams({ q: row[2] }).toString();
    try { await navigator.clipboard.writeText(url.href); status.textContent = "Link copied."; }
    catch { status.textContent = url.href; }
  }));
  const section=$("continue");
  section.replaceChildren();
  section.hidden=!pointOK(row[6]);
  if (!section.hidden) {
    const next=create("div",null,"actions");
    if (row[8]) next.append(button("Find names within 10 km",()=>{
      $("detail").close();
      group.value=row[8];type.value="";query.value="";browse=false;exact.checked=false;
      setRadius({group:row[8],point:row[6],km:10});
      search();
      $("near").scrollIntoView({block:"center"});
    }));
    for (const [label,url] of onward(row)) {
      const a=create("a",label+" →","button");
      a.href=url;a.rel="noreferrer";next.append(a);
    }
    section.append(create("strong","Around this point"),next,
      create("p","These searches use the published reference point. Nearby records can describe different features.","hint"));
  }
  const detail = $("detail");
  if (!detail.open) detail.showModal();
}

function changePage(step) {
  currentPage += step;
  search(true);
  showRecords();
}

function showRecords() {
  const heading = document.querySelector(".result-head");
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:"start"});
}

function render(data) {
  if (currentPage !== data.page) {
    currentPage = data.page;
    saveLocation();
  }
  currentRows = data.rows;
  $("status").textContent = `${count(data.total)} matching ${data.total === 1 ? "record" : "records"}${data.capped ? " · First 200 pages shown; refine the search to see more" : ""}`;
  $("show-records").hidden = false;
  $("show-records").textContent = data.total
    ? "View " + count(data.total) + (data.total === 1 ? " match ↓" : " matches ↓")
    : "No matches · See options ↓";
  $("back-search").hidden = data.total < 3;
  $("pages").hidden = data.pages <= 1;
  $("page-info").textContent = `Page ${count(data.page)} of ${count(data.pages)}`;
  $("prev").disabled = data.page <= 1;
  $("next").disabled = data.page >= data.pages;
  const root = $("records");
  root.replaceChildren(...data.rows.map((row, i) => {
    const card = create("article", null, "panel record");
    card.dataset.result = String(i);
    const title = create("h3");
    title.append(button(row[0], () => openRecord(row)));
    card.append(title, create("p", describe(row), "record-meta"));
    return card;
  }));
  if (!data.total) {
    const empty = create("div", null, "panel empty");
    empty.append(create("h3", "No records match"), create("p", "Try fewer words or clear the filters."), button("Clear filters", reset));
    if (exact.checked && query.value.trim()) {
      empty.append(" ", button("Search all fields", () => {
        exact.checked = false;
        search();
        query.focus();
      }, "primary"));
    }
    root.append(empty);
  }
  renderMap(data.rows);
}

function reset() {
  exact.checked = false;
  setRadius(null);
  group.value = "";
  type.value = "";
  sort.value = "best";
  query.value = "";
  browse = false;
  search();
  query.focus();
}

query.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(search, 130);
});
$("km").addEventListener("change",()=>{if (near) {near.km=Number($("km").value);search();}});
$("remove-near").addEventListener("click",()=>{setRadius(null);search();query.focus();});
group.addEventListener("change",()=>setRadius(null));
for (const control of [group,type,sort,exact]) control.addEventListener("change", () => search());
$("search-form").addEventListener("submit", event => { event.preventDefault(); search(); });
$("clear").addEventListener("click", reset);
$("show-records").addEventListener("click", showRecords);
$("back-search").addEventListener("click", () => {
  query.focus({preventScroll:true});
  query.scrollIntoView({block:"center"});
});
$("prev").addEventListener("click", () => changePage(-1));
$("next").addEventListener("click", () => changePage(1));
$("choices").append(...config.examples.map(item => button(item[0], () => {
  setRadius(null);
  group.value = item[2] || "";
  type.value = "";
  query.value = item[1];
  exact.checked = false;
  search();
  query.focus();
})));

function readSearch() {
  if ($("detail").open) $("detail").close();
  const params = new URLSearchParams(location.hash.slice(1));
  query.value = (params.get("q") || "").slice(0, 180);
  group.value = params.get("group") || "";
  type.value = params.get("type") || "";
  sort.value = params.get("sort") || "best";
  if (sort.selectedIndex === -1) sort.value = "best";
  browse = params.get("browse") === "1";
  exact.checked = params.get("exact") === "1";
  const page = Number(params.get("page"));
  currentPage = Number.isInteger(page) && page >= 1 && page <= 200 ? page : 1;
  let invalid;
  if (group.selectedIndex === -1 || type.selectedIndex === -1)
    invalid="This area or feature type is unavailable. Choose another filter.";
  try {setRadius(parseRadius(params,manifest.groups.map(g=>g.id)));}
  catch(error){invalid=error.message;}
  if (invalid) {
    reset();
    $("status").textContent=invalid;
  } else {
    search(true);
    if (near) $("near").scrollIntoView({block:"center"});
  }
}

async function init() {
  const response = await fetch("./data/manifest.json");
  if (!response.ok) throw new Error(`Manifest request failed: HTTP ${response.status}`);
  manifest = await response.json();
  if (manifest.version !== 1 || !manifest.count || !Array.isArray(manifest.groups)) throw new Error("Invalid snapshot manifest.");
  $("total").textContent = count(manifest.count);
  $("built").textContent = dateText(manifest.built);
  for (const item of manifest.sources) {
    const row = create("li");
    row.append(link(item.label, item.url), create("span", item.updated ? ` · ${dateText(item.updated)}` : " · date not published"));
    $("sources").append(row);
  }
  for (const item of manifest.groups) group.add(new Option(`${item.label} (${count(item.count)})`, item.id));
  for (const item of manifest.types) type.add(new Option(item, item));
  type.disabled = false;
  group.disabled = false;
  regions=Object.fromEntries(manifest.groups.flatMap(g=>g.shards.map(file=>[file,g.id])));
  worker = new Worker(new URL("./worker.js?v=atlas2", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }) => {
    if (data.id !== latest) return;
    if (data.error) return showError(data.error);
    if (data.progress) {
      $("status").textContent = `Searching data · ${data.progress} of ${data.files} files ready`;
      return;
    }
    render(data);
  });
  worker.addEventListener("error", () => showError("Your browser could not start the search worker."));
  readSearch();
  window.addEventListener("hashchange", () => {
    if (!location.hash || /[&#](q|group|type|browse|sort|near|km|exact|page)=/.test(location.hash)) readSearch();
  });
  if (config.map) import("./map.js?v=atlas2").then(module => {
    mapModule = module;
    renderMap(currentRows);
  }).catch(() => { $("map-caption").textContent = "Map unavailable. Open an individual record for coordinates."; });
}

init().catch(error => showError(error.message));
