// @ts-check

import { getInstrument } from "../audio/instruments.js";
import { SampleLoadError } from "../audio/sampler.js";
import { isMidiAlone } from "./appState.js";

/** @typedef {import("../audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../audio/instruments.js").InstrumentId} InstrumentId */
/** @typedef {import("../audio/soundLibrary.js").SoundLibrary} SoundLibrary */
/** @typedef {import("./appState.js").AppState} AppState */
/** @typedef {import("./soundPreferences.js").SoundPreferenceStore} SoundPreferenceStore */
/** @typedef {import("./store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} SoundActions
 * @property {(id: InstrumentId) => Promise<void>} chooseInstrument
 *   Switches the built-in sound to the instrument once its recordings arrive, remembers it for later visits and
 *   plays one note of it. Picking the instrument that plays already plays the note again.
 * @property {() => Promise<void>} restore
 *   Switches to the instrument of the earlier visit, or to the configured one on a first visit, without a note.
 * @property {(id: InstrumentId, fraction: number) => void} receiveProgress
 *   Takes the share of an instrument's recordings decoded so far.
 */

/**
 * Creates the operations that choose the instrument of the built-in sound.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {AudioEngine} dependencies.audioEngine
 * @param {SoundLibrary} dependencies.soundLibrary
 * @param {SoundPreferenceStore} dependencies.preferences
 * @param {number} dependencies.previewNote MIDI note played after a switch.
 * @param {(id: InstrumentId) => void} dependencies.onLoadFailure Receives an instrument whose recordings failed to load.
 * @returns {SoundActions}
 */
export function createSoundActions({ store, audioEngine, soundLibrary, preferences, previewNote, onLoadFailure }) {
    /**
     * @returns {void}
     */
    function playPreview() {
        if (!isMidiAlone(store.getState().midi)) {
            audioEngine.playNote(previewNote);
        }
    }

    /**
     * @param {InstrumentId} id
     * @returns {void}
     */
    function settleFailure(id) {
        const sound = store.getState().sound;
        if (sound.chosen !== id) {
            return;
        }
        store.setState({ sound: { ...sound, chosen: sound.heard ?? id, loading: null, progress: 0 } });
        onLoadFailure(id);
    }

    /**
     * @param {InstrumentId} id
     * @param {boolean} preview Whether to play a note of the instrument once it plays.
     * @returns {Promise<void>}
     */
    async function switchTo(id, preview) {
        const sound = store.getState().sound;
        if (sound.chosen === id && (sound.heard === id || sound.loading === id)) {
            if (preview && sound.heard === id) {
                playPreview();
            }
            return;
        }
        store.setState({ sound: { ...sound, chosen: id, loading: id, progress: 0 } });
        let loaded;
        try {
            loaded = await soundLibrary.load(getInstrument(id));
        } catch (error) {
            if (!(error instanceof SampleLoadError)) {
                throw error;
            }
            console.warn(error.message);
            settleFailure(id);
            return;
        }
        const current = store.getState().sound;
        if (current.chosen !== id) {
            return;
        }
        audioEngine.useSound(loaded);
        store.setState({ sound: { ...current, heard: id, loading: null, progress: 0 } });
        preferences.save(id);
        if (preview) {
            playPreview();
        }
    }

    return {
        chooseInstrument(id) {
            return switchTo(id, true);
        },
        restore() {
            const { sound } = store.getState();
            return switchTo(preferences.load() ?? sound.chosen, false);
        },
        receiveProgress(id, fraction) {
            const { sound } = store.getState();
            if (sound.loading === id && sound.progress !== fraction) {
                store.setState({ sound: { ...sound, progress: fraction } });
            }
        },
    };
}
