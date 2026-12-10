import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { SampleLoadError } from "../../../web/js/audio/sampler.js";
import { parseConfig } from "../../../web/js/config/loader.js";
import { createInitialState } from "../../../web/js/state/appState.js";
import { createSoundActions } from "../../../web/js/state/soundActions.js";
import { createSoundPreferenceStore } from "../../../web/js/state/soundPreferences.js";
import { createStore } from "../../../web/js/state/store.js";
import { SMALL_FIELD, readRawConfig } from "../fixtures.js";
import { createRecordingAudioEngine } from "./fakeAudioEngine.js";
import { createManualSoundLibrary, createTaggedSound } from "./fakeSoundLibrary.js";
import { createMemoryStorage } from "./fakeStorage.js";

/** @typedef {import("../../../web/js/audio/instruments.js").InstrumentId} InstrumentId */

const PREVIEW_NOTE = 67;

/**
 * A visit to the page with a recording audio engine, a hand-driven sound
 * library and remembered choices kept in the given storage.
 * @param {ReturnType<typeof createMemoryStorage>} memory
 */
function openSoundSession(memory) {
    const config = parseConfig(readRawConfig());
    const store = createStore(createInitialState(config, SMALL_FIELD, Math.random));
    const audio = createRecordingAudioEngine();
    const loads = createManualSoundLibrary();
    /** @type {InstrumentId[]} */
    const failures = [];
    const actions = createSoundActions({
        store,
        audioEngine: audio.engine,
        soundLibrary: loads.library,
        preferences: createSoundPreferenceStore(memory.openStorage),
        previewNote: PREVIEW_NOTE,
        onLoadFailure: (id) => failures.push(id),
    });
    return { store, audio, loads, actions, failures };
}

before(() => {
    mock.method(console, "warn", () => {});
});

describe("Choosing instruments scenario", () => {
    const memory = createMemoryStorage();
    const { store, audio, loads, actions, failures } = openSoundSession(memory);
    const readSound = () => store.getState().sound;

    it("starts a first visit with the configured instrument, silently", async () => {
        const restoring = actions.restore();
        assert.deepEqual(readSound(), { chosen: "piano", heard: null, loading: "piano", progress: 0 });
        await loads.finish("piano");
        await restoring;
        assert.deepEqual(readSound(), { chosen: "piano", heard: "piano", loading: null, progress: 0 });
        assert.deepEqual(audio.sounds, [createTaggedSound("piano")]);
        assert.deepEqual(audio.notes, []);
    });

    it("keeps the piano playing while the harp loads, and follows the progress", () => {
        void actions.chooseInstrument("harp");
        actions.receiveProgress("harp", 0.5);
        assert.deepEqual(readSound(), { chosen: "harp", heard: "piano", loading: "harp", progress: 0.5 });
        assert.equal(audio.sounds.length, 1);
    });

    it("switches to the harp once it arrives and plays one note of it", async () => {
        await loads.finish("harp");
        assert.deepEqual(readSound(), { chosen: "harp", heard: "harp", loading: null, progress: 0 });
        assert.deepEqual(audio.sounds.at(-1), createTaggedSound("harp"));
        assert.deepEqual(audio.notes, [PREVIEW_NOTE]);
    });

    it("plays the note again when the harp is picked again", async () => {
        await actions.chooseInstrument("harp");
        assert.deepEqual(audio.notes, [PREVIEW_NOTE, PREVIEW_NOTE]);
        assert.deepEqual(loads.requested, ["piano", "harp"]);
    });

    it("drops an instrument that arrives after the person picked another", async () => {
        void actions.chooseInstrument("music-box");
        void actions.chooseInstrument("vibraphone");
        await loads.finish("music-box");
        assert.deepEqual(readSound(), { chosen: "vibraphone", heard: "harp", loading: "vibraphone", progress: 0 });
        await loads.finish("vibraphone");
        assert.equal(readSound().heard, "vibraphone");
        assert.deepEqual(audio.sounds.at(-1), createTaggedSound("vibraphone"));
    });

    it("ignores progress of an instrument that is no longer loading", () => {
        actions.receiveProgress("music-box", 0.75);
        assert.equal(readSound().progress, 0);
    });

    it("returns to the instrument that plays when a download fails, and reports it", async () => {
        void actions.chooseInstrument("pizzicato");
        await loads.fail("pizzicato", new SampleLoadError("Could not reach vibraphone."));
        assert.deepEqual(readSound(), { chosen: "vibraphone", heard: "vibraphone", loading: null, progress: 0 });
        assert.deepEqual(failures, ["pizzicato"]);
    });

    it("starts the next visit with the last instrument that played", async () => {
        const nextVisit = openSoundSession(memory);
        void nextVisit.actions.restore();
        await nextVisit.loads.finish("vibraphone");
        assert.equal(nextVisit.store.getState().sound.heard, "vibraphone");
    });
});

describe("chooseInstrument", () => {
    it("plays no note while MIDI alone takes the notes", async () => {
        const { store, audio, loads, actions } = openSoundSession(createMemoryStorage());
        const { midi } = store.getState();
        store.setState({
            midi: { ...midi, builtInSound: false, output: { portId: "synth", portName: "Synth", unavailablePortId: null } },
        });
        const choosing = actions.chooseInstrument("pluck");
        await loads.finish("pluck");
        await choosing;
        assert.equal(store.getState().sound.heard, "pluck");
        assert.deepEqual(audio.notes, []);
    });
});
