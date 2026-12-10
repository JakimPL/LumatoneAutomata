// @ts-check

/**
 * @typedef {Object} Box
 * @property {number} left
 * @property {number} top
 * @property {number} right
 * @property {number} bottom
 */

/**
 * @typedef {Object} Size
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {Object} Position
 * @property {number} left
 * @property {number} top
 */

const ANCHOR_GAP = 10;
const VIEWPORT_MARGIN = 12;

/**
 * @param {number} value
 * @param {number} lowest
 * @param {number} highest
 * @returns {number} The value held between the bounds; the lowest bound wins when they cross.
 */
function clamp(value, lowest, highest) {
    return Math.max(lowest, Math.min(value, highest));
}

/**
 * Places a drop-down panel next to the control that opens it. The panel hangs
 * under the control with their right edges in line. It rises above the control
 * when the space under it is too short, and it always stays inside the
 * viewport.
 * @param {Box} anchor The control, in viewport coordinates.
 * @param {Size} panel
 * @param {Size} viewport
 * @returns {Position} The top left corner of the panel, in viewport coordinates.
 */
export function placeDropDown(anchor, panel, viewport) {
    const lowestTop = viewport.height - panel.height - VIEWPORT_MARGIN;
    const below = anchor.bottom + ANCHOR_GAP;
    const above = anchor.top - ANCHOR_GAP - panel.height;
    const top = below <= lowestTop || above < VIEWPORT_MARGIN ? below : above;
    return {
        left: clamp(anchor.right - panel.width, VIEWPORT_MARGIN, viewport.width - panel.width - VIEWPORT_MARGIN),
        top: clamp(top, VIEWPORT_MARGIN, lowestTop),
    };
}
