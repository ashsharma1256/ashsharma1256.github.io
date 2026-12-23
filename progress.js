document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div");

    bar.className = "reading-progress";
    bar.setAttribute("aria-hidden", "true");

    const header = document.querySelector("header");

    if (!header) return;

    header.appendChild(bar);

    function updateProgress() {
        const height =
            document.documentElement.scrollHeight -
            window.innerHeight;

        const progress = height > 0
            ? window.scrollY / height
            : 0;

        const fraction = Math.min(1, Math.max(0, progress));

        bar.style.transform = `scaleX(${fraction})`;
    }

    window.addEventListener("scroll", updateProgress, {
        passive: true
    });

    window.addEventListener("resize", updateProgress);
    window.addEventListener("load", updateProgress);

    updateProgress();
});