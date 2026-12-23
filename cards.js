document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-project-url]").forEach(card => {
        card.addEventListener("click", event => {
            if (!event.target.closest("a")) {
                window.location.assign(card.dataset.projectUrl);
            }
        });
    });
});