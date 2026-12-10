import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseConfig } from "../../../web/js/config/loader.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createMidiActions } from "../../../web/js/state/midiActions.js";
import { createMidiPreferenceStore } from "../../../web/js/state/midiPreferences.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, readRawConfig } from "../fixtures.js";
import { createMemoryStorage } from "./fakeStorage.js";
import { createRecordingMidiOutput } from "./fakeMidiOutput.js";

/** @typedef {import("../../../web/js/state/appState.js").MidiState} MidiState */
/** @typedef {import("../../../web/js/state/midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */

const THROUGH = { id: "through", name: "Midi Through:Midi Through Port-0 14:0" };
const FIRST_SESSION_SYNTHESIZER = { id: "synthesizer-24", name: "SL STUDIO:SL STUDIO MIDI 1 24:0" };
const REPLUGGED_SYNTHESIZER = { id: "synthesizer-28", name: "SL STUDIO:SL STUDIO MIDI 1 28:0" };

/**
 * @param {MidiPreferenceStore} preferences
 */
function openSession(preferences) {
    const store = createStore(createInitialState(parseConfig(readRawConfig()), SMALL_FIELD, Math.random));
    const midi = createRecordingMidiOutput(true);
    const actions = createMidiActions({ store, midiOutput: midi.output, preferences });
    return { store, midi, actions };
}

/**
 * @param {Partial<MidiState>} choices
 * @returns {MidiPreferenceStore} A store holding the choices of an earlier visit on top of the first-visit state.
 */
function rememberChoices(choices) {
    const preferences = createMidiPreferenceStore(createMemoryStorage().openStorage);
    const { store } = openSession(preferences);
    preferences.save({ ...store.getState().midi, ...choices });
    return preferences;
}

describe("Returning to the page in Firefox scenario", () => {
    const preferences = rememberChoices({
        portName: FIRST_SESSION_SYNTHESIZER.name,
        channel: 3,
        builtInSound: false,
        oneNoteAtATime: true,
    });
    const { store, midi, actions } = openSession(preferences);

    it("takes in the choices of the earlier visit", () => {
        actions.restore();
        const { portName, channel, builtInSound, oneNoteAtATime } = store.getState().midi;
        assert.deepEqual(
            { portName, channel, builtInSound, oneNoteAtATime },
            { portName: FIRST_SESSION_SYNTHESIZER.name, channel: 3, builtInSound: false, oneNoteAtATime: true },
        );
    });

    it("hands the choices to the MIDI output and asks for access", () => {
        assert.deepEqual(midi.channels, [3]);
        assert.deepEqual(midi.oneNoteModes, [true]);
        assert.equal(midi.connections, 1);
    });

    it("finds the chosen port again under new system numbers", () => {
        actions.receivePorts("ready", [THROUGH, REPLUGGED_SYNTHESIZER]);
        assert.deepEqual(midi.selections, [REPLUGGED_SYNTHESIZER.id]);
        assert.equal(store.getState().midi.portId, REPLUGGED_SYNTHESIZER.id);
        assert.equal(store.getState().midi.status, "ready");
    });

    it("sets aside a port that failed until the person chooses it", () => {
        actions.markPortUnavailable(REPLUGGED_SYNTHESIZER.id);
        actions.receivePorts("ready", [THROUGH, REPLUGGED_SYNTHESIZER]);
        assert.equal(midi.selections.at(-1), null);
        assert.equal(store.getState().midi.portId, null);
    });

    it("tries the port again when the person chooses it", () => {
        actions.selectPort(REPLUGGED_SYNTHESIZER.id);
        assert.equal(midi.selections.at(-1), REPLUGGED_SYNTHESIZER.id);
        assert.equal(store.getState().midi.unavailablePortId, null);
        assert.equal(preferences.load()?.portName, REPLUGGED_SYNTHESIZER.name);
    });

    it("opens the port afresh on request", () => {
        actions.reconnect();
        assert.equal(midi.reconnections, 1);
    });
});

describe("First visit scenario", () => {
    const preferences = createMidiPreferenceStore(createMemoryStorage().openStorage);
    const { store, midi, actions } = openSession(preferences);

    it("waits for the person to ask for MIDI", () => {
        actions.restore();
        assert.equal(midi.connections, 0);
    });

    it("asks for access on request", () => {
        actions.connect();
        assert.equal(midi.connections, 1);
    });

    it("selects no port until one is chosen", () => {
        actions.receivePorts("ready", [THROUGH, FIRST_SESSION_SYNTHESIZER]);
        assert.deepEqual(midi.selections, [null]);
    });

    it("selects no port for a port that is gone", () => {
        actions.selectPort("gone");
        assert.equal(midi.selections.at(-1), null);
        assert.equal(store.getState().midi.portName, null);
    });

    it("hands the choices to the MIDI output and remembers them", () => {
        actions.setChannel(2);
        actions.setBuiltInSound(false);
        actions.setOneNoteAtATime(true);
        assert.deepEqual(midi.channels, [2]);
        assert.deepEqual(midi.oneNoteModes, [true]);
        assert.deepEqual(preferences.load(), { portName: null, channel: 2, builtInSound: false, oneNoteAtATime: true });
    });
});

describe("Returning to the page without a chosen port", () => {
    it("brings back the choices and waits for the person to ask for MIDI", () => {
        const { store, midi, actions } = openSession(rememberChoices({ channel: 7 }));
        actions.restore();
        assert.equal(store.getState().midi.channel, 7);
        assert.equal(midi.connections, 0);
    });
});
