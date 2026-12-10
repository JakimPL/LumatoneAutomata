// @ts-check

import { createRandomCells, stepCells } from "../automaton/grid.js";
import { parseRule } from "../automaton/rules.js";
import { arrangeChord, mergeUnisons } from "../music/chord.js";
import { computeNoteValues } from "../music/layout.js";
import { findKeysOfNote, isEveryKeyLit } from "../music/noteKeys.js";
import { isPlayableNote } from "../music/noteNames.js";
import { FULL_VOLUME } from "../audio/engine.js";
import { chordNoteVelocity } from "../audio/loudness.js";
import { createDefaultSettings } from "./appState.js";

/** @typedef {import("../audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../midi/output.js").MidiOutput} MidiOutput */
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
 * @property {() => void} toggleAutoplay Starts or stops automatic playing; notes sent to MIDI end one beat after it stops.
 * @property {() => void} stopAutoplay
 * @property {(change: number) => void} changeTempo
 * @property {(tempo: number) => void} setTempo Adopts a tempo, kept within the playable range.
 * @property {(index: number, lit: boolean) => void} paintCell Lights or darkens a key; a key that lights up sounds its note.
 * @property {(note: number) => void} toggleNote
 *   Acts on every key of the note as a click: lights them all, and sounds the note once, while any of them is dark;
 *   darkens them all when every one is lit already.
 * @property {(index: number | null) => void} hoverCell
 * @property {(volume: number) => void} setVolume Adopts a loudness for the built-in sound, kept between 0 and 1.
 * @property {(changes: Partial<Settings>) => void} updateSettings
 * @property {() => void} resetSettings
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
     * @param {AppState} state
     * @returns {boolean} Whether the page plays the notes itself, which it does whenever no MIDI port takes them.
     */
    function playsBuiltInSound(state) {
        return state.midi.builtInSound || !midiOutput.isActive();
    }

    /**
     * Stops automatic playing and lets the notes sent to MIDI ring for one more beat.
     * @returns {void}
     */
    function stopAutoplay() {
        const state = store.getState();
        if (state.autoplayActive) {
            midiOutput.releaseAll(SECONDS_PER_MINUTE / state.settings.tempo);
            store.setState({ autoplayActive: false });
        }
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
        const builtInSound = playsBuiltInSound(state);
        const audioStartsInSeconds = audioEngine.playChord(builtInSound ? strikes : [], leadSeconds);
        const velocity = chordNoteVelocity(state.midi.oneNoteAtATime ? 1 : Math.max(1, strikes.length));
        const midiStartsInSeconds = midiOutput.playChord(
            strikes,
            builtInSound ? audioStartsInSeconds : leadSeconds,
            velocity,
        );
        return {
            cells: keys.map((key) => key.cell),
            delaysSeconds: keys.map((key) => key.delaySeconds),
            startsInSeconds: builtInSound ? audioStartsInSeconds : midiStartsInSeconds,
            interrupts: true,
        };
    }

    /**
     * Sounds a note once for keys that light up, the way a click does.
     * @param {AppState} state
     * @param {number[]} keys Keys of the note that light up.
     * @param {number} note
     * @returns {PlayedChord}
     */
    function soundLitKeys(state, keys, note) {
        const startsInSeconds = playsBuiltInSound(state) ? audioEngine.playNote(note) : 0;
        midiOutput.playNote(note, startsInSeconds, chordNoteVelocity(1));
        return { cells: keys, delaysSeconds: keys.map(() => 0), startsInSeconds, interrupts: false };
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
            if (store.getState().autoplayActive) {
                stopAutoplay();
            } else {
                store.setState({ autoplayActive: true });
            }
        },
        stopAutoplay,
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
            store.setState({ cells, chord: soundLitKeys(state, [index], note) });
        },
        toggleNote(note) {
            const state = store.getState();
            const keys = findKeysOfNote(state.noteValues, note);
            if (keys.length === 0) {
                return;
            }
            const lit = !isEveryKeyLit(state.cells, keys);
            const cells = state.cells.slice();
            keys.forEach((index) => {
                cells[index] = lit ? 1 : 0;
            });
            if (!lit || !isPlayableNote(note)) {
                store.setState({ cells });
                return;
            }
            store.setState({ cells, chord: soundLitKeys(state, keys, note) });
        },
        hoverCell(index) {
            if (store.getState().hoveredCell !== index) {
                store.setState({ hoveredCell: index });
            }
        },
        setVolume(requestedVolume) {
            const volume = Math.max(0, Math.min(FULL_VOLUME, requestedVolume));
            if (volume !== store.getState().volume) {
                audioEngine.setVolume(volume);
                store.setState({ volume });
            }
        },
        updateSettings(changes) {
            applySettings({ ...store.getState().settings, ...changes });
        },
        resetSettings() {
            applySettings({ ...createDefaultSettings(config), tempo: store.getState().settings.tempo });
        },
    };
}
