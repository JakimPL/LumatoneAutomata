import { parseConfig } from "../../../web/js/config/loader.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createMidiActions } from "../../../web/js/state/midiActions.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, readRawConfig } from "../fixtures.js";
import { createRecordingMidiOutput } from "./fakeMidiOutput.js";

/** @typedef {import("../../../web/js/state/midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */

/**
 * A visit to the page: a fresh state, a recording MIDI output and the MIDI
 * actions that connect them.
 * @param {MidiPreferenceStore} preferences
 */
export function openMidiSession(preferences) {
    const store = createStore(createInitialState(parseConfig(readRawConfig()), SMALL_FIELD, Math.random));
    const midi = createRecordingMidiOutput(true);
    const actions = createMidiActions({ store, midiOutput: midi.output, preferences });
    return { store, midi, actions };
}
