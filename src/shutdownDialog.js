// The "Shut Down Windows" box, used by the desktop and the phone version.
// Styles are under .win7Dialog in styles.css.

let dialog = null;

function build() {
    dialog = document.createElement("dialog");
    dialog.className = "win7Dialog";
    dialog.setAttribute("aria-labelledby", "shutdownTitle");
    dialog.innerHTML = `
        <div class="dialogTitle" id="shutdownTitle">Shut Down Windows</div>
        <form method="dialog">
            <div class="dialogBody">
                <img src="/icons/computer.png" alt="">
                <p>Are you sure you want to shut down?</p>
            </div>
            <div class="dialogButtons">
                <button class="win7Button default" value="yes" autofocus>Yes</button>
                <button class="win7Button" value="no">No</button>
            </div>
        </form>`;
    // Esc closes it with no answer, which counts as No
    dialog.addEventListener("close", () => {
        if (dialog.returnValue === "yes") window.location.replace("/shutdown");
    });
    document.body.appendChild(dialog);
}

export function askShutdown() {
    if (!dialog) build();
    dialog.returnValue = "";
    if (!dialog.open) dialog.showModal();
}
