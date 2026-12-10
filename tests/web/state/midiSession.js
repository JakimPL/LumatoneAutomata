import { parseConfig } from "../../../web/js/config/loader.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createMidiActions } from "../../../web/js/state/midiActions.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, readRawConfig } from "../fixtures.js";
import { createRecordingMidiInput } from "./fakeMidiInput.js";
import { createRecordingConnection, createRecordingMidiOutput } from "./fakeMidiOutput.js";

/** @typedef {import("../../../web/js/state/midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */

/**
 * A visit to the page: a fresh state, a recording MIDI connection, output and
 * input, and the MIDI actions that connect them.
 * @param {MidiPreferenceStore} preferences
 */
export function openMidiSession(preferences) {
    const store = createStore(createInitialState(parseConfig(readRawConfig()), SMALL_FIELD, Math.random));
    const midi = createRecordingMidiOutput(true);
    const input = createRecordingMidiInput();
    const connection = createRecordingConnection();
    const actions = createMidiActions({
        store,
        connection,
        midiOutput: midi.output,
        midiInput: input.input,
        preferences,
    });
    return { store, midi, input, connection, actions };
}
