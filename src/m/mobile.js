// Phone version of the Windows 7 desktop.
// Uses the same app pages as the desktop site, but every window opens full screen,
// one at a time, and icons open with a single tap.
import { PROJECTS, SITES, needsNewTab } from "../data/site.js";
import { askShutdown, askNewTab } from "../messageBox.js";

const $ = (id) => document.getElementById(id);
const desktop = document.querySelector(".windows7");
const startMenu = $("startMenu");
const startMenuButton = $("startMenuButton");

// =====================================================================
// Apps (same pages as the desktop site)
// =====================================================================

const apps = {
    internetExplorer: { title: "Internet Explorer", url: "/apps/internetExplorer/internetExplorer.html", icon: "/icons/IE.png", button: $("internetExplorerButton") },
    mediaPlayer: { title: "Windows Media Player", url: "/apps/mediaPlayer/mediaPlayer.html", icon: "/icons/mediaPlayer.png", button: $("mediaPlayerButton") },
    computer: { title: "Computer", url: "/apps/computer/computer.html", icon: "/icons/computer.png" },
    projects: { title: "Projects", url: "/apps/projects/projects.html", icon: "/icons/folder-projects.png" },
    aboutMe: { title: "About Me.txt - Notepad", url: "/apps/notepad/notepad.html", icon: "/icons/notepad.png" },
    cmd: { title: "Command Prompt", url: "/apps/cmd/cmd.html", icon: "/icons/cmd.png" },
};

let activeApp = null;

for (const [name, app] of Object.entries(apps)) {
    const frame = document.createElement("iframe");
    frame.className = "appFrame";
    frame.title = app.title;
    desktop.appendChild(frame);
    app.frame = frame;
    app.open = false;
    // tell the page it's maximized, so it draws square corners and the restore button
    frame.addEventListener("load", () => {
        frame.contentWindow?.postMessage({ type: "windowState", maximized: true }, location.origin);
    });
    app.button?.addEventListener("click", () => taskbarClick(name));
}

function addTaskbarButton(name) {
    const app = apps[name];
    if (app.button) return;
    const button = document.createElement("button");
    button.className = "taskbarApp";
    button.setAttribute("aria-label", app.title);
    const img = document.createElement("img");
    img.src = app.icon;
    img.className = "taskbarIcon";
    img.alt = "";
    button.appendChild(img);
    button.addEventListener("click", () => taskbarClick(name));
    $("taskButtons").appendChild(button);
    app.button = button;
    app.temporaryButton = true;
}

// only one window is shown at a time on a phone
function openApp(name, hash = "") {
    const app = apps[name];
    if (!app.open) {
        app.frame.src = app.url + hash;
        app.open = true;
        addTaskbarButton(name);
        app.button.classList.add("open");
    }
    for (const other of Object.values(apps)) other.frame.classList.toggle("visible", other === app);
    activeApp = name;
    closeStartMenu();
}

function minimizeApp(name) {
    apps[name].frame.classList.remove("visible");
    if (activeApp === name) activeApp = null;
}

function closeApp(name) {
    const app = apps[name];
    app.frame.classList.remove("visible");
    app.frame.src = "about:blank";
    app.open = false;
    if (app.temporaryButton) {
        app.button.remove();
        app.button = null;
        app.temporaryButton = false;
    } else {
        app.button.classList.remove("open");
    }
    if (activeApp === name) activeApp = null;
}

// a message for an app's page, sent once it has loaded if it wasn't open yet
function sendToApp(name, message, hash = "") {
    const app = apps[name];
    if (app.open) {
        app.frame.contentWindow?.postMessage(message, location.origin);
        openApp(name);
    } else {
        app.frame.addEventListener("load", () => app.frame.contentWindow?.postMessage(message, location.origin), { once: true });
        openApp(name, hash);
    }
}

// website shortcuts open in Internet Explorer (a new tab if it's already open)
function openInIE(url) {
    if (needsNewTab(url)) return askNewTab(url);
    const ie = apps.internetExplorer;
    if (ie.open) {
        ie.frame.contentWindow?.postMessage({ type: "openUrl", url }, location.origin);
        openApp("internetExplorer");
    } else {
        openApp("internetExplorer", "#" + encodeURIComponent(url));
    }
}

function taskbarClick(name) {
    if (activeApp === name) minimizeApp(name);
    else openApp(name);
}

function openProject(id) {
    const app = apps.projects;
    if (app.open) {
        app.frame.contentWindow?.postMessage({ type: "showProject", id }, location.origin);
        openApp("projects");
    } else {
        openApp("projects", "#" + encodeURIComponent(id));
    }
}

// messages from the app pages (their caption buttons live inside the iframe)
window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    const data = event.data;
    if (!data || !apps[data.app]) return;
    switch (data.action) {
        case "close": closeApp(data.app); break;
        case "minimize": minimizeApp(data.app); break;
        case "openApp": if (apps[data.target]) openApp(data.target); break;
        case "openProject": openProject(data.id); break;
        case "openUrl": if (/^https:\/\//.test(data.url)) openInIE(data.url); break;
        case "playMedia": sendToApp("mediaPlayer", { type: "playMedia", files: data.files, index: data.index }); break;
        case "focus": closeStartMenu(); break;
        // maximize / move / resize do nothing: windows are always full screen here
    }
});

// =====================================================================
// Desktop icons: one tap opens
// =====================================================================

// website shortcuts, from SITES in data/site.js
for (const site of SITES) {
    const button = document.createElement("button");
    button.className = "desktopIcon shortcut";
    button.dataset.url = site.url;
    const img = document.createElement("img");
    img.src = site.icon;
    img.alt = "";
    img.draggable = false;
    const label = document.createElement("span");
    label.className = "desktopLabel";
    label.textContent = site.label;
    button.append(img, label);
    $("desktopIcons").appendChild(button);
}

for (const icon of document.querySelectorAll(".desktopIcon")) {
    icon.addEventListener("click", () => (icon.dataset.url ? openInIE(icon.dataset.url) : openApp(icon.dataset.app)));
}

// show desktop strip: hide whatever's open
$("showDesktop").addEventListener("click", () => {
    if (activeApp) minimizeApp(activeApp);
    closeStartMenu();
});

// =====================================================================
// Start menu
// =====================================================================

const startSearch = $("startSearch");
const appList = $("appList");
const searchResults = $("searchResults");

function closeStartMenu() {
    startMenu.classList.remove("visible");
    startSearch.value = "";
    showSearchResults("");
}

startMenuButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (startMenu.classList.contains("visible")) closeStartMenu();
    else startMenu.classList.add("visible");
});

// tap outside the menu closes it
document.addEventListener("pointerdown", (event) => {
    if (startMenu.classList.contains("visible") && !startMenu.contains(event.target) && !startMenuButton.contains(event.target)) {
        closeStartMenu();
    }
});

for (const el of startMenu.querySelectorAll("[data-open]")) {
    el.addEventListener("click", (event) => {
        event.preventDefault();
        openApp(el.dataset.open);
    });
}

for (const a of startMenu.querySelectorAll("a[target=_blank]")) a.addEventListener("click", closeStartMenu);

$("desktopSiteLink").addEventListener("click", () => {
    try { localStorage.setItem("preferDesktop", "1"); } catch { /* still go */ }
});

$("shutdownButton").addEventListener("click", () => {
    closeStartMenu();
    askShutdown();
});

// ----- search (same as the desktop site) -----

function resultItem(icon, name, onOpen) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.className = "appItem";
    const img = document.createElement("img");
    img.className = "appIcon";
    img.src = icon;
    img.alt = "";
    const span = document.createElement("span");
    span.className = "appName";
    span.textContent = name;
    button.append(img, span);
    button.addEventListener("click", () => {
        onOpen();
        closeStartMenu();
    });
    li.appendChild(button);
    return li;
}

function resultHeader(text, count) {
    const li = document.createElement("li");
    li.className = "resultHeader";
    li.textContent = `${text} (${count})`;
    return li;
}

function showSearchResults(query) {
    const q = query.trim().toLowerCase();
    appList.hidden = Boolean(q);
    searchResults.hidden = !q;
    if (!q) return;

    const hit = (...texts) => texts.some((t) => t && t.toLowerCase().includes(q));
    const programs = Object.entries(apps).filter(([, app]) => hit(app.title));
    const projects = PROJECTS.filter((p) => hit(p.name, p.tagline, p.tech.join(" ")));
    const sites = SITES.filter((s) => hit(s.name, s.description));

    searchResults.replaceChildren();
    if (programs.length) {
        searchResults.appendChild(resultHeader("Programs", programs.length));
        for (const [name, app] of programs) searchResults.appendChild(resultItem(app.icon, app.title.replace(" - Notepad", ""), () => openApp(name)));
    }
    if (projects.length) {
        searchResults.appendChild(resultHeader("Projects", projects.length));
        for (const p of projects) searchResults.appendChild(resultItem("/icons/folder-projects.png", p.name, () => openProject(p.id)));
    }
    if (sites.length) {
        searchResults.appendChild(resultHeader("Websites", sites.length));
        for (const s of sites) searchResults.appendChild(resultItem(s.icon, s.label, () => openInIE(s.url)));
    }
    if (!programs.length && !projects.length && !sites.length) {
        const li = document.createElement("li");
        li.className = "noResults";
        li.textContent = "No items match your search.";
        searchResults.appendChild(li);
    }
}

startSearch.addEventListener("input", () => showSearchResults(startSearch.value));
startSearch.addEventListener("keydown", (event) => {
    if (event.key === "Enter") searchResults.querySelector("button")?.click();
});

// =====================================================================
// Clock
// =====================================================================

function updateClock() {
    const now = new Date();
    $("clockTime").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    $("clockDate").textContent = now.toLocaleDateString([], { month: "numeric", day: "numeric", year: "numeric" });
}

updateClock();
setInterval(updateClock, 10000);
