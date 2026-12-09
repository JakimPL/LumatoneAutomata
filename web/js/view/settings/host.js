// @ts-check

import { requireElement } from "../dom.js";

/** @typedef {"docked" | "sheet"} SettingsPlacement */

/**
 * @typedef {Object} SettingsHost
 * @property {(placement: SettingsPlacement) => void} place
 *   Shows the settings next to the instrument, or keeps them in the sheet that opens on request.
 * @property {() => boolean} isSheetOpen
 * @property {() => void} open Opens the sheet, or moves keyboard focus to the docked settings.
 */

/**
 * Gives the settings form its place on the page. The same form serves both
 * placements; it moves between the deck next to the instrument and the sheet.
 * @param {Object} options
 * @param {HTMLElement} options.rig Element that carries the placement for the style sheets.
 * @param {() => void} options.onSheetClosed
 * @returns {SettingsHost}
 */
export function createSettingsHost({ rig, onSheetClosed }) {
    const deck = requireElement("settings-deck", HTMLElement);
    const dialog = requireElement("settings-dialog", HTMLDialogElement);
    const form = requireElement("settings-form", HTMLFormElement);
    const firstControl = requireElement("setting-rule", HTMLInputElement);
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
            (placement === "docked" ? deck : dialog).append(form);
            rig.dataset.settings = placement;
        },
        isSheetOpen: () => dialog.open,
        open() {
            if (placement === "docked") {
                firstControl.focus();
                return;
            }
            dialog.showModal();
            doneButton.focus();
        },
    };
}
