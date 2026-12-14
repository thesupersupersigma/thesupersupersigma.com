// window frame behavior (caption buttons, dragging, resizing) shared by every app
import { sendToDesktop } from "../shared/window.js";
import { PROFILE } from "../../data/site.js";

const editor = document.getElementById("editor");
const statusBar = document.getElementById("statusBar");
const caretPos = document.getElementById("caretPos");
const menus = [...document.querySelectorAll(".menu")];

// the text comes from src/data/site.js
editor.value = PROFILE.about;

// ----- menus: click a title to open, hover to switch while one is open -----
let menuOpen = false;

function closeMenus() {
    menus.forEach((m) => m.classList.remove("open"));
    menuOpen = false;
}

for (const menu of menus) {
    const title = menu.querySelector(".menuTitle");
    title.addEventListener("click", (event) => {
        event.stopPropagation();
        const wasOpen = menu.classList.contains("open");
        closeMenus();
        if (!wasOpen) {
            menu.classList.add("open");
            menuOpen = true;
        }
    });
    title.addEventListener("mouseenter", () => {
        if (menuOpen && !menu.classList.contains("open")) {
            closeMenus();
            menu.classList.add("open");
            menuOpen = true;
        }
    });
}

document.addEventListener("click", closeMenus);

// ----- menu actions -----
const actions = {
    exit: () => sendToDesktop("close"),
    selectAll: () => { editor.focus(); editor.select(); },
    timeDate: insertTimeDate,
    wordWrap: () => {
        const on = editor.classList.toggle("wrap");
        document.getElementById("wordWrapItem").classList.toggle("checked", on);
    },
    statusBar: () => {
        statusBar.hidden = !statusBar.hidden;
        document.getElementById("statusBarItem").classList.toggle("checked", !statusBar.hidden);
        updateCaret();
    },
    aboutProjects: () => sendToDesktop("openApp", { target: "projects" }),
};

for (const item of document.querySelectorAll(".menuItem[data-action]")) {
    item.addEventListener("click", () => {
        closeMenus();
        actions[item.dataset.action]?.();
    });
}

// F5 inserts the time and date, like real Notepad
function insertTimeDate() {
    const now = new Date();
    const stamp = `${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} ${now.toLocaleDateString()}`;
    editor.setRangeText(stamp, editor.selectionStart, editor.selectionEnd, "end");
    editor.focus();
}

editor.addEventListener("keydown", (event) => {
    if (event.key === "F5") {
        event.preventDefault();
        insertTimeDate();
    }
});

// ----- status bar: line and column of the cursor -----
function updateCaret() {
    if (statusBar.hidden) return;
    const before = editor.value.slice(0, editor.selectionStart).split("\n");
    caretPos.textContent = `Ln ${before.length}, Col ${before[before.length - 1].length + 1}`;
}

["keyup", "click", "input", "select"].forEach((type) => editor.addEventListener(type, updateCaret));
