// @ts-check

import { getMessage } from "../../messages.js";
import { requireElement, showText } from "../dom.js";

/** @typedef {import("../../messages.js").MessageKey} MessageKey */

/** @typedef {"docked" | "sheet"} SettingsPlacement */

/**
 * @typedef {Object} SettingsHost
 * @property {(placement: SettingsPlacement) => void} place
 *   Shows the settings form next to the instrument, or keeps it in the sheet that opens on request.
 * @property {() => boolean} showsFormInSheet Whether the open sheet holds the settings form at this moment.
 * @property {() => void} open Opens the sheet.
 */

/** @type {Readonly<Record<SettingsPlacement, MessageKey>>} */
const SHEET_TITLES = Object.freeze({ docked: "settings.advanced.title", sheet: "settings.title" });

/**
 * Gives the settings form its place on the page. The same form serves both
 * placements; it moves between the deck next to the instrument and the sheet.
 * The sheet always holds the advanced settings, and its title names what it
 * shows.
 * @param {Object} options
 * @param {HTMLElement} options.rig Element that carries the placement for the style sheets.
 * @param {() => void} options.onSheetClosed
 * @returns {SettingsHost}
 */
export function createSettingsHost({ rig, onSheetClosed }) {
    const deck = requireElement("settings-deck", HTMLElement);
    const dialog = requireElement("settings-dialog", HTMLDialogElement);
    const sheetBody = requireElement("settings-sheet-body", HTMLElement);
    const sheetTitle = requireElement("settings-title", HTMLElement);
    const form = requireElement("settings-form", HTMLFormElement);
    const doneButton = requireElement("settings-done", HTMLButtonElement);
    const closeButton = requireElement("settings-close", HTMLButtonElement);
    /** @type {SettingsPlacement} */
    let placement = "sheet";

    doneButton.addEventListener("click", () => dialog.close());
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", onSheetClosed);

    return {
        place(nextPlacement) {
            if (nextPlacement === placement) {
                return;
            }
            placement = nextPlacement;
            if (placement === "docked") {
                deck.append(form);
            } else {
                sheetBody.prepend(form);
            }
            rig.dataset.settings = placement;
            dialog.dataset.settings = placement;
            showText(sheetTitle, getMessage(SHEET_TITLES[placement]));
        },
        showsFormInSheet: () => dialog.open && placement === "sheet",
        open() {
            dialog.showModal();
            doneButton.focus();
        },
    };
}
