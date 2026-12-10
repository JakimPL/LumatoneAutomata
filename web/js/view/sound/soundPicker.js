// @ts-check

import { INSTRUMENTS, getInstrument } from "../../audio/instruments.js";
import { getMessage } from "../../messages.js";
import { requireElement, showText } from "../dom.js";
import { placeDropDown } from "../dropDownPlacement.js";
import { createSoundList } from "./soundList.js";

/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/appState.js").SoundState} SoundState */
/** @typedef {import("../../state/soundActions.js").SoundActions} SoundActions */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} SoundPicker
 * @property {() => void} open Opens the instrument choice under the sound display, or in the middle of a small screen.
 */

/**
 * Connects the instrument choice: the drop-down that the sound display opens,
 * and the Sound field of the settings sheet that opens it on screens too small
 * for the display to show the sound. The drop-down stays open after a pick, so
 * instruments can be compared one after another, and it keeps one size while
 * they load.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {SoundActions} dependencies.soundActions
 * @returns {SoundPicker}
 */
export function attachSoundPicker({ store, soundActions }) {
    const dialog = requireElement("sound-dialog", HTMLDialogElement);
    const closeButton = requireElement("sound-close", HTMLButtonElement);
    const displayButton = requireElement("readout-sound-open", HTMLButtonElement);
    const display = requireElement("readout", HTMLElement);
    const settingButton = requireElement("setting-sound", HTMLButtonElement);
    const settingName = requireElement("setting-sound-name", HTMLElement);
    const list = createSoundList({
        container: requireElement("sound-instruments", HTMLElement),
        onChoice: (id) => void soundActions.chooseInstrument(id),
    });
    /** @type {SoundState | null} */
    let shownSound = null;
    settingName.dataset.widest = INSTRUMENTS.map((instrument) => getMessage(instrument.name)).join("\n");

    /**
     * Hangs the drop-down under the display, their left edges in line, while the display shows the sound; centers it
     * otherwise.
     * @returns {void}
     */
    function place() {
        const anchored = displayButton.getBoundingClientRect().width > 0;
        dialog.dataset.placement = anchored ? "anchored" : "centered";
        if (anchored) {
            const { left, top, bottom } = display.getBoundingClientRect();
            const position = placeDropDown(
                { left, top, bottom, right: left + dialog.offsetWidth },
                { width: dialog.offsetWidth, height: dialog.offsetHeight },
                { width: window.innerWidth, height: window.innerHeight },
            );
            dialog.style.setProperty("--drop-left", `${position.left}px`);
            dialog.style.setProperty("--drop-top", `${position.top}px`);
        }
    }

    /**
     * @returns {void}
     */
    function open() {
        dialog.showModal();
        place();
        list.focus();
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        if (state.sound === shownSound) {
            return;
        }
        shownSound = state.sound;
        list.show(state.sound);
        showText(settingName, getMessage(getInstrument(state.sound.chosen).name));
    }

    displayButton.addEventListener("click", open);
    settingButton.addEventListener("click", open);
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
    window.addEventListener("resize", () => dialog.close());

    store.subscribe(show);
    show(store.getState());

    return { open };
}
