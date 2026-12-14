// window frame behavior (caption buttons, dragging, resizing) shared by every app
import { sendToDesktop } from "../shared/window.js";
import { PROFILE, PROJECTS, SITES } from "../../data/site.js";

const consoleEl = document.getElementById("console");
const output = document.getElementById("output");
const promptEl = document.getElementById("prompt");
const typedEl = document.getElementById("typed");
const typedAfterEl = document.getElementById("typedAfter");
const input = document.getElementById("hiddenInput");

const HOME = `C:\\Users\\${PROFILE.handle}`;
let cwd = HOME;
const history = [];
let historyIndex = 0;

// =====================================================================
// Printing
// =====================================================================

function print(text = "") {
    const line = document.createElement("div");
    line.textContent = text;
    output.appendChild(line);
}

// a line with a clickable link in it (opens in a real browser tab)
function printLink(prefix, url, label = url) {
    const line = document.createElement("div");
    line.append(prefix);
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    line.appendChild(a);
    output.appendChild(line);
}

function pad(text, width) {
    return (text + " ".repeat(width)).slice(0, Math.max(width, text.length + 1));
}

function render() {
    promptEl.textContent = `${cwd}>`;
    const pos = input.selectionStart ?? input.value.length;
    typedEl.textContent = input.value.slice(0, pos);
    typedAfterEl.textContent = input.value.slice(pos);
    consoleEl.scrollTop = consoleEl.scrollHeight;
}

// =====================================================================
// Looking things up
// =====================================================================

function findProject(query) {
    const q = query.toLowerCase();
    return PROJECTS.find((p) => p.id === q || p.name.toLowerCase() === q)
        || PROJECTS.find((p) => p.name.toLowerCase().startsWith(q));
}

function openUrl(url) {
    window.open(url, "_blank", "noopener,noreferrer");
}

// =====================================================================
// Commands
// =====================================================================

const COMMANDS = {
    help: {
        about: "Lists the commands you can use.",
        run() {
            print("For more information on a specific command, just try it.");
            print();
            for (const [name, cmd] of Object.entries(COMMANDS)) {
                if (!cmd.hidden) print(pad(name.toUpperCase(), 12) + cmd.about);
            }
        },
    },
    whoami: {
        about: "Shows who you're talking to.",
        run() { print(`tsss-pc\\${PROFILE.handle}`); },
    },
    about: {
        about: "Prints About Me.txt. ABOUT /OPEN opens it in Notepad.",
        run(args) {
            if (args[0]?.toLowerCase() === "/open") return sendToDesktop("openApp", { target: "aboutMe" });
            for (const line of PROFILE.about.split("\n")) print(line);
        },
    },
    projects: {
        about: "Lists my projects. PROJECTS /OPEN opens the Projects window.",
        run(args) {
            if (args[0]?.toLowerCase() === "/open") return sendToDesktop("openApp", { target: "projects" });
            print();
            for (const p of PROJECTS) {
                print(`  ${pad(p.name, 24)}${p.tagline}${p.status ? ` (${p.status})` : ""}`);
            }
            print();
            print("Type PROJECT <name> for details, or OPEN <name> to visit it.");
        },
    },
    project: {
        about: "Shows details about one project. Example: PROJECT rustyAC",
        run(args) {
            if (!args.length) return print("Usage: PROJECT <name>   (try PROJECTS for the list)");
            const p = findProject(args.join(" "));
            if (!p) return print(`Project not found: ${args.join(" ")}`);
            print();
            print(`  ${p.name}${p.status ? `  [${p.status}]` : ""}`);
            print(`  ${"-".repeat(p.name.length)}`);
            print(`  ${p.description}`);
            print();
            print(`  Built with: ${p.tech.join(", ")}`);
            for (const link of p.links) printLink(`  ${pad(link.label + ":", 18)}`, link.url);
            print();
        },
    },
    sites: {
        about: "Lists my websites and subdomains.",
        run() {
            print();
            for (const s of SITES) printLink("  ", s.url, pad(s.name, 34) + s.description);
            print();
        },
    },
    open: {
        about: "Opens a project, site or URL in a new tab. Example: OPEN rustyAC",
        run(args) {
            if (!args.length) return print("Usage: OPEN <project | site | url>");
            const target = args.join(" ");
            const project = findProject(target);
            const site = SITES.find((s) => s.name.toLowerCase().startsWith(target.toLowerCase()));
            const url = project ? project.links[0].url
                : site ? site.url
                : /^https?:\/\//i.test(target) ? target
                : null;
            if (!url) return print(`The system cannot find the file ${target}.`);
            print(`Opening ${url} ...`);
            openUrl(url);
        },
    },
    github: {
        about: "Opens my GitHub.",
        run() { print(`Opening ${PROFILE.github} ...`); openUrl(PROFILE.github); },
    },
    contact: {
        about: "How to reach me.",
        run() { print(`Contact: ${PROFILE.contact}`); },
    },
    dir: {
        about: "Lists the projects folder.",
        run() {
            print(` Volume in drive C has no label.`);
            print();
            print(` Directory of ${cwd}`);
            print();
            for (const p of PROJECTS) print(`12/14/2026  01:00 PM    <DIR>          ${p.name}`);
            print(`               0 File(s)              0 bytes`);
            print(`              ${String(PROJECTS.length).padStart(2)} Dir(s)   1,337,420,069 bytes free`);
        },
    },
    cd: {
        about: "Changes the current folder.",
        run(args) {
            const target = args.join(" ");
            if (!target) return print(cwd);
            if (target === "..") {
                // go up one folder, stopping at C:\
                const up = cwd.slice(0, cwd.lastIndexOf("\\"));
                cwd = up.length > 2 ? up : "C:\\";
                return;
            }
            if (target === "\\" || target.toLowerCase() === "c:\\") { cwd = "C:\\"; return; }
            if (target === "~") { cwd = HOME; return; }
            const p = findProject(target);
            if (p && cwd === HOME) { cwd = `${HOME}\\${p.name}`; return; }
            print("The system cannot find the path specified.");
        },
    },
    echo: {
        about: "Prints a message.",
        run(args, raw) { print(raw.replace(/^echo\s?/i, "") || "ECHO is on."); },
    },
    date: { about: "Shows today's date.", run() { print(`The current date is: ${new Date().toLocaleDateString([], { weekday: "short", month: "2-digit", day: "2-digit", year: "numeric" })}`); } },
    time: { about: "Shows the current time.", run() { print(`The current time is: ${new Date().toLocaleTimeString()}`); } },
    ver: { about: "Shows the Windows version.", run() { print(); print("Microsoft Windows [Version 6.1.7601]"); } },
    cls: { about: "Clears the screen.", run() { output.replaceChildren(); } },
    exit: { about: "Closes Command Prompt.", run() { sendToDesktop("close"); } },
};

// a few aliases people will try
COMMANDS.ls = { ...COMMANDS.dir, hidden: true };
COMMANDS.clear = { ...COMMANDS.cls, hidden: true };
COMMANDS["?"] = { ...COMMANDS.help, hidden: true };

function runCommand(raw) {
    print(`${cwd}>${raw}`);
    const trimmed = raw.trim();
    if (!trimmed) return;

    history.push(trimmed);
    historyIndex = history.length;

    const [name, ...args] = trimmed.split(/\s+/);
    const command = COMMANDS[name.toLowerCase()];
    if (command) command.run(args, trimmed);
    else {
        print(`'${name}' is not recognized as an internal or external command,`);
        print("operable program or batch file.");
    }
    print();
}

// =====================================================================
// Keyboard
// =====================================================================

input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        const raw = input.value;
        input.value = "";
        runCommand(raw);
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (historyIndex > 0) input.value = history[--historyIndex];
    } else if (event.key === "ArrowDown") {
        event.preventDefault();
        historyIndex = Math.min(history.length, historyIndex + 1);
        input.value = history[historyIndex] ?? "";
    } else if (event.key === "Tab") {
        // complete a command name, or a project name after a command
        event.preventDefault();
        const parts = input.value.split(" ");
        const last = parts[parts.length - 1].toLowerCase();
        const pool = parts.length === 1 ? Object.keys(COMMANDS).filter((c) => !COMMANDS[c].hidden) : PROJECTS.map((p) => p.name);
        const match = pool.find((option) => option.toLowerCase().startsWith(last));
        if (match) {
            parts[parts.length - 1] = match;
            input.value = parts.join(" ");
        }
    } else if (event.key === "Escape") {
        input.value = "";
    }
    // update after the browser has applied the key
    requestAnimationFrame(render);
});

input.addEventListener("input", render);
input.addEventListener("focus", () => consoleEl.classList.add("focused"));
input.addEventListener("blur", () => consoleEl.classList.remove("focused"));

// clicking anywhere in the console types into it (unless you're selecting text to copy)
consoleEl.addEventListener("mouseup", () => {
    if (!window.getSelection().toString()) input.focus();
});

// =====================================================================
// Start
// =====================================================================

print("Microsoft Windows [Version 6.1.7601]");
print("Copyright (c) 2009 Microsoft Corporation.  All rights reserved.");
print();
print("Type HELP to see what you can do here.");
print();
render();
input.focus();
