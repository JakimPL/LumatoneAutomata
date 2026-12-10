// @ts-check

import { INSTRUMENTS, getInstrument } from "../audio/instruments.js";
import { getMessage } from "../messages.js";
import { isMidiAlone } from "../state/appState.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */
/** @typedef {import("../state/appState.js").AppState} AppState */

/** @type {MessageKey} */
const STAND_IN_NAME = "readout.sound.synth";

/** @type {MessageKey} */
const MIDI_NAME = "readout.sound.midi";

/**
 * Names what the notes are heard through: the instrument that plays, the
 * built-in synthesizer while it stands in, or MIDI once a port takes the notes
 * and the built-in sound is switched off.
 * @param {Pick<AppState, "sound" | "midi">} state
 * @returns {string}
 */
export function describeSound({ sound, midi }) {
    if (isMidiAlone(midi)) {
        return getMessage(MIDI_NAME);
    }
    return getMessage(sound.heard === null ? STAND_IN_NAME : getInstrument(sound.heard).name);
}

/**
 * @returns {string[]} Every name the sound display shows, so the display can keep room for the widest.
 */
export function listSoundNames() {
    return [...INSTRUMENTS.map((instrument) => instrument.name), STAND_IN_NAME, MIDI_NAME].map(getMessage);
}
