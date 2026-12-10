// @ts-check

import { requireElement } from "../dom.js";
import { readVolumeLevel } from "./volumeLevel.js";

/** @typedef {import("../../state/actions.js").Actions} Actions */
/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */

const FADER_STEPS = 100;
const FADER_IDS = Object.freeze(["volume", "volume-drop"]);

/**
 * Connects the volume faders, the one on the panel and the one in the
 * drop-down of a narrow panel, to the loudness of the built-in sound, and
 * shows the loudness on the speaker glyph that opens the drop-down.
 * @param {AppStore} store
 * @param {Actions} actions
 * @returns {void}
 */
export function attachVolumeFaders(store, actions) {
    const faders = FADER_IDS.map((id) => requireElement(id, HTMLInputElement));
    const toggle = requireElement("volume-open", HTMLButtonElement);

    for (const fader of faders) {
        fader.max = String(FADER_STEPS);
        fader.addEventListener("input", () => actions.setVolume(fader.valueAsNumber / FADER_STEPS));
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        const value = String(Math.round(state.volume * FADER_STEPS));
        for (const fader of faders) {
            if (fader.value !== value) {
                fader.value = value;
            }
        }
        toggle.dataset.level = readVolumeLevel(state.volume);
    }

    store.subscribe(show);
    show(store.getState());
}
