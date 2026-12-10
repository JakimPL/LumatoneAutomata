// @ts-check

import { countLitNeighbors } from "../../automaton/grid.js";
import { formatMessage, getMessage } from "../../messages.js";
import { getNoteName, isPlayableNote } from "../../music/noteNames.js";
import { requireElement, showText } from "../dom.js";
import { reportsError, showFieldError, showFieldNote, withdrawFieldError } from "./fieldNote.js";
import { attachFocusRelease } from "./focusRelease.js";
import { createHelpLine } from "./helpLine.js";
import { createMidiField } from "./midiField.js";
import { createRuleField } from "./ruleField.js";

/** @typedef {import("../../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("../../state/actions.js").Actions} Actions */
/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */
/** @typedef {import("../../state/midiActions.js").MidiActions} MidiActions */
/** @typedef {import("../../state/appState.js").Settings} Settings */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */
/** @typedef {import("./rulePicker.js").RuleCase} RuleCase */

const LARGEST_INTERVAL = 12;
const LARGEST_COEFFICIENT = 12;
const WHOLE_NUMBER_PATTERN = /^-?\d+$/;
const ARPEGGIO_DECIMALS = 2;

/**
 * @param {string} text
 * @param {number} lowest
 * @param {number} highest
 * @returns {number | null} The whole number the text holds, when it lies in the range.
 */
function readWholeNumber(text, lowest, highest) {
    const trimmed = text.trim();
    const value = Number(trimmed);
    return WHOLE_NUMBER_PATTERN.test(trimmed) && value >= lowest && value <= highest ? value : null;
}

/**
 * Writes a value into a control that the person is not using at this moment.
 * @param {HTMLInputElement} input
 * @param {string} value
 * @returns {void}
 */
function writeValue(input, value) {
    if (document.activeElement !== input && input.value !== value) {
        input.value = value;
    }
}

/**
 * @param {Int16Array} noteValues
 * @returns {string} The range of notes the keys play, or how many keys stay silent.
 */
function describeMapping(noteValues) {
    const playableNotes = Array.from(noteValues).filter(isPlayableNote);
    const silentCount = noteValues.length - playableNotes.length;
    if (silentCount > 0) {
        return formatMessage("settings.mapping.silent", { count: silentCount });
    }
    return formatMessage("settings.mapping.range", {
        lowest: getNoteName(Math.min(...playableNotes)),
        highest: getNoteName(Math.max(...playableNotes)),
    });
}

/**
 * Connects the settings form to the state. The form always shows the settings
 * in force. Valid entries take effect as they are made; an invalid entry
 * shows how to correct it and leaves the current setting in place.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {Actions} dependencies.actions
 * @param {MidiActions} dependencies.midiActions
 * @param {KeyField} dependencies.keyField
 * @returns {void}
 */
export function attachSettingsPanel({ store, actions, midiActions, keyField }) {
    const form = requireElement("settings-form", HTMLFormElement);
    const fields = requireElement("settings-fields", HTMLElement);
    const intervalsInput = requireElement("setting-intervals", HTMLInputElement);
    const intervalsNote = requireElement("setting-intervals-note", HTMLElement);
    const columnInput = requireElement("setting-coefficient-column", HTMLInputElement);
    const rowInput = requireElement("setting-coefficient-row", HTMLInputElement);
    const mappingNote = requireElement("setting-mapping-note", HTMLElement);
    const densityInput = requireElement("setting-density", HTMLInputElement);
    const densityValue = requireElement("setting-density-value", HTMLOutputElement);
    const arpeggioInput = requireElement("setting-arpeggio", HTMLInputElement);
    const arpeggioValue = requireElement("setting-arpeggio-value", HTMLOutputElement);
    const resetButton = requireElement("settings-reset", HTMLButtonElement);
    /** @type {Settings | null} */
    let shownSettings = null;
    /** @type {Int16Array | null} */
    let shownNoteValues = null;
    /** @type {MidiState | null} */
    let shownMidi = null;
    /** @type {number | null} */
    let shownArpeggio = null;

    const ruleField = createRuleField({
        onRule: (rule) => actions.updateSettings({ rule }),
        onNote: () => helpLine.refresh(),
    });
    const midiField = createMidiField(midiActions);
    const helpLine = createHelpLine({
        fields,
        output: requireElement("settings-help", HTMLElement),
        getRestingText: ruleField.summarize,
    });

    /**
     * @param {AppState} state
     * @returns {RuleCase | null} The rule case that decides the key under the pointer.
     */
    function findCurrentCase(state) {
        const cell = state.hoveredCell;
        return cell === null
            ? null
            : {
                  part: state.cells[cell] === 1 ? "survive" : "born",
                  count: countLitNeighbors(state.cells, keyField.neighbors, cell),
              };
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function showFields(state) {
        const { settings } = state;
        writeValue(intervalsInput, settings.intervals.join(", "));
        writeValue(columnInput, String(settings.coefficients[0]));
        writeValue(rowInput, String(settings.coefficients[1]));
        writeValue(densityInput, String(Math.round(settings.randomDensity * 100)));
        writeValue(arpeggioInput, String(settings.arpeggio));
        showText(
            densityValue,
            formatMessage("settings.density.value", {
                percent: Math.round(settings.randomDensity * 100),
                count: Math.round(settings.randomDensity * state.cells.length),
            }),
        );
        showText(
            arpeggioValue,
            formatMessage("settings.arpeggio.value", { amount: settings.arpeggio.toFixed(ARPEGGIO_DECIMALS) }),
        );
        if (!reportsError(intervalsNote)) {
            showFieldNote(intervalsNote, getMessage("settings.intervals.note"));
        }
        if (!reportsError(mappingNote)) {
            showFieldNote(mappingNote, describeMapping(state.noteValues));
        }
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        ruleField.show(state.settings.rule, findCurrentCase(state));
        if (state.settings !== shownSettings || state.noteValues !== shownNoteValues) {
            shownSettings = state.settings;
            shownNoteValues = state.noteValues;
            showFields(state);
        }
        if (state.midi !== shownMidi || state.settings.arpeggio !== shownArpeggio) {
            shownMidi = state.midi;
            shownArpeggio = state.settings.arpeggio;
            midiField.show(state.midi, state.settings.arpeggio);
        }
        helpLine.refresh();
    }

    /**
     * Shows every field afresh, including the ones whose settings stayed the same.
     * @returns {void}
     */
    function showAfresh() {
        shownSettings = null;
        shownMidi = null;
        show(store.getState());
    }

    intervalsInput.addEventListener("input", () => {
        const parts = intervalsInput.value.split(/[\s,]+/).filter((part) => part !== "");
        const intervals = parts.map((part) => readWholeNumber(part, 1, LARGEST_INTERVAL));
        if (intervals.length === 0 || intervals.includes(null)) {
            showFieldError(intervalsNote, getMessage("settings.intervals.invalid"));
            helpLine.refresh();
            return;
        }
        withdrawFieldError(intervalsInput);
        actions.updateSettings({ intervals: /** @type {number[]} */ (intervals) });
    });

    function updateCoefficients() {
        const column = readWholeNumber(columnInput.value, -LARGEST_COEFFICIENT, LARGEST_COEFFICIENT);
        const row = readWholeNumber(rowInput.value, -LARGEST_COEFFICIENT, LARGEST_COEFFICIENT);
        if (column === null || row === null) {
            showFieldError(mappingNote, getMessage("settings.mapping.invalid"));
            helpLine.refresh();
            return;
        }
        withdrawFieldError(columnInput);
        actions.updateSettings({ coefficients: [column, row] });
    }

    columnInput.addEventListener("input", updateCoefficients);
    rowInput.addEventListener("input", updateCoefficients);

    densityInput.addEventListener("input", () => {
        actions.updateSettings({ randomDensity: Number(densityInput.value) / 100 });
    });

    arpeggioInput.addEventListener("input", () => {
        actions.updateSettings({ arpeggio: Number(arpeggioInput.value) });
    });

    form.addEventListener("focusout", (event) => {
        if (event.target instanceof HTMLInputElement) {
            withdrawFieldError(event.target);
            showAfresh();
        }
    });

    resetButton.addEventListener("click", () => {
        fields.querySelectorAll("input").forEach(withdrawFieldError);
        actions.resetSettings();
        showAfresh();
    });

    attachFocusRelease(form);
    store.subscribe(show);
    show(store.getState());
}
