// @ts-check

import { MIDI_CHANNEL_COUNT } from "../../audio/midiSchedule.js";
import { formatMessage, getMessage } from "../../messages.js";
import { requireElement } from "../dom.js";
import { showFieldError, showFieldNote } from "./fieldNote.js";

/** @typedef {import("../../audio/midiOutput.js").MidiPort} MidiPort */
/** @typedef {import("../../audio/midiOutput.js").MidiStatus} MidiStatus */
/** @typedef {import("../../messages.js").MessageKey} MessageKey */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */
/** @typedef {import("../../state/midiActions.js").MidiActions} MidiActions */

/**
 * @typedef {Object} MidiField
 * @property {(midi: MidiState) => void} show
 *   Shows the MIDI choices and what they need; call whenever access, the ports or the choices change.
 */

/**
 * What the field says about MIDI, and whether it asks the person to act.
 * @typedef {Object} MidiNote
 * @property {string} text
 * @property {boolean} needsAction
 */

const NO_PORT_VALUE = "";

/** @type {Readonly<Record<Exclude<MidiStatus, "ready">, MessageKey>>} */
const STATUS_MESSAGES = Object.freeze({
    idle: "settings.midi.idle",
    pending: "settings.midi.pending",
    denied: "settings.midi.denied",
    insecure: "settings.midi.insecure",
    unsupported: "settings.midi.unsupported",
});

const STATUSES_NEEDING_ACTION = new Set(["denied", "insecure", "unsupported"]);
const STATUSES_WITHOUT_SEARCH = new Set(["ready", "pending", "insecure", "unsupported"]);

/**
 * @param {MidiState} midi
 * @returns {MidiNote}
 */
function describeMidi(midi) {
    if (midi.status !== "ready") {
        return { text: getMessage(STATUS_MESSAGES[midi.status]), needsAction: STATUSES_NEEDING_ACTION.has(midi.status) };
    }
    if (midi.unavailablePortId !== null) {
        const port = midi.ports.find((candidate) => candidate.id === midi.unavailablePortId);
        const name = port === undefined ? String(midi.portName) : port.name;
        return { text: formatMessage("settings.midi.unavailable", { name }), needsAction: true };
    }
    if (midi.portId === null && midi.portName !== null) {
        return { text: formatMessage("settings.midi.missing", { name: midi.portName }), needsAction: true };
    }
    return {
        text: getMessage(midi.ports.length === 0 ? "settings.midi.noPorts" : "settings.midi.ready"),
        needsAction: false,
    };
}

/**
 * @param {MidiPort[]} ports
 * @returns {string} A text that changes exactly when the list of ports changes.
 */
function listKey(ports) {
    return JSON.stringify(ports.map((port) => [port.id, port.name]));
}

/**
 * Connects the MIDI output choices: finding devices, the port and the channel.
 * @param {MidiActions} midiActions
 * @returns {MidiField}
 */
export function createMidiField(midiActions) {
    const controls = requireElement("setting-midi-controls", HTMLElement);
    const portSelect = requireElement("setting-midi-port", HTMLSelectElement);
    const channelSelect = requireElement("setting-midi-channel", HTMLSelectElement);
    const note = requireElement("setting-midi-note", HTMLElement);
    const connectButton = requireElement("setting-midi-connect", HTMLButtonElement);
    let shownListKey = "";

    for (let channel = 0; channel < MIDI_CHANNEL_COUNT; channel += 1) {
        channelSelect.add(
            new Option(formatMessage("settings.midi.channelValue", { channel: channel + 1 }), String(channel)),
        );
    }

    connectButton.addEventListener("click", midiActions.connect);
    portSelect.addEventListener("change", () => {
        midiActions.selectPort(portSelect.value === NO_PORT_VALUE ? null : portSelect.value);
    });
    channelSelect.addEventListener("change", () => midiActions.setChannel(Number(channelSelect.value)));

    /**
     * Rebuilds the port list only when ports come or go, so an open list stays open.
     * @param {MidiPort[]} ports
     * @returns {void}
     */
    function showPorts(ports) {
        const key = listKey(ports);
        if (key === shownListKey) {
            return;
        }
        shownListKey = key;
        portSelect.replaceChildren(
            new Option(getMessage("settings.midi.portNone"), NO_PORT_VALUE),
            ...ports.map((port) => new Option(port.name, port.id)),
        );
    }

    return {
        show(midi) {
            controls.hidden = midi.status !== "ready";
            connectButton.hidden = STATUSES_WITHOUT_SEARCH.has(midi.status);

            showPorts(midi.ports);
            portSelect.value = midi.portId ?? NO_PORT_VALUE;
            channelSelect.value = String(midi.channel);

            const { text, needsAction } = describeMidi(midi);
            if (needsAction) {
                showFieldError(note, text);
            } else {
                showFieldNote(note, text);
            }
        },
    };
}
