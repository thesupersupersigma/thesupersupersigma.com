// Win7 Yes/No message boxes, used by the desktop and the phone version.
// Styles are under .win7Dialog in styles.css.

let box = null;

function build() {
    box = document.createElement("dialog");
    box.className = "win7Dialog";
    box.setAttribute("aria-labelledby", "boxTitle");
    box.innerHTML = `
        <div class="dialogTitle" id="boxTitle"></div>
        <form method="dialog">
            <div class="dialogBody">
                <img alt="">
                <div>
                    <p class="dialogMain"></p>
                    <p class="dialogDetail"></p>
                </div>
            </div>
            <div class="dialogButtons">
                <button class="win7Button default" value="yes" autofocus>Yes</button>
                <button class="win7Button" value="no">No</button>
            </div>
        </form>`;
    // Esc closes it with no answer, which counts as No
    box.addEventListener("close", () => {
        if (box.returnValue === "yes") box.onYes?.();
    });
    document.body.appendChild(box);
}

function ask({ title, icon, text, detail = "", onYes }) {
    if (!box) build();
    if (box.open) return;
    box.querySelector(".dialogTitle").textContent = title;
    box.querySelector("img").src = icon;
    box.querySelector(".dialogMain").textContent = text;
    box.querySelector(".dialogDetail").textContent = detail;
    box.querySelector(".dialogDetail").hidden = !detail;
    box.onYes = onYes;
    box.returnValue = "";
    box.showModal();
}

export function askShutdown() {
    ask({
        title: "Shut Down Windows",
        icon: "/icons/computer.png",
        text: "Are you sure you want to shut down?",
        onYes: () => window.location.replace("/shutdown"),
    });
}

// for sites that don't allow being embedded (newTab: true in data/site.js)
export function askNewTab(url) {
    ask({
        title: "Internet Explorer",
        icon: "/icons/IE.png",
        text: "Open this site in a new tab?",
        detail: `${new URL(url).hostname} doesn't allow being embedded, so it can't be shown in the browser on this site.`,
        onYes: () => window.open(url, "_blank", "noopener,noreferrer"),
    });
}
