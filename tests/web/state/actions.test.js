import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseConfig } from "../../../web/js/config/loader.js";
import { createActions } from "../../../web/js/state/actions.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, SMALL_FIELD_CENTER, readRawConfig } from "../fixtures.js";
import { createRecordingAudioEngine } from "./fakeAudioEngine.js";
import { createRecordingMidiOutput } from "./fakeMidiOutput.js";

/**
 * @param {import("../../../web/js/state/store.js").Store<import("../../../web/js/state/appState.js").AppState>} store
 * @returns {number}
 */
function countLit(store) {
    return store.getState().cells.reduce((total, value) => total + value, 0);
}

function openSession() {
    const config = parseConfig(readRawConfig());
    const store = createStore(createInitialState(config, SMALL_FIELD, Math.random));
    const audio = createRecordingAudioEngine();
    const actions = createActions({ store, keyField: SMALL_FIELD, config, audioEngine: audio.engine, midiOutput: createRecordingMidiOutput(false).output, randomSource: Math.random });
    return { store, audio, actions };
}

describe("Painting and playing scenario", () => {
    const { store, audio, actions } = openSession();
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
    const { store, actions } = openSession();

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
