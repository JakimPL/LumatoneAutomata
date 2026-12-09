// @ts-check

import { formatMessage, getMessage } from "../messages.js";
import { getNoteName, isPlayableNote } from "../music/noteNames.js";
import { requireElement, showText } from "./dom.js";

/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/store.js").Store<AppState>} AppStore */

const GENERATION_DIGITS = 4;
const LIT_DIGITS = 3;

/**
 * @param {AppState} state
 * @returns {string} Where the notes are heard: the built-in sound, MIDI or both.
 */
function describeSound(state) {
    const source = getMessage(state.soundSource === "piano" ? "readout.sound.piano" : "readout.sound.synth");
    if (state.midi.portId === null) {
        return source;
    }
    return state.midi.builtInSound
        ? formatMessage("readout.sound.withMidi", { source })
        : getMessage("readout.sound.midi");
}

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
        showText(sound, describeSound(state));
        showText(tempo, formatMessage("controls.tempo.legend", { tempo: state.settings.tempo }));
    }

    store.subscribe(show);
    show(store.getState());
}
