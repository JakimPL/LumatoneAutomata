// @ts-check

import { fitSpacing, projectKeyField } from "./projection.js";

/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("./projection.js").Orientation} Orientation */
/** @typedef {import("./projection.js").Projection} Projection */
/** @typedef {import("./settings/host.js").SettingsHost} SettingsHost */

/** @typedef {"below" | "beside"} DeckSide */
/** @typedef {{ width: number, height: number }} Room */

/**
 * One way of fitting the instrument on the screen.
 * @typedef {Object} Arrangement
 * @property {Orientation} orientation
 * @property {number} spacing Largest key spacing the arrangement allows.
 * @property {boolean} fits Whether the instrument stays inside the screen.
 * @property {boolean} docked Whether the settings sit on the screen next to the instrument.
 */

const LARGEST_KEY_SPACING = 76;
const COMFORTABLE_KEY_SPACING = 22;
const NEGLIGIBLE_DOCKING_COST = 0.1;
const DOCKING_PASSES = 4;
/** @type {readonly Orientation[]} */
const ORIENTATIONS = ["horizontal", "vertical"];
/** @type {Readonly<Record<Orientation, DeckSide>>} */
const DECK_SIDES = { horizontal: "below", vertical: "beside" };

/**
 * @param {HTMLElement} element
 * @returns {Room} Size of the element's content box.
 */
function measureContentBox(element) {
    const style = getComputedStyle(element);
    return {
        width: element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight),
        height: element.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom),
    };
}

/**
 * @param {readonly Arrangement[]} arrangements At least one arrangement.
 * @returns {Arrangement} The one with the largest keys; the earliest wins a tie.
 */
function pickLargestKeys(arrangements) {
    return arrangements.reduce((first, second) => (second.spacing > first.spacing ? second : first));
}

/**
 * Keeps the instrument fitted to the screen. The panel sits above a horizontal
 * keybed or beside an upright one, and the settings dock under a horizontal
 * instrument or beside an upright one. The instrument shrinks to make room for
 * the docked settings, and the layout adopts the orientation that leaves the
 * largest keys. Docking holds while the keys stay comfortably large or give up
 * a negligible share of their size; past that point the settings move to the
 * sheet and the instrument takes the whole screen. While the sheet shows the
 * settings form, the form stays there.
 * @param {Object} parts
 * @param {HTMLElement} parts.stage
 * @param {HTMLElement} parts.rig Element that holds the instrument and the docked settings.
 * @param {HTMLElement} parts.caseElement
 * @param {HTMLElement} parts.keybed
 * @param {KeyField} parts.keyField
 * @param {SettingsHost} parts.settingsHost
 * @param {(projection: Projection) => void} parts.onProjection
 * @returns {() => void} Recomputes the layout on demand.
 */
export function attachCaseLayout({ stage, rig, caseElement, keybed, keyField, settingsHost, onProjection }) {
    /**
     * @param {Orientation} orientation
     * @returns {void}
     */
    function orient(orientation) {
        caseElement.dataset.orientation = orientation;
        rig.dataset.deck = DECK_SIDES[orientation];
    }

    /**
     * @param {Orientation} orientation
     * @param {number} spacing
     * @returns {Projection}
     */
    function arrange(orientation, spacing) {
        const projection = projectKeyField(keyField, orientation, spacing);
        orient(orientation);
        keybed.style.setProperty("--keybed-width", `${projection.width}px`);
        keybed.style.setProperty("--keybed-height", `${projection.height}px`);
        return projection;
    }

    /**
     * @param {Orientation} orientation
     * @param {Room} room
     * @returns {Arrangement} The fit of the instrument on its own.
     */
    function tryOrientation(orientation, room) {
        orient(orientation);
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
            docked: false,
        };
    }

    /**
     * Shrinks the keybed until the instrument and the docked settings fit the
     * room together.
     * @param {Arrangement} arrangement Fit of the instrument on its own.
     * @param {Room} room
     * @param {number} smallestSpacing
     * @returns {number | null} The key spacing, when it stays at or above the smallest accepted one.
     */
    function findDockedSpacing(arrangement, room, smallestSpacing) {
        let spacing = arrangement.spacing;
        for (let pass = 0; pass < DOCKING_PASSES && spacing >= smallestSpacing; pass += 1) {
            arrange(arrangement.orientation, spacing);
            const excessWidth = Math.max(0, rig.offsetWidth - room.width);
            const excessHeight = Math.max(0, rig.offsetHeight - room.height);
            if (excessWidth === 0 && excessHeight === 0) {
                return spacing;
            }
            spacing = fitSpacing(
                keyField,
                arrangement.orientation,
                keybed.offsetWidth - excessWidth,
                keybed.offsetHeight - excessHeight,
                LARGEST_KEY_SPACING,
            );
        }
        return null;
    }

    /**
     * @param {readonly Arrangement[]} arrangements Fits of the instrument on its own.
     * @param {Room} room
     * @returns {Arrangement[]} The arrangements that also hold the docked settings.
     */
    function dockSettings(arrangements, room) {
        if (settingsHost.showsFormInSheet() || arrangements.length === 0) {
            return [];
        }
        const smallestSpacing = Math.min(
            COMFORTABLE_KEY_SPACING,
            pickLargestKeys(arrangements).spacing * (1 - NEGLIGIBLE_DOCKING_COST),
        );
        settingsHost.place("docked");
        /** @type {Arrangement[]} */
        const docked = [];
        for (const arrangement of arrangements) {
            const spacing = findDockedSpacing(arrangement, room, smallestSpacing);
            if (spacing !== null) {
                docked.push({ ...arrangement, spacing, docked: true });
            }
        }
        return docked;
    }

    function update() {
        const room = measureContentBox(stage);
        const alone = ORIENTATIONS.map((orientation) => tryOrientation(orientation, room));
        const fitting = alone.filter((arrangement) => arrangement.fits);
        const docked = dockSettings(fitting, room);
        const best = pickLargestKeys(docked.length > 0 ? docked : fitting.length > 0 ? fitting : alone);
        settingsHost.place(best.docked ? "docked" : "sheet");
        onProjection(arrange(best.orientation, best.spacing));
    }

    new ResizeObserver(update).observe(stage);
    return update;
}
