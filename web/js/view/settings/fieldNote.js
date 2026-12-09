// @ts-check

import { showText } from "../dom.js";

const FIELD_SELECTOR = ".field";
const INVALID_CLASS = "is-invalid";

/**
 * Shows the explanation of a field and marks the field as valid.
 * @param {HTMLElement} note
 * @param {string} text
 * @returns {void}
 */
export function showFieldNote(note, text) {
    showText(note, text);
    note.closest(FIELD_SELECTOR)?.classList.remove(INVALID_CLASS);
}

/**
 * Replaces the explanation of a field with what to correct in its entry.
 * @param {HTMLElement} note
 * @param {string} text
 * @returns {void}
 */
export function showFieldError(note, text) {
    showText(note, text);
    note.closest(FIELD_SELECTOR)?.classList.add(INVALID_CLASS);
}

/**
 * @param {HTMLElement} note
 * @returns {boolean} Whether the note currently reports an entry to correct.
 */
export function reportsError(note) {
    return note.closest(FIELD_SELECTOR)?.classList.contains(INVALID_CLASS) === true;
}

/**
 * Withdraws the error of the field an element belongs to, so the next refresh
 * shows the field's regular explanation.
 * @param {Element} element
 * @returns {void}
 */
export function withdrawFieldError(element) {
    element.closest(FIELD_SELECTOR)?.classList.remove(INVALID_CLASS);
}

/**
 * @param {ParentNode} root
 * @returns {HTMLElement | null} The note of the first field that reports an error.
 */
export function findFieldError(root) {
    return root.querySelector(`${FIELD_SELECTOR}.${INVALID_CLASS} .field__note`);
}
