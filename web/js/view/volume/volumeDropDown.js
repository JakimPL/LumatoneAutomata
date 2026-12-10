// @ts-check

import { requireElement } from "../dom.js";
import { placeDropDown } from "../dropDownPlacement.js";

/**
 * Opens the volume fader in a drop-down under the speaker glyph, which stands
 * in for the fader while the panel leaves it too little room.
 * @returns {void}
 */
export function attachVolumeDropDown() {
    const dialog = requireElement("volume-dialog", HTMLDialogElement);
    const toggle = requireElement("volume-open", HTMLButtonElement);
    const fader = requireElement("volume-drop", HTMLInputElement);

    /**
     * @returns {void}
     */
    function placeUnderGlyph() {
        const position = placeDropDown(
            toggle.getBoundingClientRect(),
            { width: dialog.offsetWidth, height: dialog.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
        );
        dialog.style.setProperty("--drop-left", `${position.left}px`);
        dialog.style.setProperty("--drop-top", `${position.top}px`);
    }

    toggle.addEventListener("click", () => {
        dialog.showModal();
        placeUnderGlyph();
        fader.focus();
    });
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
    window.addEventListener("resize", () => dialog.close());
}
