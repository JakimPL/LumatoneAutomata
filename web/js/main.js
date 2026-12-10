// @ts-check

import { createAudioEngine } from "./audio/engine.js";
import { getInstrument } from "./audio/instruments.js";
import { loadSampleSet } from "./audio/sampler.js";
import { createSoundLibrary } from "./audio/soundLibrary.js";
import { loadConfig } from "./config/loader.js";
import { createKeyField } from "./keyfield/factory.js";
import { createMidiConnection, readBrowserMidiEnvironment } from "./midi/connection.js";
import { createEchoLog } from "./midi/echoLog.js";
import { createMidiInput } from "./midi/input.js";
import { createMidiOutput, readBrowserMidiClock } from "./midi/output.js";
import { createActions } from "./state/actions.js";
import { createInitialState } from "./state/appState.js";
import { startAutoplay } from "./state/autoplay.js";
import { createMidiActions } from "./state/midiActions.js";
import { createMidiPreferenceStore } from "./state/midiPreferences.js";
import { createSoundActions } from "./state/soundActions.js";
import { createSoundPreferenceStore } from "./state/soundPreferences.js";
import { createStore } from "./state/store.js";
import { attachCaseLayout } from "./view/caseLayout.js";
import { attachControls } from "./view/controls.js";
import { formatMessage, getMessage } from "./messages.js";
import { applyMessages, requireElement } from "./view/dom.js";
import { createKeybedRenderer } from "./view/keybedRenderer.js";
import { attachMidiPanel } from "./view/midi/midiPanel.js";
import { attachPointerPainting } from "./view/pointerPainting.js";
import { attachReadout } from "./view/readout.js";
import { attachSoundPicker } from "./view/sound/soundPicker.js";
import { attachAdvancedSettings } from "./view/settings/advanced.js";
import { createSettingsHost } from "./view/settings/host.js";
import { attachSettingsPanel } from "./view/settings/panel.js";
import { attachTempoEntry } from "./view/tempoEntry.js";
import { attachVolumeDropDown } from "./view/volume/volumeDropDown.js";
import { attachVolumeFaders } from "./view/volume/volumeFader.js";
import { createToast } from "./view/toast.js";

/** @typedef {import("./state/appState.js").AppState} AppState */
/** @typedef {import("./state/store.js").Store<AppState>} AppStore */
/** @typedef {import("./view/projection.js").Projection} Projection */

const CONFIG_URL = new URL("../config.json", import.meta.url);

/**
 * Loads the configuration, builds the instrument and connects its parts.
 * @returns {Promise<void>}
 */
async function start() {
    const config = await loadConfig(CONFIG_URL);
    const keyFieldDefinition = config.keyFields[config.activeKeyField];
    const keyField = createKeyField(keyFieldDefinition);
    const store = createStore(createInitialState(config, keyField, Math.random));
    const audioEngine = createAudioEngine();
    const connection = createMidiConnection({
        environment: readBrowserMidiEnvironment(),
        onPortsChange: (status, ports) => midiActions.receivePorts(status, ports),
    });
    const echoLog = createEchoLog();
    const midiOutput = createMidiOutput({
        connection,
        clock: readBrowserMidiClock(),
        echoLog,
        onPortFailure: (portId) => midiActions.markPortUnavailable("output", portId),
    });
    const midiInput = createMidiInput({
        connection,
        echoLog,
        onNote: (note) => actions.toggleNote(note),
        onPortFailure: (portId) => midiActions.markPortUnavailable("input", portId),
    });
    const midiActions = createMidiActions({
        store,
        connection,
        midiOutput,
        midiInput,
        preferences: createMidiPreferenceStore(() => window.localStorage),
    });
    const showToast = createToast(requireElement("toast", HTMLElement));
    const soundLibrary = createSoundLibrary({
        samplesDirectory: new URL(config.samplesDirectory, CONFIG_URL),
        loadSampleSet,
        onProgress: (id, fraction) => soundActions.receiveProgress(id, fraction),
    });
    const soundActions = createSoundActions({
        store,
        audioEngine,
        soundLibrary,
        preferences: createSoundPreferenceStore(() => window.localStorage),
        previewNote: config.centerNote,
        onLoadFailure: (id) =>
            showToast(formatMessage("toast.soundUnavailable", { name: getMessage(getInstrument(id).name) })),
    });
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

    const rig = requireElement("rig", HTMLElement);
    const settingsHost = createSettingsHost({ rig, onSheetClosed: () => updateLayout() });
    attachSettingsPanel({ store, actions, keyField });
    attachAdvancedSettings({ store, actions, midiActions });
    const midiPanel = attachMidiPanel({ store, midiActions });
    const soundPicker = attachSoundPicker({ store, soundActions });
    attachReadout(store);
    const tempoEntry = attachTempoEntry(store, actions);
    attachVolumeFaders(store, actions);
    attachVolumeDropDown();
    attachControls({
        store,
        actions,
        showToast,
        openMidi: midiPanel.open,
        openSound: soundPicker.open,
        openSettings: settingsHost.open,
        focusTempo: tempoEntry.focus,
    });
    startAutoplay(store, actions);

    window.addEventListener("pagehide", () => midiOutput.releaseAll(0));
    midiActions.restore();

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
    void soundActions.restore();
}

void start();
