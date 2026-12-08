// @ts-check

const VISIBLE_MILLISECONDS = 2200;
const VISIBLE_CLASS = "is-visible";

/**
 * Creates a function that shows a short message for a moment.
 * @param {HTMLElement} element
 * @returns {(text: string) => void}
 */
export function createToast(element) {
    /** @type {number | null} */
    let timer = null;

    return (text) => {
        element.textContent = text;
        element.classList.add(VISIBLE_CLASS);
        if (timer !== null) {
            window.clearTimeout(timer);
        }
        timer = window.setTimeout(() => element.classList.remove(VISIBLE_CLASS), VISIBLE_MILLISECONDS);
    };
}
