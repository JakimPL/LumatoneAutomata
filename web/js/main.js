// @ts-check

import { createAudioEngine } from "./audio/engine.js";
import { createMidiOutput } from "./audio/midiOutput.js";
import { SampleLoadError, loadPianoSamples } from "./audio/sampler.js";
import { loadConfig } from "./config/loader.js";
import { createKeyField } from "./keyfield/factory.js";
import { createActions } from "./state/actions.js";
import { createInitialState } from "./state/appState.js";
import { startAutoplay } from "./state/autoplay.js";
import { loadMidiPreferences } from "./state/midiPreferences.js";
import { createStore } from "./state/store.js";
import { attachCaseLayout } from "./view/caseLayout.js";
import { attachControls } from "./view/controls.js";
import { createCopier } from "./view/copyDialog.js";
import { applyMessages, requireElement } from "./view/dom.js";
import { createKeybedRenderer } from "./view/keybedRenderer.js";
import { attachPointerPainting } from "./view/pointerPainting.js";
import { attachReadout } from "./view/readout.js";
import { createSettingsHost } from "./view/settings/host.js";
import { attachSettingsPanel } from "./view/settings/panel.js";
import { attachTempoEntry } from "./view/tempoEntry.js";
import { createToast } from "./view/toast.js";

/** @typedef {import("./audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("./state/appState.js").AppState} AppState */
/** @typedef {import("./state/store.js").Store<AppState>} AppStore */
/** @typedef {import("./view/projection.js").Projection} Projection */

const CONFIG_URL = new URL("../config.json", import.meta.url);
const SECONDS_PER_MINUTE = 60;

/**
 * Fetches the piano recordings in the background and switches the sound to
 * them once they are ready. The built-in synthesizer keeps playing when the
 * recordings are unavailable.
 * @param {URL} manifestUrl
 * @param {AudioEngine} audioEngine
 * @param {AppStore} store
 * @returns {Promise<void>}
 */
async function switchToPiano(manifestUrl, audioEngine, store) {
    let samples;
    try {
        samples = await loadPianoSamples(manifestUrl);
    } catch (error) {
        if (!(error instanceof SampleLoadError)) {
            throw error;
        }
        console.warn(error.message);
        return;
    }
    audioEngine.usePiano(samples);
    store.setState({ soundSource: "piano" });
}

/**
 * Loads the configuration, builds the instrument and connects its parts.
 * @returns {Promise<void>}
 */
async function start() {
    const config = await loadConfig(CONFIG_URL);
    const keyFieldDefinition = config.keyFields[config.activeKeyField];
    const keyField = createKeyField(keyFieldDefinition);
    const initialState = createInitialState(config, keyField, Math.random);
    const midiPreferences = loadMidiPreferences();
    const store = createStore({ ...initialState, midi: { ...initialState.midi, ...midiPreferences } });
    const audioEngine = createAudioEngine();
    const midiOutput = createMidiOutput({
        onPortsChange: (status, ports) => actions.receiveMidiPorts(status, ports),
    });
    midiOutput.setChannel(store.getState().midi.channel);
    midiOutput.setOneNoteAtATime(store.getState().midi.oneNoteAtATime);
    const actions = createActions({ store, keyField, config, audioEngine, midiOutput, randomSource: Math.random });

    applyMessages(document);
    const keybed = requireElement("keybed", HTMLElement);
    const renderer = createKeybedRenderer({
        container: keybed,
        keyField,
        pitchClassColors: config.pitchClassColors,
        standbyBrightness: config.standbyBrightness,
        noteLabels: config.noteLabels,
    });
    /** @type {Projection | null} */
    let projection = null;

    store.subscribe((state, previousState) => {
        renderer.show(state.cells, state.noteValues, state.hoveredCell);
        if (state.chord !== null && state.chord !== previousState.chord) {
            renderer.flashKeys(state.chord);
        }
    });

    attachPointerPainting({
        surface: keybed,
        getProjection: () => projection,
        isLit: (index) => store.getState().cells[index] === 1,
        onPaint: actions.paintCell,
        onHover: actions.hoverCell,
    });

    const showToast = createToast(requireElement("toast", HTMLElement));
    const rig = requireElement("rig", HTMLElement);
    const settingsHost = createSettingsHost({ rig, onSheetClosed: () => updateLayout() });
    attachSettingsPanel({ store, actions, keyField });
    attachReadout(store);
    const tempoEntry = attachTempoEntry(store, actions);
    attachControls({
        store,
        actions,
        keyField,
        keyFieldDefinition,
        copy: createCopier(showToast),
        showToast,
        openSettings: settingsHost.open,
        focusTempo: tempoEntry.focus,
    });
    startAutoplay(store, actions);

    store.subscribe((state, previousState) => {
        if (previousState.autoplayActive && !state.autoplayActive) {
            midiOutput.releaseAll(SECONDS_PER_MINUTE / state.settings.tempo);
        }
    });
    window.addEventListener("pagehide", () => midiOutput.releaseAll(0));
    if (midiPreferences !== null && midiPreferences.portName !== null) {
        actions.connectMidi();
    }

    window.addEventListener("pointerdown", audioEngine.unlock, { capture: true });
    window.addEventListener("keydown", audioEngine.unlock, { capture: true });

    const updateLayout = attachCaseLayout({
        stage: requireElement("stage", HTMLElement),
        rig,
        caseElement: requireElement("case", HTMLElement),
        keybed,
        keyField,
        settingsHost,
        onProjection(nextProjection) {
            projection = nextProjection;
            renderer.setProjection(nextProjection);
        },
    });
    const state = store.getState();
    renderer.show(state.cells, state.noteValues, state.hoveredCell);
    document.body.dataset.ready = "true";
    updateLayout();
    void document.fonts.ready.then(updateLayout);
    void switchToPiano(new URL(config.pianoManifest, CONFIG_URL), audioEngine, store);
}

void start();
