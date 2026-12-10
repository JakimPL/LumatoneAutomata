import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { parseConfig } from "../../../web/js/config/loader.js";
import { createActions } from "../../../web/js/state/actions.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { startAutoplay } from "../../../web/js/state/autoplay.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, SMALL_FIELD_CENTER, readRawConfig } from "../fixtures.js";
import { createRecordingAudioEngine } from "./fakeAudioEngine.js";
import { createRecordingMidiOutput } from "./fakeMidiOutput.js";

const BEAT_MILLISECONDS = 1000;

/**
 * @param {string} rule
 */
function openSession(rule) {
    const config = parseConfig({ ...readRawConfig(), rule, tempo: 60 });
    const store = createStore(createInitialState(config, SMALL_FIELD, Math.random));
    const audio = createRecordingAudioEngine();
    const actions = createActions({ store, keyField: SMALL_FIELD, config, audioEngine: audio.engine, midiOutput: createRecordingMidiOutput(false).output, randomSource: Math.random });
    startAutoplay(store, actions);
    return { store, audio, actions };
}

before(() => {
    Object.assign(globalThis, { window: globalThis });
    mock.timers.enable({ apis: ["setTimeout", "Date"] });
    mock.method(performance, "now", () => Date.now());
});

describe("Automatic playing on a dying pattern", () => {
    const { store, audio, actions } = openSession("3,4;2");

    it("plays the keys on screen on the first beat", () => {
        actions.paintCell(SMALL_FIELD_CENTER, true);
        actions.toggleAutoplay();
        assert.equal(audio.chords.length, 1);
        assert.equal(store.getState().generation, 0);
    });

    it("switches off once the keys stay dark", () => {
        mock.timers.tick(BEAT_MILLISECONDS);
        assert.equal(store.getState().generation, 1);
        assert.equal(store.getState().autoplayActive, false);
    });
});

describe("Automatic playing under a rule that lights a dark board", () => {
    const { store, actions } = openSession(";0");

    it("starts on a dark board", () => {
        actions.toggleAutoplay();
        assert.equal(store.getState().cells.every((value) => value === 1), true);
    });

    it("keeps playing through dark generations", () => {
        mock.timers.tick(BEAT_MILLISECONDS);
        assert.equal(store.getState().cells.every((value) => value === 0), true);
        mock.timers.tick(BEAT_MILLISECONDS);
        assert.equal(store.getState().autoplayActive, true);
        assert.equal(store.getState().generation, 3);
        actions.stopAutoplay();
    });
});
