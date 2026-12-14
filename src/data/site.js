// =====================================================================
// All the site's content lives here. The desktop apps (Projects, About Me,
// Command Prompt) and the Windows Phone mobile site all read from this file,
// so to add a project or change your bio, edit it here only.
// Nothing private goes in here: no real name, age, school or location.
// =====================================================================

const GITHUB = "https://github.com/thesupersupersigma";
const repo = (name) => `${GITHUB}/${name}`;

export const PROFILE = {
    handle: "thesupersupersigma",
    github: GITHUB,
    contact: "still being worked on",

    // shown in About Me.txt (Notepad), the "me" page on mobile, and "about" in Command Prompt
    about: [
        "hi,",
        "",
        "I'm a student. I make a bunch of stuff (mostly bs) with claude",
        "in my free time. Things like rust rewrites of software I use,",
        "web apps, and my very loud 2012 server a lot of it runs on.",
        "my favourite project so far is rustyAC",
        "",
        "Things/Languages I know",
        "  - HTML and CSS (ik this doesnt really count but im counting it anyways)",
        "  - Javascript (still learning)",
        "  - C++ (just barely enought to make a calculator)",
        "  - self-hosting & infrastructure",
        "",
        "Things/languages I wanna learn: ",
        "  - Rust",
        "  - Security+",
        "  - i lowk cant think of any more but theres more trust",
        "",
        "this site is a replica of windows 7 (first windows version I used)",
        "double-click \"Projects\" on the desktop to see what i've built.",
        "",
        "github:   github.com/thesupersupersigma",
        "contact:  thesupersupersigma@gmail.com",
    ].join("\n"),
};

// featured: true  -> shown first, and as big tiles on mobile
// status: shown as a small label (leave out for finished/maintained projects)
export const PROJECTS = [
    {
        id: "rustyac",
        name: "rustyAC",
        tagline: "Assetto Corsa, reverse-engineered and rewritten in Rust",
        description:
            "A full rewrite of the racing sim Assetto Corsa in Rust, built by reverse engineering the original game: " +
            "physics, renderer, sound, AI, multiplayer, HUD and launcher.",
        tech: ["Rust"],
        featured: true,
        links: [
            { label: "Website", url: "https://rustyac.com" },
            { label: "GitHub", url: repo("rustyAC") },
        ],
    },
    {
        id: "rustyapfs",
        name: "rustyAPFSForWindows",
        tagline: "Read and write Mac (APFS) drives on Windows",
        description:
            "Mount APFS disks and disk images on Windows as normal drive letters, with full read and write support.",
        tech: ["Rust"],
        featured: true,
        links: [{ label: "GitHub", url: repo("rustyAPFSForWindows") }],
    },
    {
        id: "amc",
        name: "AMC",
        tagline: "An Apple Music–style web player",
        description: "A web music player styled after Apple Music, for playing my own music library in the browser.",
        tech: ["TypeScript"],
        featured: true,
        links: [
            { label: "Website", url: "https://music.thesupersupersigma.com" },
            { label: "GitHub", url: repo("AMC") },
        ],
    },
    {
        id: "site",
        name: "thesupersupersigma.com",
        tagline: "This site: a Windows 7 recreation",
        description:
            "The site you're on. A Windows 7 desktop in plain HTML, CSS and JavaScript, with working apps " +
            "(Internet Explorer, Media Player streaming from my own media server, Notepad, Command Prompt), " +
            "plus a Windows Phone 7 version for phones.",
        tech: ["JavaScript", "HTML", "CSS"],
        featured: true,
        links: [
            { label: "Website", url: "https://thesupersupersigma.com" },
            { label: "GitHub", url: repo("thesupersupersigma.com") },
        ],
    },
    {
        id: "anime",
        name: "thesupersuperanime.lol",
        tagline: "Anime site, built on my own scraping library",
        description:
            "An anime site powered by RECONSUMET.TS, my TypeScript rewrite of the consumet scraping library, " +
            "which has its own API docs site.",
        tech: ["TypeScript"],
        links: [
            { label: "Website", url: "https://thesupersuperanime.lol" },
            { label: "API docs", url: "https://docs.thesupersuperanime.lol" },
            { label: "GitHub (site)", url: repo("thesupersuperanime.lol") },
            { label: "GitHub (library)", url: repo("RECONSUMET.TS") },
        ],
    },
    {
        id: "fancontrol",
        name: "RustyMacsFanControl",
        tagline: "A free Rust rewrite of a Mac fan-control app",
        description: "Monitor temperatures and control fan speeds on Macs, rewritten in Rust and free.",
        tech: ["Rust"],
        links: [{ label: "GitHub", url: repo("RustyMacsFanControl") }],
    },
    {
        id: "1v1",
        name: "rusty1v1LOL",
        tagline: "1v1.LOL, rebuilt in Rust",
        description: "Bringing back 1v1.LOL by reverse engineering it and rebuilding it in Rust.",
        tech: ["Rust"],
        links: [{ label: "GitHub", url: repo("rusty1v1LOL") }],
    },
    {
        id: "discordinator",
        name: "discordinator",
        tagline: "Lets an AI answer my Discord messages as me",
        description: "A local app that connects to Discord and has an AI model reply to messages in my style. dead internet theory.",
        tech: ["TypeScript"],
        links: [{ label: "GitHub", url: repo("discordinator") }],
    },
    {
        id: "captioninator",
        name: "captioninator",
        tagline: "Self-hosted Discord bot for captions and GIFs",
        description: "A Discord bot I host myself that adds captions to images and converts videos to GIFs.",
        tech: ["Python"],
        links: [{ label: "GitHub", url: repo("captioninator") }],
    },
    {
        id: "canvasmcp",
        name: "canvas-mcp",
        tagline: "Lets Claude read Canvas LMS courses",
        description: "An MCP server that gives Claude access to Canvas courses, assignments, pages and files.",
        tech: ["JavaScript", "MCP"],
        links: [{ label: "GitHub", url: repo("canvas-mcp") }],
    },
    {
        id: "powerschoolmcp",
        name: "powerschoolMCP",
        tagline: "Lets Claude read PowerSchool grades and schedules",
        description: "An MCP server that gives Claude access to PowerSchool grades, assignments and schedules.",
        tech: ["TypeScript", "MCP"],
        links: [{ label: "GitHub", url: repo("powerschoolMCP") }],
    },
    {
        id: "mousejiggler",
        name: "rustyMouseJiggler",
        tagline: "A tiny mouse jiggler",
        description: "Keeps your computer awake by nudging the mouse. Small, fast, written in Rust.",
        tech: ["Rust"],
        links: [{ label: "GitHub", url: repo("rustyMouseJiggler") }],
    },
    {
        id: "brainstorm",
        name: "brainstorm-md",
        tagline: "My workflow for planning projects with AI",
        description: "How I plan a project in a brainstorm.md with AI before any code gets written.",
        tech: ["Markdown"],
        links: [{ label: "GitHub", url: repo("brainstorm-md") }],
    },
];

// live sites and subdomains
export const SITES = [
    { name: "rustyac.com", url: "https://rustyac.com", description: "rustyAC's website" },
    { name: "music.thesupersupersigma.com", url: "https://music.thesupersupersigma.com", description: "AMC, the Apple Music–style player" },
    { name: "thesupersuperanime.lol", url: "https://thesupersuperanime.lol", description: "Anime site" },
    { name: "docs.thesupersuperanime.lol", url: "https://docs.thesupersuperanime.lol", description: "RECONSUMET.TS API docs" },
    { name: "git.thesupersupersigma.com", url: "https://git.thesupersupersigma.com", description: "My self-hosted git server (Forgejo)" },
];
