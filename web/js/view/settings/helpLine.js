// @ts-check

import { showText } from "../dom.js";
import { findFieldError } from "./fieldNote.js";

const HELP_SELECTOR = "[data-help]";
const FIELD_SELECTOR = ".field";
const INVALID_CLASS = "is-invalid";

/**
 * @typedef {Object} HelpLine
 * @property {() => void} refresh Shows the text that applies at this moment.
 */

/**
 * @param {EventTarget | null} target
 * @returns {HTMLElement | null} The nearest element that carries an explanation.
 */
function findExplained(target) {
    if (!(target instanceof Element)) {
        return null;
    }
    const explained = target.closest(HELP_SELECTOR) ?? target.closest(FIELD_SELECTOR);
    return explained instanceof HTMLElement ? explained : null;
}

/**
 * @param {HTMLElement} explained
 * @returns {string}
 */
function readExplanation(explained) {
    return explained.dataset.help ?? explained.querySelector(".field__note")?.textContent ?? "";
}

/**
 * Keeps one line of help for a group of fields. In order of priority it shows
 * what to correct in an entry, the explanation of the control under the
 * pointer, the explanation of the control with keyboard focus, and the
 * resting text.
 * @param {Object} parts
 * @param {HTMLElement} parts.fields Element that holds the fields.
 * @param {HTMLElement} parts.output Element that shows the line.
 * @param {() => string} parts.getRestingText
 * @returns {HelpLine}
 */
export function createHelpLine({ fields, output, getRestingText }) {
    /** @type {HTMLElement | null} */
    let pointed = null;
    /** @type {HTMLElement | null} */
    let focused = null;

    function refresh() {
        const error = findFieldError(fields);
        const explained = pointed ?? focused;
        showText(
            output,
            error?.textContent ?? (explained === null ? getRestingText() : readExplanation(explained)),
        );
        output.classList.toggle(INVALID_CLASS, error !== null);
    }

    fields.addEventListener("pointerover", (event) => {
        pointed = findExplained(event.target);
        refresh();
    });
    fields.addEventListener("pointerleave", () => {
        pointed = null;
        refresh();
    });
    fields.addEventListener("focusin", (event) => {
        focused = findExplained(event.target);
        refresh();
    });
    fields.addEventListener("focusout", () => {
        focused = null;
        refresh();
    });

    return { refresh };
}
