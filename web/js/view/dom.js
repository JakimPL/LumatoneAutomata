// @ts-check

import { getMessage } from "../messages.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */

/**
 * Finds an element the page relies on.
 * @template {Element} ElementType
 * @param {string} id
 * @param {new () => ElementType} elementClass
 * @returns {ElementType}
 * @throws {Error} When the element is absent or of another type.
 */
export function requireElement(id, elementClass) {
    const element = document.getElementById(id);
    if (!(element instanceof elementClass)) {
        throw new Error(`Element #${id} is missing or has an unexpected type.`);
    }
    return element;
}

/**
 * Returns the drawing surface of a canvas.
 * @param {HTMLCanvasElement} canvas
 * @returns {CanvasRenderingContext2D}
 * @throws {Error} When the browser offers no 2D drawing for the canvas.
 */
export function getDrawingContext(canvas) {
    const context = canvas.getContext("2d");
    if (context === null) {
        throw new Error("This browser cannot draw on a canvas.");
    }
    return context;
}

/**
 * Shows a text in an element, touching the page only when the text differs.
 * @param {Element} element
 * @param {string} text
 * @returns {void}
 */
export function showText(element, text) {
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

/**
 * Fills in the text of every element marked with `data-message` and the
 * accessible name and tooltip of every element marked with `data-message-label`.
 * @param {ParentNode} root
 * @returns {void}
 */
export function applyMessages(root) {
    root.querySelectorAll("[data-message]").forEach((element) => {
        element.textContent = getMessage(/** @type {MessageKey} */ (element.getAttribute("data-message")));
    });
    root.querySelectorAll("[data-message-label]").forEach((element) => {
        const label = getMessage(/** @type {MessageKey} */ (element.getAttribute("data-message-label")));
        element.setAttribute("aria-label", label);
        if (element instanceof HTMLButtonElement) {
            element.title = label;
        }
    });
}
