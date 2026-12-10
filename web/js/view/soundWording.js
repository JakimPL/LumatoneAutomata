// @ts-check

import { getMessage } from "../messages.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */
/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/appState.js").SoundSource} SoundSource */

/** @type {Readonly<Record<SoundSource, MessageKey>>} */
const SOURCE_NAMES = Object.freeze({
    piano: "readout.sound.piano",
    synth: "readout.sound.synth",
});

/** @type {MessageKey} */
const MIDI_NAME = "readout.sound.midi";

/**
 * Names what the notes are heard through: the built-in sound, or MIDI once a
 * port takes the notes and the built-in sound is switched off.
 * @param {Pick<AppState, "soundSource" | "midi">} state
 * @returns {string}
 */
export function describeSound({ soundSource, midi }) {
    const midiAlone = midi.output.portId !== null && !midi.builtInSound;
    return getMessage(midiAlone ? MIDI_NAME : SOURCE_NAMES[soundSource]);
}

/**
 * @returns {string[]} Every name the sound display shows, so the display can keep room for the widest.
 */
export function listSoundNames() {
    return [...Object.values(SOURCE_NAMES), MIDI_NAME].map(getMessage);
}
