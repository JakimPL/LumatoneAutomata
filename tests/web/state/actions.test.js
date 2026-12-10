import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseConfig } from "../../../web/js/config/loader.js";
import { createActions } from "../../../web/js/state/actions.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, SMALL_FIELD_CENTER, readRawConfig } from "../fixtures.js";
import { FAKE_OUTPUT_LATENCY_SECONDS, createRecordingAudioEngine } from "./fakeAudioEngine.js";
import { createRecordingMidiOutput } from "./fakeMidiOutput.js";

/**
 * @param {import("../../../web/js/state/store.js").Store<import("../../../web/js/state/appState.js").AppState>} store
 * @returns {number}
 */
function countLit(store) {
    return store.getState().cells.reduce((total, value) => total + value, 0);
}

/**
 * @param {Object} midiChoice
 * @param {boolean} midiChoice.portActive Whether a MIDI port is selected and connected.
 * @param {boolean} midiChoice.builtInSound Whether the page plays the notes itself as well.
 */
function openSession({ portActive, builtInSound }) {
    const config = parseConfig(readRawConfig());
    const store = createStore(createInitialState(config, SMALL_FIELD, Math.random));
    store.setState({ midi: { ...store.getState().midi, builtInSound } });
    const audio = createRecordingAudioEngine();
    const midi = createRecordingMidiOutput(portActive);
    const actions = createActions({ store, keyField: SMALL_FIELD, config, audioEngine: audio.engine, midiOutput: midi.output, randomSource: Math.random });
    return { store, audio, midi, actions };
}

/**
 * @param {ReturnType<typeof openSession>["actions"]} actions
 * @returns {void}
 */
function paintThreeKeys(actions) {
    const [firstNeighbor, secondNeighbor] = SMALL_FIELD.neighbors[SMALL_FIELD_CENTER];
    [SMALL_FIELD_CENTER, firstNeighbor, secondNeighbor].forEach((index) => actions.paintCell(index, true));
}

const LEAD_SECONDS = 0.125;
const WITHOUT_MIDI = { portActive: false, builtInSound: true };

describe("Painting and playing scenario", () => {
    const { store, audio, actions } = openSession(WITHOUT_MIDI);
    const [firstNeighbor, secondNeighbor] = SMALL_FIELD.neighbors[SMALL_FIELD_CENTER];

    it("sounds the note of every key that lights up", () => {
        actions.paintCell(SMALL_FIELD_CENTER, true);
        actions.paintCell(firstNeighbor, true);
        actions.paintCell(secondNeighbor, true);
        assert.equal(audio.notes.length, 3);
        assert.equal(store.getState().chord?.cells.length, 1);
    });

    it("stays silent for a key that is lit already", () => {
        actions.paintCell(SMALL_FIELD_CENTER, true);
        assert.equal(audio.notes.length, 3);
    });

    it("plays the keys on screen first", () => {
        actions.play(0);
        assert.equal(store.getState().generation, 0);
        assert.equal(audio.chords.at(-1)?.length, 3);
    });

    it("steps one generation with the next press", () => {
        actions.play(0);
        assert.equal(store.getState().generation, 1);
        assert.equal(audio.chords.at(-1)?.length, countLit(store));
    });

    it("plays the restored keys after going back", () => {
        actions.stepBack();
        actions.play(0);
        assert.equal(store.getState().generation, 0);
        assert.equal(audio.chords.at(-1)?.length, 3);
    });

    it("plays the keys on screen again after a silent step", () => {
        actions.stepSilently();
        actions.play(0);
        assert.equal(store.getState().generation, 1);
        assert.equal(audio.chords.at(-1)?.length, countLit(store));
    });

    it("stays silent while turning keys off", () => {
        const notesBefore = audio.notes.length;
        store.getState().cells.forEach((value, index) => actions.paintCell(index, false));
        assert.equal(audio.notes.length, notesBefore);
        assert.equal(countLit(store), 0);
    });

    it("steps right away on a dark board", () => {
        const generation = store.getState().generation;
        actions.play(0);
        assert.equal(store.getState().generation, generation + 1);
    });
});

describe("Tempo scenario", () => {
    const { store, actions } = openSession(WITHOUT_MIDI);

    it("adopts a typed tempo", () => {
        actions.setTempo(120);
        assert.equal(store.getState().settings.tempo, 120);
    });

    it("rounds to whole beats per minute", () => {
        actions.setTempo(99.6);
        assert.equal(store.getState().settings.tempo, 100);
    });

    it("keeps tempos within a range", () => {
        actions.setTempo(1e9);
        const fastest = store.getState().settings.tempo;
        actions.setTempo(1e9 + 1);
        assert.ok(fastest < 1e9);
        assert.equal(store.getState().settings.tempo, fastest);
        actions.setTempo(-1e9);
        assert.ok(store.getState().settings.tempo > 0);
    });

    it("moves by steps from the current tempo", () => {
        actions.setTempo(100);
        actions.changeTempo(5);
        assert.equal(store.getState().settings.tempo, 105);
    });
});

describe("Playing to a MIDI port alone scenario", () => {
    const { store, audio, midi, actions } = openSession({ portActive: true, builtInSound: false });

    it("sends the note of a painted key to the port alone", () => {
        actions.paintCell(SMALL_FIELD_CENTER, true);
        assert.deepEqual(
            midi.notes.map(({ note }) => note),
            [store.getState().noteValues[SMALL_FIELD_CENTER]],
        );
        assert.deepEqual(audio.notes, []);
    });

    it("sends a chord to the port alone, at the requested time", () => {
        paintThreeKeys(actions);
        actions.play(LEAD_SECONDS);
        assert.equal(midi.chords.at(-1)?.strikes.length, 3);
        assert.equal(midi.chords.at(-1)?.startsInSeconds, LEAD_SECONDS);
        assert.ok(audio.chords.every((strikes) => strikes.length === 0));
    });

    it("plays each note of a chord softer than a painted key", () => {
        assert.ok((midi.chords.at(-1)?.velocity ?? Infinity) < midi.notes[0].velocity);
    });

    it("plays every note as loud as a painted key one note at a time", () => {
        store.setState({ midi: { ...store.getState().midi, oneNoteAtATime: true } });
        actions.play(LEAD_SECONDS);
        assert.equal(midi.chords.at(-1)?.velocity, midi.notes[0].velocity);
    });
});

describe("Playing to a MIDI port with the built-in sound scenario", () => {
    const { audio, midi, actions } = openSession({ portActive: true, builtInSound: true });

    it("starts a painted key's MIDI note when its built-in sound is heard", () => {
        actions.paintCell(SMALL_FIELD_CENTER, true);
        assert.equal(audio.notes.length, 1);
        assert.equal(midi.notes[0].startsInSeconds, FAKE_OUTPUT_LATENCY_SECONDS);
    });

    it("starts a chord's MIDI notes when its built-in sound is heard", () => {
        paintThreeKeys(actions);
        actions.play(LEAD_SECONDS);
        assert.equal(audio.chords.at(-1)?.length, 3);
        assert.equal(midi.chords.at(-1)?.strikes.length, 3);
        assert.equal(midi.chords.at(-1)?.startsInSeconds, LEAD_SECONDS + FAKE_OUTPUT_LATENCY_SECONDS);
    });
});

describe("Choosing MIDI alone without a working port", () => {
    it("plays the built-in sound", () => {
        const { audio, actions } = openSession({ portActive: false, builtInSound: false });
        paintThreeKeys(actions);
        actions.play(LEAD_SECONDS);
        assert.equal(audio.notes.length, 3);
        assert.equal(audio.chords.at(-1)?.length, 3);
    });
});

describe("Stopping MIDI notes scenario", () => {
    const { midi, actions } = openSession({ portActive: true, builtInSound: false });

    it("lets the notes ring for one more beat after automatic playing stops", () => {
        actions.setTempo(120);
        actions.toggleAutoplay();
        assert.deepEqual(midi.releaseDelays, []);
        actions.toggleAutoplay();
        assert.deepEqual(midi.releaseDelays, [0.5]);
    });

    it("releases nothing when automatic playing is off already", () => {
        actions.stopAutoplay();
        assert.deepEqual(midi.releaseDelays, [0.5]);
    });

    it("ends the notes at once when the board is cleared", () => {
        actions.clear();
        assert.deepEqual(midi.releaseDelays, [0.5, 0]);
    });
});
