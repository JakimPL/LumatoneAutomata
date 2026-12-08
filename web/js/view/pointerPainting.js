// @ts-check

import { findCellAt } from "./projection.js";

/** @typedef {import("./projection.js").Projection} Projection */

const SECONDARY_MOUSE_BUTTON = 2;
const SAMPLES_PER_SPACING = 3;

/**
 * Lets a person paint keys. With a mouse, the left button lights keys and the
 * right button turns them off. With a finger or pen, the first key touched
 * flips and the rest of the stroke repeats that change.
 * @param {Object} options
 * @param {HTMLElement} options.surface Element that covers the keybed and receives the pointer.
 * @param {() => Projection | null} options.getProjection
 * @param {(index: number) => boolean} options.isLit
 * @param {(index: number, lit: boolean) => void} options.onPaint
 * @param {(index: number | null) => void} options.onHover
 * @returns {void}
 */
export function attachPointerPainting({ surface, getProjection, isLit, onPaint, onHover }) {
    /** @type {{ pointerId: number, lit: boolean | null, x: number, y: number } | null} */
    let stroke = null;

    /**
     * @param {PointerEvent} event
     * @returns {{ x: number, y: number }}
     */
    function locate(event) {
        const bounds = surface.getBoundingClientRect();
        return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }

    /**
     * @param {Projection} projection
     * @param {number} x
     * @param {number} y
     * @returns {void}
     */
    function paintAt(projection, x, y) {
        const index = findCellAt(projection, x, y);
        if (stroke === null || index === null) {
            return;
        }
        if (stroke.lit === null) {
            stroke.lit = !isLit(index);
        }
        onPaint(index, stroke.lit);
    }

    surface.addEventListener("pointerdown", (event) => {
        const projection = getProjection();
        if (projection === null || stroke !== null) {
            return;
        }
        const { x, y } = locate(event);
        const lit = event.pointerType === "mouse" ? event.button !== SECONDARY_MOUSE_BUTTON : null;
        stroke = { pointerId: event.pointerId, lit, x, y };
        surface.setPointerCapture(event.pointerId);
        paintAt(projection, x, y);
        event.preventDefault();
    });

    surface.addEventListener("pointermove", (event) => {
        const projection = getProjection();
        if (projection === null) {
            return;
        }
        const { x, y } = locate(event);
        if (event.pointerType === "mouse") {
            onHover(findCellAt(projection, x, y));
        }
        if (stroke === null || stroke.pointerId !== event.pointerId) {
            return;
        }
        const distance = Math.hypot(x - stroke.x, y - stroke.y);
        const sampleCount = Math.max(1, Math.ceil((distance / projection.spacing) * SAMPLES_PER_SPACING));
        for (let sample = 1; sample <= sampleCount; sample += 1) {
            const progress = sample / sampleCount;
            paintAt(projection, stroke.x + (x - stroke.x) * progress, stroke.y + (y - stroke.y) * progress);
        }
        stroke.x = x;
        stroke.y = y;
    });

    /**
     * @param {PointerEvent} event
     * @returns {void}
     */
    function endStroke(event) {
        if (stroke !== null && stroke.pointerId === event.pointerId) {
            stroke = null;
        }
    }

    surface.addEventListener("pointerup", endStroke);
    surface.addEventListener("pointercancel", endStroke);
    surface.addEventListener("pointerleave", () => onHover(null));
    surface.addEventListener("contextmenu", (event) => event.preventDefault());
}
