import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createMidiPreferenceStore } from "../../../web/js/state/midiPreferences.js";
import { createMemoryStorage } from "./fakeStorage.js";
import { openMidiSession } from "./midiSession.js";

/** @typedef {import("../../../web/js/state/appState.js").MidiState} MidiState */
/** @typedef {import("../../../web/js/state/appState.js").MidiPortChoice} MidiPortChoice */
/** @typedef {import("../../../web/js/state/midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */

const THROUGH = { id: "through", name: "Midi Through:Midi Through Port-0 14:0" };
const FIRST_SESSION_SYNTHESIZER = { id: "synthesizer-24", name: "SL STUDIO:SL STUDIO MIDI 1 24:0" };
const REPLUGGED_SYNTHESIZER = { id: "synthesizer-28", name: "SL STUDIO:SL STUDIO MIDI 1 28:0" };
const FIRST_SESSION_KEYBOARD = { id: "keyboard-20", name: "Keystation:Keystation MIDI 1 20:0" };
const REPLUGGED_KEYBOARD = { id: "keyboard-32", name: "Keystation:Keystation MIDI 1 32:0" };

/**
 * @param {string} portName
 * @returns {MidiPortChoice} The choice of a port by name, as an earlier visit leaves it.
 */
function choosePortNamed(portName) {
    return { portId: null, portName, unavailablePortId: null };
}

/**
 * @param {Partial<MidiState>} choices
 * @returns {MidiPreferenceStore} A store holding the choices of an earlier visit on top of the first-visit state.
 */
function rememberChoices(choices) {
    const preferences = createMidiPreferenceStore(createMemoryStorage().openStorage);
    const { store } = openMidiSession(preferences);
    preferences.save({ ...store.getState().midi, ...choices });
    return preferences;
}

describe("Returning to the page in Firefox scenario", () => {
    const preferences = rememberChoices({
        output: choosePortNamed(FIRST_SESSION_SYNTHESIZER.name),
        input: choosePortNamed(FIRST_SESSION_KEYBOARD.name),
        channel: 3,
        builtInSound: false,
        oneNoteAtATime: true,
    });
    const { store, midi, input, connection, actions } = openMidiSession(preferences);

    it("takes in the choices of the earlier visit", () => {
        actions.restore();
        const { output, input: inputChoice, channel, builtInSound, oneNoteAtATime } = store.getState().midi;
        assert.deepEqual(
            { outputName: output.portName, inputName: inputChoice.portName, channel, builtInSound, oneNoteAtATime },
            {
                outputName: FIRST_SESSION_SYNTHESIZER.name,
                inputName: FIRST_SESSION_KEYBOARD.name,
                channel: 3,
                builtInSound: false,
                oneNoteAtATime: true,
            },
        );
    });

    it("hands the choices to the MIDI output and asks for access", () => {
        assert.deepEqual(midi.channels, [3]);
        assert.deepEqual(midi.oneNoteModes, [true]);
        assert.equal(connection.connections, 1);
    });

    it("finds the chosen ports again under new system numbers", () => {
        actions.receivePorts("ready", { output: [THROUGH, REPLUGGED_SYNTHESIZER], input: [THROUGH, REPLUGGED_KEYBOARD] });
        assert.deepEqual(midi.selections, [REPLUGGED_SYNTHESIZER.id]);
        assert.deepEqual(input.selections, [REPLUGGED_KEYBOARD.id]);
        assert.equal(store.getState().midi.output.portId, REPLUGGED_SYNTHESIZER.id);
        assert.equal(store.getState().midi.input.portId, REPLUGGED_KEYBOARD.id);
        assert.equal(store.getState().midi.status, "ready");
    });

    it("sets aside a port that failed until the person chooses it", () => {
        actions.markPortUnavailable("output", REPLUGGED_SYNTHESIZER.id);
        actions.receivePorts("ready", { output: [THROUGH, REPLUGGED_SYNTHESIZER], input: [THROUGH, REPLUGGED_KEYBOARD] });
        assert.equal(midi.selections.at(-1), null);
        assert.equal(store.getState().midi.output.portId, null);
        assert.equal(input.selections.at(-1), REPLUGGED_KEYBOARD.id);
    });

    it("tries the port again when the person chooses it", () => {
        actions.selectPort("output", REPLUGGED_SYNTHESIZER.id);
        assert.equal(midi.selections.at(-1), REPLUGGED_SYNTHESIZER.id);
        assert.equal(store.getState().midi.output.unavailablePortId, null);
        assert.equal(preferences.load()?.outputPortName, REPLUGGED_SYNTHESIZER.name);
    });

    it("sets aside an input port that failed to open", () => {
        actions.markPortUnavailable("input", REPLUGGED_KEYBOARD.id);
        assert.deepEqual(store.getState().midi.input, {
            portId: null,
            portName: FIRST_SESSION_KEYBOARD.name,
            unavailablePortId: REPLUGGED_KEYBOARD.id,
        });
        assert.equal(store.getState().midi.output.portId, REPLUGGED_SYNTHESIZER.id);
    });

    it("opens both ports afresh on request", () => {
        actions.reconnect();
        assert.equal(midi.reconnections, 1);
        assert.equal(input.reconnections, 1);
    });
});

describe("First visit scenario", () => {
    const preferences = createMidiPreferenceStore(createMemoryStorage().openStorage);
    const { store, midi, connection, actions } = openMidiSession(preferences);

    it("waits for the person to ask for MIDI", () => {
        actions.restore();
        assert.equal(connection.connections, 0);
    });

    it("asks for access on request", () => {
        actions.connect();
        assert.equal(connection.connections, 1);
    });

    it("selects no port until one is chosen", () => {
        actions.receivePorts("ready", { output: [THROUGH, FIRST_SESSION_SYNTHESIZER], input: [] });
        assert.deepEqual(midi.selections, [null]);
    });

    it("selects no port for a port that is gone", () => {
        actions.selectPort("output", "gone");
        assert.equal(midi.selections.at(-1), null);
        assert.equal(store.getState().midi.output.portName, null);
    });

    it("hands the choices to the MIDI output and remembers them", () => {
        actions.setChannel(2);
        actions.setBuiltInSound(false);
        actions.setOneNoteAtATime(true);
        assert.deepEqual(midi.channels, [2]);
        assert.deepEqual(midi.oneNoteModes, [true]);
        assert.deepEqual(preferences.load(), {
            outputPortName: null,
            inputPortName: null,
            channel: 2,
            builtInSound: false,
            oneNoteAtATime: true,
        });
    });
});

describe("Returning to the page without a chosen port", () => {
    it("brings back the choices and waits for the person to ask for MIDI", () => {
        const { store, midi, connection, actions } = openMidiSession(rememberChoices({ channel: 7 }));
        actions.restore();
        assert.equal(store.getState().midi.channel, 7);
        assert.equal(connection.connections, 0);
    });
});

describe("Playing the keys from a controller scenario", () => {
    const preferences = createMidiPreferenceStore(createMemoryStorage().openStorage);
    const { store, midi, input, actions } = openMidiSession(preferences);

    it("selects no input until one is chosen", () => {
        actions.receivePorts("ready", { output: [THROUGH], input: [THROUGH, FIRST_SESSION_KEYBOARD] });
        assert.deepEqual(input.selections, [null]);
    });

    it("listens to the chosen input and leaves the output alone", () => {
        actions.selectPort("input", FIRST_SESSION_KEYBOARD.id);
        assert.equal(input.selections.at(-1), FIRST_SESSION_KEYBOARD.id);
        assert.deepEqual(midi.selections, [null]);
        assert.equal(store.getState().midi.output.portId, null);
    });

    it("remembers the input by name", () => {
        assert.equal(preferences.load()?.inputPortName, FIRST_SESSION_KEYBOARD.name);
        assert.equal(preferences.load()?.outputPortName, null);
    });

    it("asks for access on the next visit to find the input again", () => {
        const returning = openMidiSession(preferences);
        returning.actions.restore();
        assert.equal(returning.connection.connections, 1);
    });
});
