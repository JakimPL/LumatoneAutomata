// @ts-check

import { RuleSyntaxError, parseRule } from "../automaton/rules.js";
import { formatMessage, getMessage } from "../messages.js";
import { getNoteName, isPlayableNote } from "../music/noteNames.js";
import { requireElement } from "./dom.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */
/** @typedef {import("../state/actions.js").Actions} Actions */
/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/store.js").Store<AppState>} AppStore */

const INVALID_CLASS = "is-invalid";
const LARGEST_INTERVAL = 12;
const LARGEST_COEFFICIENT = 12;
const WHOLE_NUMBER_PATTERN = /^-?\d+$/;
const ARPEGGIO_DECIMALS = 2;
const MIDI_CHANNEL_COUNT = 16;
const NO_PORT_VALUE = "";

/**
 * @param {ReadonlySet<number>} counts
 * @returns {string} The counts as a phrase such as "2, 3 or 4".
 */
function describeCounts(counts) {
    const sorted = [...counts].sort((first, second) => first - second).map(String);
    const last = sorted.pop();
    return sorted.length === 0
        ? String(last)
        : `${sorted.join(getMessage("settings.rule.listSeparator"))}${getMessage("settings.rule.listFinalSeparator")}${last}`;
}

/**
 * @param {string} text
 * @returns {string} The rule in plain words.
 * @throws {RuleSyntaxError} When the text is not a valid rule.
 */
function describeRule(text) {
    const rule = parseRule(text);
    const survive =
        rule.survive.size === 0
            ? getMessage("settings.rule.surviveNever")
            : formatMessage("settings.rule.survive", { counts: describeCounts(rule.survive) });
    const born =
        rule.born.size === 0
            ? getMessage("settings.rule.bornNever")
            : formatMessage("settings.rule.born", { counts: describeCounts(rule.born) });
    return `${survive} ${born}`;
}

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
 * Connects the settings dialog to the state. Valid entries take effect as
 * they are typed; an invalid entry shows how to correct it and leaves the
 * current setting in place.
 * @param {AppStore} store
 * @param {Actions} actions
 * @returns {() => void} Opens the dialog.
 */
export function attachSettingsPanel(store, actions) {
    const dialog = requireElement("settings-dialog", HTMLDialogElement);
    const ruleInput = requireElement("setting-rule", HTMLInputElement);
    const ruleNote = requireElement("setting-rule-note", HTMLElement);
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
    const midiControls = requireElement("setting-midi-controls", HTMLElement);
    const midiPortSelect = requireElement("setting-midi-port", HTMLSelectElement);
    const midiChannelSelect = requireElement("setting-midi-channel", HTMLSelectElement);
    const midiBuiltInRow = requireElement("setting-midi-built-in-row", HTMLElement);
    const midiBuiltInInput = requireElement("setting-midi-built-in", HTMLInputElement);
    const midiOneNoteRow = requireElement("setting-midi-one-note-row", HTMLElement);
    const midiOneNoteInput = requireElement("setting-midi-one-note", HTMLInputElement);
    const midiNote = requireElement("setting-midi-note", HTMLElement);
    const midiConnectButton = requireElement("setting-midi-connect", HTMLButtonElement);

    for (let channel = 0; channel < MIDI_CHANNEL_COUNT; channel += 1) {
        midiChannelSelect.add(
            new Option(formatMessage("settings.midi.channelValue", { channel: channel + 1 }), String(channel)),
        );
    }

    /**
     * @param {HTMLElement} note
     * @param {string} text
     * @param {boolean} valid
     * @returns {void}
     */
    function showNote(note, text, valid) {
        note.textContent = text;
        note.closest(".field")?.classList.toggle(INVALID_CLASS, !valid);
    }

    /**
     * @param {AppState} state
     * @returns {string}
     */
    function describeMapping(state) {
        const playableNotes = Array.from(state.noteValues).filter(isPlayableNote);
        const silentCount = state.noteValues.length - playableNotes.length;
        if (silentCount > 0) {
            return formatMessage("settings.mapping.silent", { count: silentCount });
        }
        return formatMessage("settings.mapping.range", {
            lowest: getNoteName(Math.min(...playableNotes)),
            highest: getNoteName(Math.max(...playableNotes)),
        });
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function showDensity(state) {
        densityValue.textContent = formatMessage("settings.density.value", {
            percent: Math.round(state.settings.randomDensity * 100),
            count: Math.round(state.settings.randomDensity * state.cells.length),
        });
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function showArpeggio(state) {
        arpeggioValue.textContent = formatMessage("settings.arpeggio.value", {
            amount: state.settings.arpeggio.toFixed(ARPEGGIO_DECIMALS),
        });
    }

    /**
     * @param {AppState} state
     * @returns {string}
     */
    function describeMidi(state) {
        const { midi } = state;
        if (midi.status !== "ready") {
            return getMessage(/** @type {MessageKey} */ (`settings.midi.${midi.status}`));
        }
        if (midi.portId === null && midi.portName !== null) {
            return formatMessage("settings.midi.missing", { name: midi.portName });
        }
        return getMessage(midi.ports.length === 0 ? "settings.midi.noPorts" : "settings.midi.ready");
    }

    /**
     * Shows the MIDI choices; called whenever access or the connected ports change.
     * @param {AppState} state
     * @returns {void}
     */
    function showMidi(state) {
        const { midi } = state;
        const ready = midi.status === "ready";
        midiControls.hidden = !ready;
        midiBuiltInRow.hidden = !ready || midi.portId === null;
        midiOneNoteRow.hidden = midiBuiltInRow.hidden;
        midiOneNoteInput.checked = midi.oneNoteAtATime;
        midiConnectButton.hidden = ready || midi.status === "pending" || midi.status === "unsupported";

        const options = [
            new Option(getMessage("settings.midi.portNone"), NO_PORT_VALUE),
            ...midi.ports.map((port) => new Option(port.name, port.id)),
        ];
        midiPortSelect.replaceChildren(...options);
        midiPortSelect.value = midi.portId ?? NO_PORT_VALUE;
        midiChannelSelect.value = String(midi.channel);
        midiBuiltInInput.checked = midi.builtInSound;
        showNote(midiNote, describeMidi(state), midi.status !== "denied");
    }

    store.subscribe((state, previousState) => {
        if (state.midi !== previousState.midi) {
            showMidi(state);
        }
    });

    function fill() {
        const state = store.getState();
        ruleInput.value = state.settings.rule;
        intervalsInput.value = state.settings.intervals.join(", ");
        columnInput.value = String(state.settings.coefficients[0]);
        rowInput.value = String(state.settings.coefficients[1]);
        densityInput.value = String(Math.round(state.settings.randomDensity * 100));
        showNote(ruleNote, describeRule(state.settings.rule), true);
        showNote(intervalsNote, getMessage("settings.intervals.note"), true);
        showNote(mappingNote, describeMapping(state), true);
        showDensity(state);
        arpeggioInput.value = String(state.settings.arpeggio);
        showArpeggio(state);
        showMidi(state);
    }

    ruleInput.addEventListener("input", () => {
        const text = ruleInput.value.trim();
        try {
            showNote(ruleNote, describeRule(text), true);
        } catch (error) {
            if (!(error instanceof RuleSyntaxError)) {
                throw error;
            }
            showNote(ruleNote, getMessage("settings.rule.invalid"), false);
            return;
        }
        actions.updateSettings({ rule: text });
    });

    intervalsInput.addEventListener("input", () => {
        const parts = intervalsInput.value.split(/[\s,]+/).filter((part) => part !== "");
        const intervals = parts.map((part) => readWholeNumber(part, 1, LARGEST_INTERVAL));
        if (intervals.length === 0 || intervals.includes(null)) {
            showNote(intervalsNote, getMessage("settings.intervals.invalid"), false);
            return;
        }
        actions.updateSettings({ intervals: /** @type {number[]} */ (intervals) });
        showNote(intervalsNote, getMessage("settings.intervals.note"), true);
        showNote(mappingNote, describeMapping(store.getState()), true);
    });

    function updateCoefficients() {
        const column = readWholeNumber(columnInput.value, -LARGEST_COEFFICIENT, LARGEST_COEFFICIENT);
        const row = readWholeNumber(rowInput.value, -LARGEST_COEFFICIENT, LARGEST_COEFFICIENT);
        if (column === null || row === null) {
            showNote(mappingNote, getMessage("settings.mapping.invalid"), false);
            return;
        }
        actions.updateSettings({ coefficients: [column, row] });
        showNote(mappingNote, describeMapping(store.getState()), true);
    }

    columnInput.addEventListener("input", updateCoefficients);
    rowInput.addEventListener("input", updateCoefficients);

    densityInput.addEventListener("input", () => {
        actions.updateSettings({ randomDensity: Number(densityInput.value) / 100 });
        showDensity(store.getState());
    });

    arpeggioInput.addEventListener("input", () => {
        actions.updateSettings({ arpeggio: Number(arpeggioInput.value) });
        showArpeggio(store.getState());
    });

    midiConnectButton.addEventListener("click", actions.connectMidi);
    midiPortSelect.addEventListener("change", () => {
        actions.selectMidiPort(midiPortSelect.value === NO_PORT_VALUE ? null : midiPortSelect.value);
    });
    midiChannelSelect.addEventListener("change", () => actions.setMidiChannel(Number(midiChannelSelect.value)));
    midiBuiltInInput.addEventListener("change", () => actions.setBuiltInSound(midiBuiltInInput.checked));
    midiOneNoteInput.addEventListener("change", () => actions.setOneNoteAtATime(midiOneNoteInput.checked));

    resetButton.addEventListener("click", () => {
        actions.resetSettings();
        fill();
    });

    return () => {
        fill();
        dialog.showModal();
    };
}
