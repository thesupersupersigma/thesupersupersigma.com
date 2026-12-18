// Computer: Windows 7 Explorer, browsing my media server like a network drive.
// window frame behavior (caption buttons, dragging, resizing) shared by every app
import { sendToDesktop } from "../shared/window.js";
import { SITES, MEDIA_SERVER } from "../../data/site.js";

const $ = (id) => document.getElementById(id);
const content = $("content");
const details = $("detailsPane");
const crumbs = $("crumbs");
const search = $("search");
const commands = $("commands");
const backBtn = $("backBtn");
const forwardBtn = $("forwardBtn");

const DRIVE_NAME = `${MEDIA_SERVER.label} (${MEDIA_SERVER.letter})`;
const CRUMB_SEP = '<svg class="crumbSep" viewBox="0 0 8 8"><path d="M2 0l5 4-5 4z"/></svg>';
$("driveNavLabel").textContent = DRIVE_NAME;

// =====================================================================
// Places
// A place is one of:
//   { place: "computer" }           the drives list
//   { place: "websites" }           my sites, as shortcuts
//   { place: "drive", path: "" }    a folder on the media server ("" = its root, "music/Tame Impala/")
// =====================================================================

const LIBRARIES = { "music/": "Music", "pictures/": "Pictures", "video/": "Videos" };

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

function img(src, className) {
    const i = el("img", className);
    i.src = src;
    i.alt = "";
    i.draggable = false;
    return i;
}

// =====================================================================
// Files on the media server (nginx autoindex in JSON)
// =====================================================================

const EXT = {
    audio: ["mp3", "m4a", "aac", "flac", "wav", "ogg", "oga", "opus", "wma"],
    video: ["mp4", "m4v", "webm", "mov", "mkv", "ogv"],
    image: ["jpg", "jpeg", "png", "gif", "webp", "bmp"],
    playlist: ["m3u", "m3u8"],
    archive: ["zip", "7z", "rar", "tar", "gz"],
};
const TYPE_NAMES = {
    mp3: "MP3 Format Sound", m4a: "MPEG-4 Audio", flac: "FLAC Audio", wav: "Wave Sound", ogg: "OGG Audio",
    mp4: "MP4 Video", m4v: "MP4 Video", webm: "WebM Video", mov: "QuickTime Movie", mkv: "Matroska Video",
    jpg: "JPEG image", jpeg: "JPEG image", png: "PNG image", gif: "GIF image", webp: "WebP image", bmp: "Bitmap image",
    m3u: "M3U Playlist", m3u8: "M3U8 Playlist", zip: "Compressed (zipped) Folder", txt: "Text Document",
};
const ICONS = {
    folder: "/icons/folder.svg", audio: "/icons/file-audio.svg", video: "/icons/file-video.svg",
    image: "/icons/file-image.svg", playlist: "/icons/file-playlist.svg", archive: "/icons/file-archive.svg",
    other: "/icons/file-generic.svg",
};
const COVER_NAMES = ["folder.jpg", "cover.jpg", "front.jpg", "albumartsmall.jpg", "folder.png", "cover.png"];

const extOf = (name) => (name.includes(".") ? name.split(".").pop().toLowerCase() : "");

function kindOf(entry) {
    if (entry.type === "directory") return "folder";
    const ext = extOf(entry.name);
    return Object.keys(EXT).find((k) => EXT[k].includes(ext)) || "other";
}

function typeName(entry) {
    if (entry.type === "directory") return "File folder";
    const ext = extOf(entry.name);
    return TYPE_NAMES[ext] || (ext ? `${ext.toUpperCase()} File` : "File");
}

const urlOf = (path) => MEDIA_SERVER.baseUrl + path.split("/").map(encodeURIComponent).join("/");

const listings = new Map();   // path -> Promise of entries (each folder is fetched once)

function listFolder(path, fresh = false) {
    if (fresh) listings.delete(path);
    if (!listings.has(path)) {
        const p = (async () => {
            const res = await fetch(urlOf(path));
            if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
            const entries = await res.json();
            return entries
                .filter((e) => !e.name.startsWith("."))
                .map((e) => ({ ...e, kind: kindOf(e), path: path + e.name + (e.type === "directory" ? "/" : "") }));
        })();
        p.catch(() => listings.delete(path));   // try again next time
        listings.set(path, p);
    }
    return listings.get(path);
}

// Win7-style text
const formatSize = (bytes) => (bytes == null ? "" : `${Math.max(1, Math.ceil(bytes / 1024)).toLocaleString()} KB`);
function formatDate(mtime) {
    const d = new Date(mtime);
    if (isNaN(d)) return "";
    return d.toLocaleDateString([], { month: "numeric", day: "numeric", year: "numeric" }) + " " +
        d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// =====================================================================
// Navigation
// =====================================================================

let current = null;
const history = [];
const future = [];
let selected = null;        // the selected entry (or drive / site)
let shown = [];             // entries currently on screen, in order
let renderToken = 0;

// big icons or details, remembered per kind of place
const viewMode = { computer: "tiles", websites: "icons", drive: "details", pictures: "icons" };
const viewKey = () => (current.place === "drive" && current.path.startsWith("pictures/") ? "pictures" : current.place);

function go(state) {
    if (current) history.push(current);
    future.length = 0;
    current = state;
    search.value = "";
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

function goUp() {
    if (current.place !== "drive") return go({ place: "computer" });
    if (!current.path) return go({ place: "computer" });
    go({ place: "drive", path: current.path.replace(/[^/]+\/$/, "") });
}

$("refreshBtn").addEventListener("click", () => render(true));
search.addEventListener("input", () => render());

$("viewBtn").addEventListener("click", () => {
    const key = viewKey();
    if (key === "computer") return;
    viewMode[key] = viewMode[key] === "details" ? "icons" : "details";
    render();
});

for (const item of document.querySelectorAll("[data-go]")) {
    item.addEventListener("click", () => {
        const where = item.dataset.go;
        if (where === "projects") return sendToDesktop("openApp", { target: "projects" });
        if (where === "computer" || where === "websites") go({ place: where });
        else go({ place: "drive", path: where });
    });
}

// =====================================================================
// Rendering
// =====================================================================

function setCrumbs(parts, icon) {
    $("addrIcon").src = icon;
    crumbs.replaceChildren();
    for (const part of parts) {
        crumbs.insertAdjacentHTML("beforeend", CRUMB_SEP);
        const b = el("button", "crumb", part.label);
        if (part.state) b.addEventListener("click", () => go(part.state));
        crumbs.appendChild(b);
    }
}

function highlightNav() {
    for (const n of document.querySelectorAll("[data-go]")) {
        const where = n.dataset.go;
        let on = false;
        if (current.place === "computer") on = where === "computer";
        else if (current.place === "websites") on = where === "websites";
        else if (current.place === "drive") on = where === current.path;
        n.classList.toggle("selected", on);
    }
}

function render(fresh = false) {
    backBtn.disabled = history.length === 0;
    forwardBtn.disabled = future.length === 0;
    highlightNav();
    selected = null;
    const token = ++renderToken;

    if (current.place === "computer") renderComputer();
    else if (current.place === "websites") renderWebsites();
    else renderDrive(current.path, fresh, token);
}

const matches = (name) => {
    const q = search.value.trim().toLowerCase();
    return !q || name.toLowerCase().includes(q);
};

// ----- Computer -----

function renderComputer() {
    search.placeholder = "Search Computer";
    setCrumbs([{ label: "Computer", state: { place: "computer" } }], "/icons/computer.svg");
    setCommands([
        { label: "Open", needsSelection: true, run: () => openSelected() },
        { label: "Map network drive" },
    ]);

    const wrap = el("div", "groups");
    if (matches(DRIVE_NAME)) {
        wrap.append(el("div", "groupHead", "Network Location (1)"));
        const tiles = el("div", "tiles");
        const tile = el("button", "tile");
        const text = el("div", "tileText");
        text.append(el("div", "tileName", DRIVE_NAME), el("div", "tileSub", MEDIA_SERVER.host));
        tile.append(img("/icons/drive-network.svg"), text);
        wireItem(tile, { drive: true });
        tiles.append(tile);
        wrap.append(tiles);
    } else {
        wrap.append(el("div", "empty", "No items match your search."));
    }
    shown = [];
    content.replaceChildren(wrap);
    showComputerDetails();
}

function showComputerDetails() {
    showDetails("/icons/computer.svg", "THESUPERSUPERSIGMA-PC", ["Workgroup: WORKGROUP", `Network drive: ${MEDIA_SERVER.host}`]);
}

// ----- Websites (shortcuts) -----

function renderWebsites() {
    search.placeholder = "Search Websites";
    setCrumbs([{ label: "Favorites" }, { label: "Websites", state: { place: "websites" } }], "/icons/folder-websites.png");
    setCommands([
        { label: "Open", needsSelection: true, run: () => openSelected() },
        { label: "Open in new tab", needsSelection: true, run: () => selected?.site && window.open(selected.site.url, "_blank", "noopener,noreferrer") },
    ]);

    const sites = SITES.filter((s) => matches(`${s.label} ${s.name}`));
    shown = [];
    if (viewMode.websites === "details") {
        const table = detailsTable(sites.map((s) => ({
            target: { site: s }, icon: s.icon, shortcut: true, name: s.label, date: "", type: "Internet Shortcut", size: "",
        })));
        content.replaceChildren(sites.length ? table : el("div", "empty", "No items match your search."));
    } else {
        const grid = el("div", "grid");
        for (const s of sites) grid.append(iconItem({ site: s }, s.icon, s.label, true));
        content.replaceChildren(sites.length ? grid : el("div", "empty", "No items match your search."));
    }
    showDetails("/icons/folder-websites.png", plural(sites.length, "item"), ["My live websites and subdomains"]);
}

// ----- A folder on the media server -----

async function renderDrive(path, fresh, token) {
    const parts = path.split("/").filter(Boolean);
    search.placeholder = `Search ${parts.length ? parts[parts.length - 1] : DRIVE_NAME}`;
    const trail = [
        { label: "Computer", state: { place: "computer" } },
        { label: DRIVE_NAME, state: { place: "drive", path: "" } },
    ];
    parts.forEach((p, i) => trail.push({ label: p, state: { place: "drive", path: parts.slice(0, i + 1).join("/") + "/" } }));
    setCrumbs(trail, parts.length ? folderIconFor(path) : "/icons/drive-network.svg");
    setCommands([]);
    content.replaceChildren(el("div", "empty", "Working on it..."));

    let entries;
    try {
        entries = await listFolder(path, fresh);
    } catch (err) {
        if (token !== renderToken) return;
        content.replaceChildren(errorBox(`${parts.length ? parts.join("\\") : DRIVE_NAME} is not accessible.`, err.message));
        showDetails("/icons/drive-network.svg", DRIVE_NAME, ["Disconnected network drive"]);
        return;
    }
    if (token !== renderToken) return;   // you already went somewhere else

    const sorted = sortEntries(entries);
    shown = sorted.filter((e) => matches(e.name));
    const hasMedia = sorted.some((e) => e.kind === "audio" || e.kind === "video");
    setCommands([
        { label: "Open", needsSelection: true, run: () => openSelected() },
        ...(hasMedia ? [{ label: "Play all", run: () => playFrom(null) }] : []),
        { label: "Download", needsFile: true, run: () => selected?.entry && window.open(urlOf(selected.entry.path), "_blank", "noopener") },
        { label: "Up one level", run: goUp },
    ]);

    if (!shown.length) {
        content.replaceChildren(el("div", "empty", sorted.length ? "No items match your search." : "This folder is empty."));
    } else if (viewMode[viewKey()] === "details") {
        content.replaceChildren(detailsTable(shown.map((e) => ({
            target: { entry: e }, icon: ICONS[e.kind], name: e.name, date: formatDate(e.mtime), type: typeName(e), size: e.type === "file" ? formatSize(e.size) : "",
        }))));
    } else {
        const grid = el("div", "grid");
        for (const e of shown) {
            // pictures show a thumbnail, like Win7's large icons
            const item = iconItem({ entry: e }, e.kind === "image" ? urlOf(e.path) : ICONS[e.kind], e.name);
            if (e.kind === "image") item.classList.add("thumb");
            grid.append(item);
        }
        content.replaceChildren(grid);
    }
    showFolderDetails(path, sorted);
}

function folderIconFor(path) {
    const lib = Object.keys(LIBRARIES).find((p) => path === p);
    if (lib === "music/") return "/icons/folder-music.svg";
    if (lib === "pictures/") return "/icons/folder-pictures.svg";
    if (lib === "video/") return "/icons/folder-videos.svg";
    return "/icons/folder.svg";
}

function showFolderDetails(path, entries) {
    const folders = entries.filter((e) => e.type === "directory").length;
    const files = entries.length - folders;
    const bytes = entries.reduce((sum, e) => sum + (e.size || 0), 0);
    const name = path ? path.split("/").filter(Boolean).pop() : DRIVE_NAME;
    const lines = [[folders && plural(folders, "folder"), files && plural(files, "file")].filter(Boolean).join(", ") || "Empty folder"];
    if (bytes) lines.push(`Files in this folder: ${formatSize(bytes)}`);
    showDetails(path ? folderIconFor(path) : "/icons/drive-network.svg", name, lines);
}

function errorBox(title, detail) {
    const box = el("div", "errorBox");
    box.append(el("div", "errorTitle", title), el("div", "errorDetail", detail || "The network path was not found."));
    return box;
}

// ----- sorting (details view headers) -----

let sortKey = "name";
let sortDir = 1;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function sortEntries(entries) {
    const by = {
        name: (a, b) => collator.compare(a.name, b.name),
        date: (a, b) => new Date(a.mtime) - new Date(b.mtime),
        type: (a, b) => collator.compare(typeName(a), typeName(b)),
        size: (a, b) => (a.size || 0) - (b.size || 0),
    }[sortKey];
    // folders always come first, like Explorer
    return [...entries].sort((a, b) => (a.type === b.type ? by(a, b) * sortDir : a.type === "directory" ? -1 : 1));
}

// ----- the two views -----

function detailsTable(rows) {
    const table = el("div", "detailsView");
    const head = el("div", "dvRow dvHead");
    for (const [key, label] of [["name", "Name"], ["date", "Date modified"], ["type", "Type"], ["size", "Size"]]) {
        const h = el("button", `dvCell dv-${key}`, label);
        if (key === sortKey) h.classList.add(sortDir === 1 ? "sortUp" : "sortDown");
        h.addEventListener("click", () => {
            sortDir = sortKey === key ? -sortDir : 1;
            sortKey = key;
            render();
        });
        head.append(h);
    }
    table.append(head);

    for (const r of rows) {
        const row = el("button", "dvRow dvItem");
        const name = el("span", "dvCell dv-name");
        const icon = el("span", "dvIcon");
        icon.append(img(r.icon));
        if (r.shortcut) icon.classList.add("shortcut");
        name.append(icon, el("span", "dvText", r.name));
        row.append(name, el("span", "dvCell dv-date", r.date), el("span", "dvCell dv-type", r.type), el("span", "dvCell dv-size", r.size));
        wireItem(row, r.target);
        table.append(row);
    }
    return table;
}

function iconItem(target, icon, name, shortcut = false) {
    const item = el("button", "item");
    const holder = el("span", "itemIcon" + (shortcut ? " shortcut" : ""));
    holder.append(img(icon));
    item.append(holder, el("span", "itemName", name));
    wireItem(item, target);
    return item;
}

function wireItem(node, target) {
    node.addEventListener("click", (event) => {
        event.stopPropagation();
        content.querySelectorAll(".selected").forEach((i) => i.classList.remove("selected"));
        node.classList.add("selected");
        select(target);
    });
    node.addEventListener("dblclick", () => open(target));
    node.addEventListener("keydown", (event) => {
        if (event.key === "Enter") open(target);
    });
}

// clicking empty space clears the selection
content.addEventListener("click", (event) => {
    if (!event.target.closest(".item, .tile, .dvItem, .dvHead")) {
        content.querySelectorAll(".selected").forEach((i) => i.classList.remove("selected"));
        select(null);
    }
});

// =====================================================================
// Command bar + details pane
// =====================================================================

let commandList = [];

function setCommands(list) {
    commandList = list;
    commands.replaceChildren();
    for (const c of list) {
        const b = el("button", "cmdBtn", c.label);
        c.button = b;
        if (c.run) b.addEventListener("click", c.run);
        commands.append(b);
    }
    updateCommands();
}

function updateCommands() {
    for (const c of commandList) {
        c.button.disabled = !c.run || (c.needsSelection && !selected) || (c.needsFile && !(selected?.entry?.type === "file"));
    }
    // Open says Play for songs and videos, like Explorer
    const openCmd = commandList.find((c) => c.label === "Open" || c.label === "Play");
    if (openCmd) {
        const media = ["audio", "video"].includes(selected?.entry?.kind);
        openCmd.button.textContent = media ? "Play" : "Open";
    }
}

function select(target) {
    selected = target;
    updateCommands();
    if (!target) {
        if (current.place === "computer") showComputerDetails();
        else if (current.place === "websites") showDetails("/icons/folder-websites.png", plural(SITES.length, "item"), ["My live websites and subdomains"]);
        else listFolder(current.path).then((entries) => showFolderDetails(current.path, entries)).catch(() => {});
        return;
    }
    if (target.drive) return showDetails("/icons/drive-network.svg", DRIVE_NAME, ["Network drive", MEDIA_SERVER.host]);
    if (target.site) return showDetails(target.site.icon, target.site.label, ["Internet Shortcut", target.site.url.replace(/^https:\/\//, "")]);

    const e = target.entry;
    const lines = [typeName(e)];
    if (e.type === "file") lines.push(`Size: ${formatSize(e.size)}`);
    if (e.mtime) lines.push(`Date modified: ${formatDate(e.mtime)}`);
    showDetails(e.kind === "image" ? urlOf(e.path) : ICONS[e.kind], e.name, lines);
}

function showDetails(icon, name, lines) {
    details.replaceChildren();
    const text = el("div");
    text.append(el("div", "detailsName", name));
    for (const line of lines) text.append(el("div", "detailsLine", line));
    details.append(img(icon), text);
}

// =====================================================================
// Opening things
// =====================================================================

function openSelected() {
    if (selected) open(selected);
}

function open(target) {
    if (target.drive) return go({ place: "drive", path: "" });
    if (target.site) return sendToDesktop("openUrl", { url: target.site.url });

    const e = target.entry;
    if (e.kind === "folder") return go({ place: "drive", path: e.path });
    if (e.kind === "audio" || e.kind === "video") return playFrom(e);
    if (e.kind === "image") return openPhoto(e);
    if (e.kind === "playlist") return sendToDesktop("openApp", { target: "mediaPlayer" });
    window.open(urlOf(e.path), "_blank", "noopener");   // anything else: download it
}

// songs/videos go to Windows Media Player, with the rest of the folder queued after
async function playFrom(entry) {
    const entries = sortEntries(await listFolder(current.path));
    const media = entries.filter((e) => e.kind === "audio" || e.kind === "video");
    if (!media.length) return;

    // music/Artist/Album/ -> artist and album names, and the folder's cover art
    const parts = current.path.split("/").filter(Boolean);
    const inMusic = parts[0] === "music";
    const album = inMusic && parts.length >= 2 ? parts[parts.length - 1] : "";
    const artist = inMusic && parts.length >= 3 ? parts[parts.length - 2] : "";
    const coverEntry = entries.find((e) => COVER_NAMES.includes(e.name.toLowerCase())) || entries.find((e) => e.kind === "image");
    const cover = inMusic && coverEntry ? urlOf(coverEntry.path) : null;

    const files = media.map((e) => ({ url: urlOf(e.path), name: e.name, size: e.size ?? null, album, artist, cover }));
    sendToDesktop("playMedia", { files, index: entry ? media.indexOf(entry) : 0 });
}

// ----- Windows Photo Viewer -----

const photoViewer = $("photoViewer");
const photoImg = $("photoImg");
let photoList = [];
let photoIndex = 0;

function openPhoto(entry) {
    photoList = shown.filter((e) => e.kind === "image");
    photoIndex = Math.max(0, photoList.indexOf(entry));
    showPhoto();
    photoViewer.hidden = false;
}

function showPhoto() {
    const e = photoList[photoIndex];
    photoImg.src = urlOf(e.path);
    $("photoName").textContent = `${e.name} - Windows Photo Viewer`;
    $("photoPrev").disabled = photoList.length < 2;
    $("photoNext").disabled = photoList.length < 2;
}

function stepPhoto(by) {
    if (photoList.length < 2) return;
    photoIndex = (photoIndex + by + photoList.length) % photoList.length;
    showPhoto();
}

$("photoPrev").addEventListener("click", () => stepPhoto(-1));
$("photoNext").addEventListener("click", () => stepPhoto(1));
$("photoClose").addEventListener("click", () => { photoViewer.hidden = true; });

// =====================================================================
// Keyboard: Backspace goes up, arrows in the photo viewer, Esc closes it
// =====================================================================

document.addEventListener("keydown", (event) => {
    if (!photoViewer.hidden) {
        if (event.key === "Escape") photoViewer.hidden = true;
        if (event.key === "ArrowLeft") stepPhoto(-1);
        if (event.key === "ArrowRight") stepPhoto(1);
        return;
    }
    if (event.target === search) return;
    if (event.key === "Backspace" || (event.altKey && event.key === "ArrowUp")) {
        event.preventDefault();
        goUp();
    }
    if (event.altKey && event.key === "ArrowLeft") backBtn.click();
    if (event.altKey && event.key === "ArrowRight") forwardBtn.click();
});

// =====================================================================
// Start
// =====================================================================

// computer.html#websites, #m/music/Tame Impala/ (a folder on the drive), or nothing for Computer
function stateFromHash(hash) {
    const h = decodeURIComponent(hash.replace(/^#/, ""));
    if (h === "websites") return { place: "websites" };
    if (h.startsWith("m/")) return { place: "drive", path: h.slice(2) };
    return { place: "computer" };
}

go(stateFromHash(location.hash));

// the desktop asks this window to show somewhere while it's already open
window.addEventListener("message", (event) => {
    if (event.origin !== location.origin) return;
    if (event.data?.type === "showPlace") go(stateFromHash(event.data.hash || ""));
});
