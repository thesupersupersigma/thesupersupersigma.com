// window frame behavior (caption buttons, dragging, resizing) shared by every app
import { sendToDesktop } from "../shared/window.js";
import { PROFILE, PROJECTS, SITES } from "../../data/site.js";

const $ = (id) => document.getElementById(id);
const content = $("content");
const details = $("detailsPane");
const crumbs = $("crumbs");
const search = $("search");
const backBtn = $("backBtn");
const forwardBtn = $("forwardBtn");
const openBtn = $("openBtn");
const websiteBtn = $("websiteBtn");
const githubBtn = $("githubBtn");

const PROJECT_ICON = "/icons/folder-projects.png";
const SITE_ICON = "/icons/website.svg";
const CRUMB_SEP = '<svg class="crumbSep" viewBox="0 0 8 8"><path d="M2 0l5 4-5 4z"/></svg>';

const VIEW_NAMES = { featured: "Featured", all: "All projects", sites: "Websites" };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

function openUrl(url) {
    window.open(url, "_blank", "noopener,noreferrer");
}

const websiteOf = (p) => p.links.find((l) => !/github/i.test(l.label))?.url;
const githubOf = (p) => p.links.find((l) => /github/i.test(l.label))?.url;

// =====================================================================
// Navigation (back / forward between folders and project pages)
// =====================================================================

let current = null;          // { view } or { project }
const history = [];
const future = [];
let selected = null;         // the selected item: { project } or { site }

function go(state) {
    if (current) history.push(current);
    future.length = 0;
    current = state;
    render();
}

backBtn.addEventListener("click", () => {
    if (!history.length) return;
    future.push(current);
    current = history.pop();
    render();
});

forwardBtn.addEventListener("click", () => {
    if (!future.length) return;
    history.push(current);
    current = future.pop();
    render();
});

$("refreshBtn").addEventListener("click", render);
search.addEventListener("input", render);

for (const item of document.querySelectorAll(".navItem")) {
    item.addEventListener("click", () => {
        if (item.dataset.view === "about") return sendToDesktop("openApp", { target: "aboutMe" });
        search.value = "";
        go({ view: item.dataset.view });
    });
}

// =====================================================================
// Rendering
// =====================================================================

function setCrumbs(parts) {
    crumbs.replaceChildren();
    parts.forEach((part) => {
        crumbs.insertAdjacentHTML("beforeend", CRUMB_SEP);
        const b = el("button", "crumb", part.label);
        if (part.state) b.addEventListener("click", () => go(part.state));
        crumbs.appendChild(b);
    });
}

function render() {
    backBtn.disabled = history.length === 0;
    forwardBtn.disabled = future.length === 0;
    select(null);

    document.querySelectorAll(".navItem").forEach((n) => {
        n.classList.toggle("selected", current.view && n.dataset.view === current.view);
    });

    if (current.project) renderProject(current.project);
    else renderFolder(current.view);
}

function matches(text) {
    const q = search.value.trim().toLowerCase();
    return !q || text.toLowerCase().includes(q);
}

function renderFolder(view) {
    setCrumbs([{ label: "Projects", state: { view: "all" } }, { label: VIEW_NAMES[view], state: { view } }]);

    const grid = el("div", "grid");
    let count = 0;

    if (view === "sites") {
        for (const site of SITES.filter((s) => matches(`${s.name} ${s.description}`))) {
            grid.appendChild(makeItem(site.icon || SITE_ICON, site.name, null, { site }));
            count++;
        }
    } else {
        const list = view === "featured" ? PROJECTS.filter((p) => p.featured) : PROJECTS;
        for (const project of list.filter((p) => matches(`${p.name} ${p.tagline} ${p.tech.join(" ")}`))) {
            grid.appendChild(makeItem(PROJECT_ICON, project.name, project.status, { project }));
            count++;
        }
    }

    content.replaceChildren(count ? grid : el("div", "empty", "No items match your search."));
    showFolderDetails(view, count);
}

function makeItem(icon, name, badge, target) {
    const item = el("button", "item");
    const img = el("img");
    img.src = icon;
    img.alt = "";
    item.append(img, el("span", "itemName", name));
    if (badge) item.append(el("span", "badge", badge));

    item.addEventListener("click", (event) => {
        event.stopPropagation();
        document.querySelectorAll(".item.selected").forEach((i) => i.classList.remove("selected"));
        item.classList.add("selected");
        select(target);
    });
    item.addEventListener("dblclick", () => openTarget(target));
    item.addEventListener("keydown", (event) => {
        if (event.key === "Enter") openTarget(target);
    });
    return item;
}

// clicking empty space clears the selection
content.addEventListener("click", (event) => {
    if (event.target === content || event.target.classList.contains("grid")) {
        document.querySelectorAll(".item.selected").forEach((i) => i.classList.remove("selected"));
        select(null);
    }
});

function openTarget(target) {
    if (target.project) go({ project: target.project.id });
    else if (target.site) openUrl(target.site.url);
}

// a project's own page
function renderProject(id) {
    const p = PROJECTS.find((x) => x.id === id);
    setCrumbs([
        { label: "Projects", state: { view: "all" } },
        { label: p.featured ? "Featured" : "All projects", state: { view: p.featured ? "featured" : "all" } },
        { label: p.name },
    ]);

    const page = el("div", "page");
    const head = el("div", "pageHead");
    const img = el("img");
    img.src = PROJECT_ICON;
    img.alt = "";
    const titles = el("div");
    const h = el("h1", "pageTitle", p.name);
    if (p.status) h.append(el("span", "statusTag", p.status));
    titles.append(h, el("p", "pageTagline", p.tagline));
    head.append(img, titles);

    const tech = el("div", "chips");
    p.tech.forEach((t) => tech.append(el("span", "chip", t)));

    const links = el("div", "links");
    for (const link of p.links) {
        const a = el("a", "pushBtn", link.label);
        a.href = link.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        links.append(a);
    }

    page.append(head, el("p", "pageDesc", p.description), el("div", "pageLabel", "Built with"), tech, el("div", "pageLabel", "Links"), links);
    content.replaceChildren(page);
    select({ project: p });
}

// =====================================================================
// Selection: command bar + details pane
// =====================================================================

function select(target) {
    selected = target;
    const p = target?.project;
    const site = target?.site;

    openBtn.disabled = !target || (current.project && p);
    websiteBtn.disabled = !(p && websiteOf(p)) && !site;
    githubBtn.disabled = !(p && githubOf(p));

    if (p) showDetails(PROJECT_ICON, p.name, [`${p.tech.join(", ")} project${p.status ? ` · ${p.status}` : ""}`, p.tagline]);
    else if (site) showDetails(site.icon || SITE_ICON, site.name, ["Website", site.description]);
    else if (current && !current.project) showFolderDetails(current.view, content.querySelectorAll(".item").length);
}

function showDetails(icon, name, lines) {
    details.replaceChildren();
    const img = el("img");
    img.src = icon;
    img.alt = "";
    const text = el("div");
    text.append(el("div", "detailsName", name));
    lines.forEach((line) => text.append(el("div", "detailsLine", line)));
    details.append(img, text);
}

function showFolderDetails(view, count) {
    showDetails(view === "sites" ? SITE_ICON : PROJECT_ICON, `${count} item${count === 1 ? "" : "s"}`,
        [view === "sites" ? "My live websites and subdomains" : `Things ${PROFILE.handle} has built`]);
}

openBtn.addEventListener("click", () => selected && openTarget(selected));
websiteBtn.addEventListener("click", () => {
    if (selected?.site) openUrl(selected.site.url);
    else if (selected?.project) openUrl(websiteOf(selected.project));
});
githubBtn.addEventListener("click", () => selected?.project && openUrl(githubOf(selected.project)));

// =====================================================================
// Start
// =====================================================================

// opened from the start menu search on one project: projects.html#rustyac
const startId = decodeURIComponent(location.hash.slice(1));
if (PROJECTS.some((p) => p.id === startId)) {
    current = { view: "featured" };   // so Back goes to the Featured folder
    go({ project: startId });
} else {
    go({ view: "featured" });
}

// the desktop asks to show a project while this window is already open
window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    if (event.data?.type === "showProject" && PROJECTS.some((p) => p.id === event.data.id)) {
        go({ project: event.data.id });
    }
});
