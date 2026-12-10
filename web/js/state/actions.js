// @ts-check

import { createRandomCells, stepCells } from "../automaton/grid.js";
import { parseRule } from "../automaton/rules.js";
import { arrangeChord, mergeUnisons } from "../music/chord.js";
import { computeNoteValues } from "../music/layout.js";
import { isPlayableNote } from "../music/noteNames.js";
import { chordVelocity } from "../audio/loudness.js";
import { createDefaultSettings } from "./appState.js";
import { saveMidiPreferences } from "./midiPreferences.js";

/** @typedef {import("../audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../audio/midiOutput.js").MidiOutput} MidiOutput */
/** @typedef {import("../audio/midiOutput.js").MidiPort} MidiPort */
/** @typedef {import("../audio/midiOutput.js").MidiStatus} MidiStatus */
/** @typedef {import("./appState.js").MidiState} MidiState */
/** @typedef {import("../config/loader.js").AppConfig} AppConfig */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("./appState.js").AppState} AppState */
/** @typedef {import("./appState.js").PlayedChord} PlayedChord */
/** @typedef {import("./appState.js").Settings} Settings */
/** @typedef {import("./store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} Actions
 * @property {(leadSeconds: number) => void} play
 *   Plays the lit keys the given time from now when they have not sounded yet; otherwise advances one generation
 *   first and plays that one.
 * @property {() => void} stepSilently
 * @property {() => void} stepBack
 * @property {() => void} randomize
 * @property {() => void} clear
 * @property {() => void} toggleAutoplay
 * @property {() => void} stopAutoplay
 * @property {(change: number) => void} changeTempo
 * @property {(tempo: number) => void} setTempo Adopts a tempo, kept within the playable range.
 * @property {(index: number, lit: boolean) => void} paintCell Lights or darkens a key; a key that lights up sounds its note.
 * @property {(index: number | null) => void} hoverCell
 * @property {(changes: Partial<Settings>) => void} updateSettings
 * @property {() => void} resetSettings
 * @property {() => void} connectMidi Asks the browser for access to MIDI devices.
 * @property {(status: MidiStatus, ports: MidiPort[]) => void} receiveMidiPorts
 *   Takes in a change of MIDI access or of the connected ports.
 * @property {(portId: string | null) => void} selectMidiPort
 * @property {(channel: number) => void} setMidiChannel
 * @property {(enabled: boolean) => void} setBuiltInSound
 * @property {(enabled: boolean) => void} setOneNoteAtATime
 */

const MINIMUM_TEMPO = 30;
const MAXIMUM_TEMPO = 300;
const SECONDS_PER_MINUTE = 60;

/**
 * Creates the operations a person can perform on the automaton.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {KeyField} dependencies.keyField
 * @param {AppConfig} dependencies.config
 * @param {AudioEngine} dependencies.audioEngine
 * @param {MidiOutput} dependencies.midiOutput
 * @param {() => number} dependencies.randomSource
 * @returns {Actions}
 */
export function createActions({ store, keyField, config, audioEngine, midiOutput, randomSource }) {
    /**
     * @param {AppState} state
     * @returns {Pick<AppState, "cells" | "history" | "generation">} The state one generation later.
     */
    function computeNextGeneration(state) {
        return {
            cells: stepCells(state.cells, keyField.neighbors, parseRule(state.settings.rule)),
            history: [...state.history, state.cells].slice(-config.historyLimit),
            generation: state.generation + 1,
        };
    }

    /**
     * @param {Settings} settings
     */
    function applySettings(settings) {
        store.setState({
            settings,
            noteValues: computeNoteValues(
                keyField.cells,
                settings.intervals,
                settings.coefficients,
                config.centerNote,
            ),
        });
    }

    /**
     * @param {number} requestedTempo
     * @returns {void}
     */
    function setTempo(requestedTempo) {
        const { settings } = store.getState();
        const tempo = Math.max(MINIMUM_TEMPO, Math.min(MAXIMUM_TEMPO, Math.round(requestedTempo)));
        if (tempo !== settings.tempo) {
            store.setState({ settings: { ...settings, tempo } });
        }
    }

    /**
     * @param {Partial<MidiState>} changes
     * @returns {void}
     */
    function updateMidi(changes) {
        const midi = { ...store.getState().midi, ...changes };
        store.setState({ midi });
        saveMidiPreferences(midi);
    }

    /**
     * @param {AppState} state
     * @param {Uint8Array} cells
     * @param {number} leadSeconds
     * @returns {PlayedChord}
     */
    function playCells(state, cells, leadSeconds) {
        const beatSeconds = SECONDS_PER_MINUTE / state.settings.tempo;
        const keys = arrangeChord(
            cells,
            state.noteValues,
            keyField.positionsX,
            keyField.positionsY,
            state.settings.arpeggio * beatSeconds,
        );
        const strikes = mergeUnisons(keys);
        const midiStartsInSeconds = midiOutput.playChord(
            strikes,
            leadSeconds,
            chordVelocity(state.midi.oneNoteAtATime ? Math.min(1, strikes.length) : strikes.length),
        );
        const builtInSound = state.midi.builtInSound || !midiOutput.isActive();
        const audioStartsInSeconds = audioEngine.playChord(builtInSound ? strikes : [], leadSeconds);
        return {
            cells: keys.map((key) => key.cell),
            delaysSeconds: keys.map((key) => key.delaySeconds),
            startsInSeconds: builtInSound ? audioStartsInSeconds : midiStartsInSeconds,
            interrupts: true,
        };
    }

    return {
        play(leadSeconds) {
            const state = store.getState();
            if (state.cells !== state.heardCells && state.cells.includes(1)) {
                store.setState({ heardCells: state.cells, chord: playCells(state, state.cells, leadSeconds) });
                return;
            }
            const nextGeneration = computeNextGeneration(state);
            store.setState({
                ...nextGeneration,
                heardCells: nextGeneration.cells,
                chord: playCells(state, nextGeneration.cells, leadSeconds),
            });
        },
        stepSilently() {
            store.setState(computeNextGeneration(store.getState()));
        },
        stepBack() {
            const state = store.getState();
            const previousCells = state.history.at(-1);
            if (previousCells === undefined) {
                return;
            }
            store.setState({
                cells: previousCells,
                heardCells: null,
                history: state.history.slice(0, -1),
                generation: state.generation - 1,
            });
        },
        randomize() {
            const state = store.getState();
            store.setState({
                cells: createRandomCells(keyField.cells.length, state.settings.randomDensity, randomSource),
            });
        },
        clear() {
            midiOutput.releaseAll(0);
            store.setState({
                cells: new Uint8Array(keyField.cells.length),
                history: [],
                generation: 0,
                autoplayActive: false,
            });
        },
        toggleAutoplay() {
            store.setState({ autoplayActive: !store.getState().autoplayActive });
        },
        stopAutoplay() {
            store.setState({ autoplayActive: false });
        },
        changeTempo(change) {
            setTempo(store.getState().settings.tempo + change);
        },
        setTempo,
        paintCell(index, lit) {
            const state = store.getState();
            const value = lit ? 1 : 0;
            if (state.cells[index] === value) {
                return;
            }
            const cells = state.cells.slice();
            cells[index] = value;
            const note = state.noteValues[index];
            if (!lit || !isPlayableNote(note)) {
                store.setState({ cells });
                return;
            }
            const startsInSeconds = audioEngine.playNote(note);
            store.setState({
                cells,
                chord: { cells: [index], delaysSeconds: [0], startsInSeconds, interrupts: false },
            });
        },
        hoverCell(index) {
            if (store.getState().hoveredCell !== index) {
                store.setState({ hoveredCell: index });
            }
        },
        updateSettings(changes) {
            applySettings({ ...store.getState().settings, ...changes });
        },
        resetSettings() {
            applySettings({ ...createDefaultSettings(config), tempo: store.getState().settings.tempo });
        },
        connectMidi() {
            void midiOutput.connect();
        },
        receiveMidiPorts(status, ports) {
            const { midi } = store.getState();
            const match =
                ports.find((port) => port.id === midi.portId) ?? ports.find((port) => port.name === midi.portName);
            const portId = match === undefined ? null : match.id;
            midiOutput.select(portId);
            store.setState({ midi: { ...midi, status, ports, portId } });
        },
        selectMidiPort(portId) {
            const port = store.getState().midi.ports.find((candidate) => candidate.id === portId);
            const selectedId = port === undefined ? null : port.id;
            midiOutput.select(selectedId);
            updateMidi({ portId: selectedId, portName: port === undefined ? null : port.name });
        },
        setMidiChannel(channel) {
            midiOutput.setChannel(channel);
            updateMidi({ channel });
        },
        setBuiltInSound(enabled) {
            updateMidi({ builtInSound: enabled });
        },
        setOneNoteAtATime(enabled) {
            midiOutput.setOneNoteAtATime(enabled);
            updateMidi({ oneNoteAtATime: enabled });
        },
    };
}
