// metric-marquee.js - Handles marquee animation for metric card labels

window.getBoundingClientRect = function (element) {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
};

window.addClass = function (element, className) {
    if (element && element.classList) {
        element.classList.add(className);
    }
};