import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createMidiPreferenceStore } from "../../../web/js/state/midiPreferences.js";
import { createMemoryStorage } from "./fakeStorage.js";

/** @typedef {import("../../../web/js/state/appState.js").MidiState} MidiState */

/** @type {MidiState} */
const CHOSEN = {
    status: "ready",
    ports: { output: [{ id: "synthesizer", name: "Synthesizer" }], input: [{ id: "keyboard", name: "Keyboard" }] },
    output: { portId: "synthesizer", portName: "Synthesizer", unavailablePortId: null },
    input: { portId: "keyboard", portName: "Keyboard", unavailablePortId: null },
    channel: 3,
    builtInSound: false,
    oneNoteAtATime: true,
};

function openPreferences() {
    const memory = createMemoryStorage();
    return { memory, preferences: createMidiPreferenceStore(memory.openStorage) };
}

/**
 * @param {string} text
 * @returns {import("../../../web/js/state/midiPreferences.js").MidiPreferences | null}
 *   The choices read back after the stored text was replaced with the given one.
 */
function loadStoredText(text) {
    const { memory, preferences } = openPreferences();
    preferences.save(CHOSEN);
    const [key] = memory.items.keys();
    memory.items.set(key, text);
    return preferences.load();
}

before(() => {
    mock.method(console, "warn", () => {});
});

describe("Remembering MIDI choices scenario", () => {
    const { preferences } = openPreferences();

    it("has nothing to offer on a first visit", () => {
        assert.equal(preferences.load(), null);
    });

    it("brings back the port names and the choices", () => {
        preferences.save(CHOSEN);
        assert.deepEqual(preferences.load(), {
            outputPortName: "Synthesizer",
            inputPortName: "Keyboard",
            channel: 3,
            builtInSound: false,
            oneNoteAtATime: true,
        });
    });
});

describe("Reading damaged MIDI choices", () => {
    it("treats unreadable text like an empty record", () => {
        assert.deepEqual(loadStoredText("{not json"), loadStoredText("{}"));
    });

    it("keeps the valid choices and sets aside the rest", () => {
        const damaged = JSON.stringify({
            portName: 5,
            inputPortName: [],
            channel: 16,
            builtInSound: "yes",
            oneNoteAtATime: true,
        });
        assert.deepEqual(loadStoredText(damaged), { ...loadStoredText("{}"), oneNoteAtATime: true });
    });

    it("reads the output port of choices saved before the input existed", () => {
        const saved = JSON.stringify({ portName: "Synthesizer", channel: 3, builtInSound: true, oneNoteAtATime: false });
        assert.deepEqual(loadStoredText(saved), {
            outputPortName: "Synthesizer",
            inputPortName: null,
            channel: 3,
            builtInSound: true,
            oneNoteAtATime: false,
        });
    });

    it("sets aside a channel between whole numbers", () => {
        assert.equal(loadStoredText(JSON.stringify({ channel: 2.5 }))?.channel, loadStoredText("{}")?.channel);
    });
});

describe("MIDI choices in a browser that blocks storage", () => {
    it("has nothing to offer", () => {
        const { memory, preferences } = openPreferences();
        memory.openFailure = new DOMException("Blocked", "SecurityError");
        assert.equal(preferences.load(), null);
    });

    it("keeps going when the choices cannot be saved", () => {
        const { memory, preferences } = openPreferences();
        memory.openFailure = new DOMException("Blocked", "SecurityError");
        assert.doesNotThrow(() => preferences.save(CHOSEN));
    });

    it("keeps the earlier choices when the storage is full", () => {
        const { memory, preferences } = openPreferences();
        preferences.save(CHOSEN);
        memory.writeFailure = new DOMException("Full", "QuotaExceededError");
        preferences.save({ ...CHOSEN, channel: 9 });
        assert.equal(preferences.load()?.channel, 3);
    });

    it("lets unexpected failures through", () => {
        const { memory, preferences } = openPreferences();
        memory.openFailure = new TypeError("Broken");
        assert.throws(() => preferences.load(), TypeError);
        assert.throws(() => preferences.save(CHOSEN), TypeError);
    });
});
