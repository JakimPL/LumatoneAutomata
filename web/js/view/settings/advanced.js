// @ts-check

import { getMessage } from "../../messages.js";
import { requireElement } from "../dom.js";
import { showFieldError, showFieldNote } from "./fieldNote.js";
import { createRuleCodeField } from "./ruleCodeField.js";

/** @typedef {import("../../state/actions.js").Actions} Actions */
/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */
/** @typedef {import("../../state/midiActions.js").MidiActions} MidiActions */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */

/**
 * Connects the advanced settings to the state: the rule as text and the MIDI
 * choices that apply once a port is chosen. Those choices stay in view at all
 * times; the output switches take entries while an output port is in use, and
 * Reconnect while a port of either direction is chosen.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {Actions} dependencies.actions
 * @param {MidiActions} dependencies.midiActions
 * @returns {void}
 */
export function attachAdvancedSettings({ store, actions, midiActions }) {
    const builtInInput = requireElement("setting-midi-built-in", HTMLInputElement);
    const oneNoteInput = requireElement("setting-midi-one-note", HTMLInputElement);
    const reconnectButton = requireElement("setting-midi-reconnect", HTMLButtonElement);
    const optionsNote = requireElement("setting-midi-options-note", HTMLElement);
    /** @type {MidiState | null} */
    let shownMidi = null;
    /** @type {number | null} */
    let shownArpeggio = null;

    const ruleCodeField = createRuleCodeField({ onRule: (rule) => actions.updateSettings({ rule }) });

    builtInInput.addEventListener("change", () => midiActions.setBuiltInSound(builtInInput.checked));
    oneNoteInput.addEventListener("change", () => midiActions.setOneNoteAtATime(oneNoteInput.checked));
    reconnectButton.addEventListener("click", midiActions.reconnect);

    /**
     * @param {MidiState} midi
     * @param {number} arpeggio
     * @returns {void}
     */
    function showMidiOptions(midi, arpeggio) {
        const portChosen = midi.output.portId !== null;
        builtInInput.disabled = !portChosen;
        oneNoteInput.disabled = !portChosen;
        reconnectButton.disabled = midi.output.portName === null && midi.input.portName === null;
        builtInInput.checked = midi.builtInSound;
        oneNoteInput.checked = midi.oneNoteAtATime;
        if (portChosen && midi.oneNoteAtATime && arpeggio === 0) {
            showFieldError(optionsNote, getMessage("settings.midi.oneNoteNeedsArpeggio"));
        } else {
            showFieldNote(optionsNote, "");
        }
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        ruleCodeField.show(state.settings.rule);
        if (state.midi !== shownMidi || state.settings.arpeggio !== shownArpeggio) {
            shownMidi = state.midi;
            shownArpeggio = state.settings.arpeggio;
            showMidiOptions(state.midi, state.settings.arpeggio);
        }
    }

    store.subscribe(show);
    show(store.getState());
}
