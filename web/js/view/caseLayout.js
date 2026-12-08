// @ts-check

import { fitSpacing, projectKeyField } from "./projection.js";

/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("./projection.js").Orientation} Orientation */
/** @typedef {import("./projection.js").Projection} Projection */

const LARGEST_KEY_SPACING = 76;
/** @type {readonly Orientation[]} */
const ORIENTATIONS = ["horizontal", "vertical"];

/**
 * @param {HTMLElement} element
 * @returns {{ width: number, height: number }} Size of the element's content box.
 */
function measureContentBox(element) {
    const style = getComputedStyle(element);
    return {
        width: element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight),
        height: element.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom),
    };
}

/**
 * Keeps the instrument fitted to the screen. For each orientation it measures
 * the room the control panel leaves, then adopts the orientation that gives
 * the largest keys: panel above a horizontal keybed, or beside an upright one.
 * @param {Object} parts
 * @param {HTMLElement} parts.stage
 * @param {HTMLElement} parts.caseElement
 * @param {HTMLElement} parts.keybed
 * @param {KeyField} parts.keyField
 * @param {(projection: Projection) => void} parts.onProjection
 * @returns {() => void} Recomputes the layout on demand.
 */
export function attachCaseLayout({ stage, caseElement, keybed, keyField, onProjection }) {
    /**
     * @param {Orientation} orientation
     * @param {{ width: number, height: number }} room
     * @returns {{ orientation: Orientation, spacing: number, fits: boolean }}
     */
    function tryOrientation(orientation, room) {
        caseElement.dataset.orientation = orientation;
        keybed.style.setProperty("--keybed-width", "0px");
        keybed.style.setProperty("--keybed-height", "0px");
        const content = measureContentBox(caseElement);
        const paddingWidth = caseElement.offsetWidth - content.width;
        const paddingHeight = caseElement.offsetHeight - content.height;
        const availableWidth =
            orientation === "horizontal" ? room.width - paddingWidth : room.width - caseElement.offsetWidth;
        const availableHeight =
            orientation === "horizontal" ? room.height - caseElement.offsetHeight : room.height - paddingHeight;
        return {
            orientation,
            spacing: fitSpacing(keyField, orientation, availableWidth, availableHeight, LARGEST_KEY_SPACING),
            fits: caseElement.offsetWidth <= room.width && caseElement.offsetHeight <= room.height,
        };
    }

    function update() {
        const room = measureContentBox(stage);
        const candidates = ORIENTATIONS.map((orientation) => tryOrientation(orientation, room));
        const fitting = candidates.filter((candidate) => candidate.fits);
        const best = (fitting.length > 0 ? fitting : candidates).reduce((first, second) =>
            second.spacing > first.spacing ? second : first,
        );
        const projection = projectKeyField(keyField, best.orientation, best.spacing);
        caseElement.dataset.orientation = best.orientation;
        keybed.style.setProperty("--keybed-width", `${projection.width}px`);
        keybed.style.setProperty("--keybed-height", `${projection.height}px`);
        onProjection(projection);
    }

    new ResizeObserver(update).observe(stage);
    return update;
}
