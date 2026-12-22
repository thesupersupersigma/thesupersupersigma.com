import { PROJECTS, SITES, needsNewTab } from "./data/site.js";
import { askShutdown, askNewTab } from "./messageBox.js";

const startMenuButton = document.getElementById("startMenuButton");
const startMenu = document.getElementById("startMenu");
const internetExplorerButton = document.getElementById("internetExplorerButton");
const mediaPlayerButton = document.getElementById("mediaPlayerButton");
const shutdownButton = document.querySelector(".shutdownButton");

// Start menu
startMenuButton.addEventListener("click", function () {
    startMenu.classList.toggle("visible");
});

// Apps

// ----- App windows -----
// Every app is its own page loaded into an iframe. The window frame (glass, caption
// buttons) is drawn inside the app page; this code opens/closes/moves the iframes.
// To add an app: add an entry here and its page in vite.config.mjs.
// Apps with a "button" are pinned to the taskbar; apps without one get a taskbar
// button while they're open (like Win7), using their "icon".

const desktop = document.querySelector(".windows7");
const TASKBAR_HEIGHT = 50;

const apps = {
    internetExplorer: {
        title: "Internet Explorer",
        url: "/apps/internetExplorer/internetExplorer.html",
        button: internetExplorerButton,
        startItem: document.getElementById("startInternetExplorer"),
        rect: { x: 150, y: 60, w: 900, h: 600 },   // starting position + size
        minW: 420,
        minH: 260,
    },
    mediaPlayer: {
        title: "Windows Media Player",
        url: "/apps/mediaPlayer/mediaPlayer.html",
        button: mediaPlayerButton,
        startItem: document.getElementById("startMediaPlayer"),
        rect: { x: 190, y: 40, w: 1040, h: 640 },
        minW: 640,
        minH: 420,
    },
    computer: {
        title: "Computer",
        url: "/apps/computer/computer.html",
        icon: "/icons/computer.png",
        rect: { x: 140, y: 70, w: 860, h: 560 },
        minW: 520,
        minH: 340,
    },
    projects: {
        title: "Projects",
        url: "/apps/projects/projects.html",
        icon: "/icons/folder-projects.png",
        startItem: document.getElementById("startProjects"),
        rect: { x: 170, y: 50, w: 900, h: 580 },
        minW: 560,
        minH: 360,
    },
    aboutMe: {
        title: "About Me.txt - Notepad",
        url: "/apps/notepad/notepad.html",
        icon: "/icons/notepad.png",
        startItem: document.getElementById("startAboutMe"),
        rect: { x: 260, y: 90, w: 640, h: 480 },
        minW: 320,
        minH: 220,
    },
    cmd: {
        title: "Command Prompt",
        url: "/apps/cmd/cmd.html",
        icon: "/icons/cmd.png",
        startItem: document.getElementById("startCmd"),
        rect: { x: 220, y: 120, w: 760, h: 440 },
        minW: 400,
        minH: 220,
    },
};

let topZ = 500;          // windows live between 500 and 999 (taskbar/start menu are 1000)
let activeApp = null;    // the window that's currently in front
let dragging = null;     // the move/resize in progress, if any

// make one iframe per app
for (const [name, app] of Object.entries(apps)) {
    const frame = document.createElement("iframe");
    frame.className = "appFrame";
    frame.title = app.title;
    desktop.appendChild(frame);

    app.frame = frame;
    app.open = false;
    app.maximized = false;
    fitOnScreen(app);
    applyRect(app);

    // tell the page whether it's maximized once it loads
    frame.addEventListener("load", () => sendState(name));

    app.button?.addEventListener("click", () => taskbarClick(name));
    app.startItem?.addEventListener("click", () => {
        openApp(name);
        startMenu.classList.remove("visible");
    });
}

function fitOnScreen(app) {
    const r = app.rect;
    const maxH = window.innerHeight - TASKBAR_HEIGHT;
    r.w = Math.max(app.minW, Math.min(r.w, window.innerWidth));
    r.h = Math.max(app.minH, Math.min(r.h, maxH));
    r.x = Math.min(Math.max(r.x, 0), Math.max(0, window.innerWidth - r.w));
    r.y = Math.min(Math.max(r.y, 0), Math.max(0, maxH - r.h));
}

function applyRect(app) {
    const r = app.maximized
        ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - TASKBAR_HEIGHT }
        : app.rect;
    app.frame.style.left = r.x + "px";
    app.frame.style.top = r.y + "px";
    app.frame.style.width = r.w + "px";
    app.frame.style.height = r.h + "px";
    app.frame.classList.toggle("maximized", app.maximized);
}

function sendState(name) {
    const app = apps[name];
    app.frame.contentWindow?.postMessage({ type: "windowState", maximized: app.maximized }, location.origin);
}

function focusApp(name) {
    topZ++;
    if (topZ > 990) {
        // renumber every window in its current order so we never reach the taskbar's 1000
        const order = Object.values(apps).sort((a, b) => (Number(a.frame.style.zIndex) || 0) - (Number(b.frame.style.zIndex) || 0));
        order.forEach((app, i) => { app.frame.style.zIndex = 500 + i; });
        topZ = 500 + order.length;
    }
    apps[name].frame.style.zIndex = topZ;
    activeApp = name;
}

// apps that aren't pinned get a taskbar button only while they're open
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
    document.querySelector(".taskbar .buttons").appendChild(button);
    app.button = button;
    app.temporaryButton = true;
}

// ----- Window animations (open, close, minimize, restore, maximize) -----
// The real state (open, visible, maximized) changes right away; these only play on top of it.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const AERO_EASE = "cubic-bezier(0.1, 0.9, 0.2, 1)";

function stopAnimation(app) {
    clearTimeout(app.readyTimer);
    app.onReady = null;
    app.animation?.cancel();
    app.animation = null;
    app.frame.classList.remove("leaving", "waiting");
}

function animateWindow(app, keyframes, duration, easing, done) {
    stopAnimation(app);
    if (reducedMotion.matches) {
        done?.();
        return;
    }
    const animation = app.frame.animate(keyframes, { duration, easing });
    app.animation = animation;
    animation.onfinish = () => {
        if (app.animation !== animation) return;   // something newer took over
        app.animation = null;
        done?.();
    };
}

// a window that's going away stays on screen (class "leaving") until its animation ends
function animateOut(app, keyframes, duration, done) {
    animateWindow(app, keyframes, duration, "ease-in", () => {
        app.frame.classList.remove("leaving");
        done?.();
    });
    if (app.animation) app.frame.classList.add("leaving");
}

const OPEN_FROM = { opacity: 0, transform: "perspective(1200px) rotateX(4deg) scale(0.9)" };
const SHOWN = { opacity: 1, transform: "none" };

// shrunk down onto its own taskbar button
function atTaskbarButton(app) {
    const b = app.button.getBoundingClientRect();
    const r = app.maximized
        ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight - TASKBAR_HEIGHT }
        : app.rect;
    const dx = b.left + b.width / 2 - (r.x + r.w / 2);
    const dy = b.top + b.height / 2 - (r.y + r.h / 2);
    return { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.15)` };
}

// after the window's size changed: play it from where it was to where it is now
function animateFrom(app, old) {
    stopAnimation(app);
    const now = app.frame.getBoundingClientRect();
    if (!now.width || !old.width) return;
    animateWindow(app, [
        {
            transformOrigin: "0 0",
            transform: `translate(${old.left - now.left}px, ${old.top - now.top}px) scale(${old.width / now.width}, ${old.height / now.height})`,
        },
        { transformOrigin: "0 0", transform: "none" },
    ], 220, AERO_EASE);
}

// hash: optional "#something" for the app's page (e.g. "#rustyac" opens that project)
function openApp(name, hash = "") {
    const app = apps[name];
    const wasVisible = app.frame.classList.contains("visible");
    if (!app.open) {
        stopAnimation(app);
        applyRect(app);
        app.frame.src = app.url + hash;
        app.open = true;
        addTaskbarButton(name);
        app.button.classList.add("open");
        // stay invisible until the page has drawn its window, then play the opening
        app.frame.classList.add("waiting");
        app.onReady = () => animateWindow(app, [OPEN_FROM, SHOWN], 260, AERO_EASE);
        app.readyTimer = setTimeout(() => app.onReady?.(), 700);   // in case the page never says it's ready
    } else if (!wasVisible) {
        animateWindow(app, [atTaskbarButton(app), SHOWN], 260, AERO_EASE);
    }
    app.frame.classList.add("visible");
    focusApp(name);
}

// a message for an app's page. If the app isn't open yet, it's sent once the page has loaded.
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

// websites open in Internet Explorer: a new tab if it's already open,
// otherwise IE starts on that page instead of its home page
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

function minimizeApp(name) {
    const app = apps[name];
    if (app.frame.classList.contains("visible")) animateOut(app, [SHOWN, atTaskbarButton(app)], 230);
    app.frame.classList.remove("visible");   // hidden, but still running
    if (activeApp === name) activeApp = null;
}

function closeApp(name) {
    const app = apps[name];
    const unload = () => {
        app.frame.src = "about:blank";       // unloads the app
        applyRect(app);
    };
    app.open = false;
    app.maximized = false;
    if (app.frame.classList.contains("visible")) animateOut(app, [SHOWN, OPEN_FROM], 170, unload);
    else unload();
    app.frame.classList.remove("visible");
    if (app.temporaryButton) {
        app.button.remove();
        app.button = null;
        app.temporaryButton = false;
    } else {
        app.button.classList.remove("open");
    }
    if (activeApp === name) activeApp = null;
}

function toggleMaximize(name) {
    const app = apps[name];
    const old = app.frame.getBoundingClientRect();
    app.maximized = !app.maximized;
    applyRect(app);
    sendState(name);
    animateFrom(app, old);
}

// taskbar button works like Win7: open -> minimize if in front -> bring to front / restore
function taskbarClick(name) {
    const app = apps[name];
    const visible = app.frame.classList.contains("visible");
    if (!app.open || !visible) openApp(name);
    else if (activeApp === name) minimizeApp(name);
    else focusApp(name);
}

// move / resize, driven by the window's own drag messages
function dragMove(dx, dy) {
    const app = apps[dragging.name];
    const s = dragging.startRect;
    const r = { ...s };

    if (dragging.mode === "move") {
        r.x = s.x + dx;
        r.y = s.y + dy;
    } else {
        const edge = dragging.edge;
        if (edge.includes("e")) r.w = Math.max(app.minW, s.w + dx);
        if (edge.includes("s")) r.h = Math.max(app.minH, s.h + dy);
        if (edge.includes("w")) { r.w = Math.max(app.minW, s.w - dx); r.x = s.x + (s.w - r.w); }
        if (edge.includes("n")) { r.h = Math.max(app.minH, s.h - dy); r.y = s.y + (s.h - r.h); }
    }

    // keep the top of the window on screen so you can always grab it again
    r.y = Math.max(0, Math.min(r.y, window.innerHeight - TASKBAR_HEIGHT - 30));
    app.rect = r;
    applyRect(app);

    // Aero Snap: where the mouse is on the page = where the window is + where you grabbed it
    if (dragging.mode === "move") {
        const px = s.x + dragging.grabX + dx;
        const py = s.y + dragging.grabY + dy;
        dragging.snap = px <= 2 ? "left" : px >= window.innerWidth - 3 ? "right" : py <= 2 ? "top" : null;
        showSnapPreview(dragging.snap);
    }
}

// ----- Aero Snap -----
// drag a window to the left/right edge to fill that half, to the top to maximize.
// dragging a snapped window away puts it back to its old size.

const snapPreview = document.createElement("div");
snapPreview.className = "snapPreview";
desktop.appendChild(snapPreview);

function snapRect(side) {
    const h = window.innerHeight - TASKBAR_HEIGHT;
    const half = Math.round(window.innerWidth / 2);
    if (side === "left") return { x: 0, y: 0, w: half, h };
    if (side === "right") return { x: window.innerWidth - half, y: 0, w: half, h };
    return { x: 0, y: 0, w: window.innerWidth, h };
}

function showSnapPreview(side) {
    if (!side) {
        snapPreview.classList.remove("visible");
        return;
    }
    const r = snapRect(side);
    Object.assign(snapPreview.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    snapPreview.classList.add("visible");
}

function startDrag(data) {
    const app = apps[data.app];
    // un-snap: go back to the old size, keeping the same spot under the mouse
    if (data.mode === "move" && app.snappedFrom) {
        const old = app.snappedFrom;
        const ratio = (data.grabX ?? 0) / app.rect.w;
        app.rect = { x: app.rect.x + data.grabX - Math.round(old.w * ratio), y: app.rect.y, w: old.w, h: old.h };
        data.grabX = Math.round(old.w * ratio);
        app.snappedFrom = null;
        applyRect(app);
    }
    dragging = {
        name: data.app, mode: data.mode, edge: data.edge || "",
        startRect: { ...app.rect }, grabX: data.grabX ?? 0, grabY: data.grabY ?? 0, snap: null,
    };
}

function endWindowDrag() {
    if (!dragging) return;
    const app = apps[dragging.name];
    if (dragging.snap === "top") {
        app.rect = dragging.startRect;
        toggleMaximize(dragging.name);
    } else if (dragging.snap) {
        app.snappedFrom = { ...dragging.startRect };
        const old = app.frame.getBoundingClientRect();
        app.rect = snapRect(dragging.snap);
        applyRect(app);
        animateFrom(app, old);
    }
    showSnapPreview(null);
    dragging = null;
}

// messages from the app windows (their buttons and drag areas live inside the iframe)
window.addEventListener("message", function (event) {
    if (event.origin !== location.origin) return;   // ignore messages from other sites
    const data = event.data;
    if (!data || !apps[data.app]) return;

    switch (data.action) {
        // the app's page has drawn its window: play the opening animation
        case "ready": apps[data.app].onReady?.(); break;
        case "close": closeApp(data.app); break;
        // one app asking to open another (e.g. typing "about" in Command Prompt)
        case "openApp":
            if (apps[data.target]) openApp(data.target);
            break;
        case "openProject":
            openProject(data.id);
            break;
        // Computer opening a website shortcut
        case "openUrl":
            if (/^https:\/\//.test(data.url)) openInIE(data.url);
            break;
        // Computer playing songs/videos from the media server
        case "playMedia":
            sendToApp("mediaPlayer", { type: "playMedia", files: data.files, index: data.index });
            break;
        case "minimize": minimizeApp(data.app); break;
        case "maximize": toggleMaximize(data.app); break;
        case "focus":
            focusApp(data.app);
            startMenu.classList.remove("visible");
            break;
        case "dragStart":
            startDrag(data);
            break;
        case "dragMove":
            if (dragging) dragMove(data.dx, data.dy);
            break;
        case "dragEnd":
            endWindowDrag();
            break;
    }
});

// keep maximized windows filling the screen when the browser is resized
window.addEventListener("resize", function () {
    for (const app of Object.values(apps)) {
        if (app.maximized) applyRect(app);
    }
});

shutdownButton.addEventListener("click", function () {
    startMenu.classList.remove("visible");
    askShutdown();
});

// ----- Desktop icons -----
// Win7-style: icons sit on a grid (filled top-to-bottom, then the next column),
// drag one and it snaps to the nearest free spot when dropped, double-click opens it.
// Where you put them is remembered in this browser (localStorage).

const desktopIconsEl = document.getElementById("desktopIcons");
// one shortcut per site in data/site.js, after the app icons
for (const site of SITES) {
    const button = document.createElement("button");
    button.className = "desktopIcon shortcut";
    button.dataset.url = site.url;
    button.title = `${site.description}\n${site.url.replace(/^https:\/\//, "")}`;
    const icon = document.createElement("img");
    icon.src = site.icon;
    icon.alt = "";
    icon.draggable = false;
    const label = document.createElement("span");
    label.className = "desktopLabel";
    label.textContent = site.label;
    button.append(icon, label);
    desktopIconsEl.appendChild(button);
}

const desktopIcons = [...desktopIconsEl.querySelectorAll(".desktopIcon")];

// what an icon's spot is saved under: the app name, or the shortcut's address
const iconKey = (icon) => icon.dataset.app || icon.dataset.url;

function openIcon(icon) {
    if (icon.dataset.url) openInIE(icon.dataset.url);
    else if (apps[icon.dataset.app]) openApp(icon.dataset.app);
}
const ICON_POSITIONS_KEY = "desktopIconPositions";

const iconCell = new Map();      // icon element -> { col, row }
let iconDrag = null;             // the drag in progress, if any
let justDragged = false;         // so a drag doesn't also count as a click

// grid sizes come from the CSS variables on .desktopIcons
function gridMetrics() {
    const css = getComputedStyle(desktopIconsEl);
    const px = (name) => parseFloat(css.getPropertyValue(name)) || 0;
    const m = { cellW: px("--cellW"), cellH: px("--cellH"), gridX: px("--gridX"), gridY: px("--gridY") };
    m.cols = Math.max(1, Math.floor((desktopIconsEl.clientWidth - m.gridX) / m.cellW));
    m.rows = Math.max(1, Math.floor((desktopIconsEl.clientHeight - m.gridY) / m.cellH));
    return m;
}

function cellToPixels(col, row, m) {
    return { x: m.gridX + col * m.cellW + 2, y: m.gridY + row * m.cellH };
}

function moveIconTo(icon, x, y) {
    icon.style.transform = `translate(${x}px, ${y}px)`;
}

function isCellFree(col, row, ignore) {
    for (const [icon, cell] of iconCell) {
        if (icon !== ignore && cell.col === col && cell.row === row) return false;
    }
    return true;
}

// closest empty cell to (col, row), searching outward
function nearestFreeCell(col, row, ignore, m) {
    col = Math.min(Math.max(col, 0), m.cols - 1);
    row = Math.min(Math.max(row, 0), m.rows - 1);
    let best = null;
    let bestDist = Infinity;
    const maxRing = Math.max(m.cols, m.rows);
    for (let ring = 0; ring <= maxRing; ring++) {
        for (let c = col - ring; c <= col + ring; c++) {
            for (let r = row - ring; r <= row + ring; r++) {
                if (Math.max(Math.abs(c - col), Math.abs(r - row)) !== ring) continue;   // only this ring
                if (c < 0 || r < 0 || c >= m.cols || r >= m.rows) continue;
                if (!isCellFree(c, r, ignore)) continue;
                const dist = (c - col) ** 2 + (r - row) ** 2;
                if (dist < bestDist) { best = { col: c, row: r }; bestDist = dist; }
            }
        }
        if (best) return best;
    }
    return { col, row };   // desktop completely full: stack it
}

// first empty cell in Win7 order: down the first column, then the next column
function firstFreeCell(ignore, m) {
    for (let c = 0; c < m.cols; c++) {
        for (let r = 0; r < m.rows; r++) {
            if (isCellFree(c, r, ignore)) return { col: c, row: r };
        }
    }
    return { col: 0, row: 0 };
}

function loadIconPositions() {
    try {
        return JSON.parse(localStorage.getItem(ICON_POSITIONS_KEY)) || {};
    } catch {
        return {};
    }
}

function saveIconPositions() {
    const data = {};
    for (const [icon, cell] of iconCell) data[iconKey(icon)] = cell;
    try {
        localStorage.setItem(ICON_POSITIONS_KEY, JSON.stringify(data));
    } catch {
        // storage blocked (private window etc.): positions just won't be remembered
    }
}

// place every icon: remembered spot if it still fits, otherwise the next free one
function layoutDesktopIcons() {
    const m = gridMetrics();
    const saved = loadIconPositions();
    const previous = new Map(iconCell);
    iconCell.clear();

    for (const icon of desktopIcons) {
        const wanted = previous.get(icon) || saved[iconKey(icon)];
        const cell = wanted ? nearestFreeCell(wanted.col, wanted.row, icon, m) : firstFreeCell(icon, m);
        iconCell.set(icon, cell);
        const { x, y } = cellToPixels(cell.col, cell.row, m);
        moveIconTo(icon, x, y);
    }
}

function selectDesktopIcon(icon) {
    for (const i of desktopIcons) i.classList.toggle("selected", i === icon);
}

for (const icon of desktopIcons) {
    icon.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        startMenu.classList.remove("visible");
        selectDesktopIcon(icon);
        const cell = iconCell.get(icon);
        const start = cellToPixels(cell.col, cell.row, gridMetrics());
        iconDrag = { icon, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin: start, moved: false };
        icon.setPointerCapture(event.pointerId);
    });

    icon.addEventListener("pointermove", (event) => {
        if (!iconDrag || iconDrag.icon !== icon) return;
        const dx = event.clientX - iconDrag.startX;
        const dy = event.clientY - iconDrag.startY;
        if (!iconDrag.moved && Math.hypot(dx, dy) < 5) return;   // small wiggles are still a click
        iconDrag.moved = true;
        icon.classList.add("dragging");
        moveIconTo(icon, iconDrag.origin.x + dx, iconDrag.origin.y + dy);
    });

    const endDrag = (event) => {
        if (!iconDrag || iconDrag.icon !== icon) return;
        if (icon.hasPointerCapture(event.pointerId)) icon.releasePointerCapture(event.pointerId);

        if (iconDrag.moved) {
            // snap to the closest grid cell (or the nearest free one if it's taken)
            const m = gridMetrics();
            const x = iconDrag.origin.x + (event.clientX - iconDrag.startX);
            const y = iconDrag.origin.y + (event.clientY - iconDrag.startY);
            const cell = nearestFreeCell(Math.round((x - m.gridX - 2) / m.cellW), Math.round((y - m.gridY) / m.cellH), icon, m);
            iconCell.set(icon, cell);
            const snapped = cellToPixels(cell.col, cell.row, m);
            moveIconTo(icon, snapped.x, snapped.y);
            icon.classList.remove("dragging");
            saveIconPositions();
            justDragged = true;
            setTimeout(() => { justDragged = false; }, 0);
        }
        iconDrag = null;
    };
    icon.addEventListener("pointerup", endDrag);
    icon.addEventListener("pointercancel", endDrag);

    // double-click (or Enter) opens the app
    icon.addEventListener("dblclick", () => {
        if (!justDragged) openIcon(icon);
    });
    icon.addEventListener("keydown", (event) => {
        if (event.key === "Enter") openIcon(icon);
    });
}

// clicking empty desktop clears the selection and closes the start menu
desktopIconsEl.addEventListener("pointerdown", (event) => {
    if (event.target === desktopIconsEl) {
        selectDesktopIcon(null);
        startMenu.classList.remove("visible");
    }
});

// re-fit the grid when the browser window changes size
window.addEventListener("resize", layoutDesktopIcons);
layoutDesktopIcons();

// ----- Taskbar clock -----
const clockTime = document.getElementById("clockTime");
const clockDate = document.getElementById("clockDate");

function updateClock() {
    const now = new Date();
    clockTime.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    clockDate.textContent = now.toLocaleDateString([], { month: "numeric", day: "numeric", year: "numeric" });
    // full date on hover, like Win7's tooltip
    document.getElementById("clock").title = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

updateClock();
setInterval(updateClock, 10000);

// ----- Show desktop (the strip at the far right) -----
// first click hides every open window, the next click brings the same ones back
let hiddenByShowDesktop = [];

document.getElementById("showDesktop").addEventListener("click", function () {
    startMenu.classList.remove("visible");
    const showing = Object.keys(apps).filter((name) => apps[name].frame.classList.contains("visible"));

    if (showing.length) {
        hiddenByShowDesktop = showing;
        showing.forEach(minimizeApp);
    } else {
        hiddenByShowDesktop.filter((name) => apps[name].open).forEach(openApp);
        hiddenByShowDesktop = [];
    }
});

// ----- Opening a specific project -----
// opens the Projects window straight on one project's page
function openProject(id) {
    const app = apps.projects;
    if (app.open) {
        app.frame.contentWindow?.postMessage({ type: "showProject", id }, location.origin);
        openApp("projects");
    } else {
        openApp("projects", "#" + encodeURIComponent(id));
    }
}

// ----- Start menu: links that open apps, search, closing -----

function closeStartMenu() {
    startMenu.classList.remove("visible");
    startSearch.value = "";
    showSearchResults("");
}

// anything with data-open="appName" (right-side links, profile picture) opens that app
for (const el of startMenu.querySelectorAll("[data-open]")) {
    el.addEventListener("click", (event) => {
        event.preventDefault();
        openApp(el.dataset.open);
        closeStartMenu();
    });
}

// normal links in the start menu close it too
for (const a of startMenu.querySelectorAll("a[target=_blank]")) {
    a.addEventListener("click", closeStartMenu);
}

// ----- Start menu: the profile picture fades into the icon of the link you're hovering -----
// keys are the links' text. A link that isn't listed here just keeps the profile picture.
const START_ICONS = {
    "thesupersupersigma": "/icons/user-folder.png",
    "Documents": "/icons/library-documents.png",
    "Pictures": "/icons/folder-pictures.png",
    "Music": "/icons/folder-music.png",
    "Games": "/icons/games.png",
    "Computer": "/icons/computer.png",
    "Help and Support": "/icons/help.png",
};

const startIconStack = document.createElement("div");
startIconStack.className = "startIconStack";
startMenu.appendChild(startIconStack);

for (const link of startMenu.querySelectorAll(".rightItem")) {
    const src = START_ICONS[link.textContent.trim()];
    if (!src) continue;
    // one image per link, stacked on top of each other, so moving between links cross-fades
    const icon = document.createElement("img");
    icon.src = src;
    icon.alt = "";
    startIconStack.appendChild(icon);

    const show = (on) => {
        icon.classList.toggle("shown", on);
        startMenu.classList.toggle("showingIcon", Boolean(startIconStack.querySelector(".shown")));
    };
    link.addEventListener("mouseenter", () => show(true));
    link.addEventListener("mouseleave", () => show(false));
    link.addEventListener("focus", () => { if (link.matches(":focus-visible")) show(true); });
    link.addEventListener("blur", () => show(false));
}

// typing in the search box replaces the program list with results, like Win7
const startSearch = document.getElementById("startSearch");
const appList = document.getElementById("appList");
const searchResults = document.getElementById("searchResults");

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
        for (const [name, app] of programs) {
            const icon = app.icon || app.button?.querySelector("img")?.src || "/icons/IE.png";
            searchResults.appendChild(resultItem(icon, app.title.replace(" - Notepad", ""), () => openApp(name)));
        }
    }
    if (projects.length) {
        searchResults.appendChild(resultHeader("Projects", projects.length));
        for (const p of projects) {
            searchResults.appendChild(resultItem("/icons/folder-projects.png", p.name, () => openProject(p.id)));
        }
    }
    if (sites.length) {
        searchResults.appendChild(resultHeader("Websites", sites.length));
        for (const s of sites) {
            searchResults.appendChild(resultItem(s.icon, s.label, () => openInIE(s.url)));
        }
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
    if (event.key === "Escape") closeStartMenu();
});

// opening the start menu puts the cursor in the search box, like Win7
startMenuButton.addEventListener("click", () => {
    if (startMenu.classList.contains("visible")) setTimeout(() => startSearch.focus(), 0);
    else closeStartMenu();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeStartMenu();
        hideContextMenu();
    }
});

// ----- Desktop right-click menu -----

const contextMenu = document.createElement("div");
contextMenu.className = "contextMenu";
contextMenu.hidden = true;
desktop.appendChild(contextMenu);

function showContextMenu(x, y, items) {
    contextMenu.replaceChildren();
    for (const item of items) {
        if (item === "-") {
            const sep = document.createElement("div");
            sep.className = "contextSep";
            contextMenu.appendChild(sep);
            continue;
        }
        const button = document.createElement("button");
        button.className = "contextItem" + (item.bold ? " bold" : "");
        button.textContent = item.label;
        button.disabled = !item.run;
        if (item.sub) button.classList.add("hasSub");
        button.addEventListener("click", () => {
            hideContextMenu();
            item.run?.();
        });
        contextMenu.appendChild(button);
    }
    contextMenu.hidden = false;
    // keep it on screen
    const w = contextMenu.offsetWidth;
    const h = contextMenu.offsetHeight;
    contextMenu.style.left = Math.min(x, window.innerWidth - w - 2) + "px";
    contextMenu.style.top = Math.min(y, window.innerHeight - TASKBAR_HEIGHT - h - 2) + "px";
}

function hideContextMenu() {
    contextMenu.hidden = true;
}

// Refresh: icons blink like Win7 redrawing the desktop
function refreshDesktop() {
    desktopIconsEl.classList.add("refreshing");
    setTimeout(() => desktopIconsEl.classList.remove("refreshing"), 120);
}

// Sort by name: put the icons back in a tidy column, alphabetically
function sortIconsByName() {
    const m = gridMetrics();
    const sorted = [...desktopIcons].sort((a, b) => a.textContent.trim().localeCompare(b.textContent.trim()));
    iconCell.clear();
    sorted.forEach((icon, i) => {
        const cell = { col: Math.floor(i / m.rows), row: i % m.rows };
        iconCell.set(icon, cell);
        const { x, y } = cellToPixels(cell.col, cell.row, m);
        moveIconTo(icon, x, y);
    });
    saveIconPositions();
}

desktopIconsEl.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    closeStartMenu();
    const icon = event.target.closest(".desktopIcon");

    if (icon) {
        selectDesktopIcon(icon);
        showContextMenu(event.clientX, event.clientY, [
            { label: "Open", bold: true, run: () => openIcon(icon) },
            ...(icon.dataset.url ? [{ label: "Open in new tab", run: () => window.open(icon.dataset.url, "_blank", "noopener,noreferrer") }] : []),
            "-",
            { label: "Sort by name", run: sortIconsByName },
        ]);
    } else {
        selectDesktopIcon(null);
        showContextMenu(event.clientX, event.clientY, [
            { label: "View", sub: true },
            { label: "Sort by name", run: sortIconsByName },
            { label: "Refresh", run: refreshDesktop },
            "-",
            { label: "New", sub: true },
            "-",
            { label: "Open Command Prompt", run: () => openApp("cmd") },
            { label: "About this site", run: () => openApp("aboutMe") },
            "-",
            { label: "Personalize" },
        ]);
    }
});

// any other click closes the menu
document.addEventListener("pointerdown", (event) => {
    if (!contextMenu.hidden && !contextMenu.contains(event.target)) hideContextMenu();
});
