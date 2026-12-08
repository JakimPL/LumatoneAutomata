// @ts-check

import { formatMessage, getMessage } from "../messages.js";
import { getNoteName, isPlayableNote } from "../music/noteNames.js";
import { requireElement, showText } from "./dom.js";

/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/store.js").Store<AppState>} AppStore */

const GENERATION_DIGITS = 4;
const LIT_DIGITS = 3;

/**
 * Keeps the panel display and the tempo legend in step with the state:
 * generation, number of lit keys, note under the pointer, sound source, tempo.
 * @param {AppStore} store
 * @returns {void}
 */
export function attachReadout(store) {
    const generation = requireElement("readout-generation", HTMLElement);
    const lit = requireElement("readout-lit", HTMLElement);
    const key = requireElement("readout-key", HTMLElement);
    const sound = requireElement("readout-sound", HTMLElement);
    const tempo = requireElement("legend-tempo", HTMLElement);

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        const litCount = state.cells.reduce((count, value) => count + value, 0);
        const hoveredNote = state.hoveredCell === null ? null : state.noteValues[state.hoveredCell];
        showText(generation, String(state.generation).padStart(GENERATION_DIGITS, "0"));
        showText(lit, String(litCount).padStart(LIT_DIGITS, "0"));
        showText(
            key,
            hoveredNote !== null && isPlayableNote(hoveredNote) ? getNoteName(hoveredNote) : getMessage("readout.empty"),
        );
        showText(sound, getMessage(state.soundSource === "piano" ? "readout.sound.piano" : "readout.sound.synth"));
        showText(tempo, formatMessage("controls.tempo.legend", { tempo: state.settings.tempo }));
    }

    store.subscribe(show);
    show(store.getState());
}
