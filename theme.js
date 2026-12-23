
const systemTheme = window.matchMedia(
    "(prefers-color-scheme: dark)"
);

function getSavedTheme() {
    try {
        return localStorage.getItem("theme");
    } catch {
        return null;
    }
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;

    const button = document.getElementById("theme-toggle");

    if (button) {
        button.setAttribute(
            "aria-label",
            theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
        );
    }
}

applyTheme(
    getSavedTheme() ||
    (systemTheme.matches ? "dark" : "light")
);

document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme-toggle");

    applyTheme(document.documentElement.dataset.theme);

    if (button) {
        button.addEventListener("click", () => {
            const nextTheme =
                document.documentElement.dataset.theme === "dark"
                    ? "light"
                    : "dark";

            applyTheme(nextTheme);

            try {
                localStorage.setItem("theme", nextTheme);
            } catch {}
        });
    }
});

systemTheme.addEventListener("change", (event) => {
    if (!getSavedTheme()) {
        applyTheme(event.matches ? "dark" : "light");
    }
});
