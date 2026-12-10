// @ts-check

import { formatMessage, getMessage } from "../../messages.js";
import { requireElement } from "../dom.js";
import { showFieldError, showFieldNote } from "./fieldNote.js";

/** @typedef {import("../../messages.js").MessageKey} MessageKey */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */

/**
 * @typedef {Object} MidiField
 * @property {(midi: MidiState) => void} show Shows the MIDI choices; call whenever access or the ports change.
 */

const MIDI_CHANNEL_COUNT = 16;
const NO_PORT_VALUE = "";

/**
 * @param {MidiState} midi
 * @returns {string}
 */
function describeMidi(midi) {
    if (midi.status !== "ready") {
        return getMessage(/** @type {MessageKey} */ (`settings.midi.${midi.status}`));
    }
    if (midi.portId === null && midi.portName !== null) {
        return formatMessage("settings.midi.missing", { name: midi.portName });
    }
    return getMessage(midi.ports.length === 0 ? "settings.midi.noPorts" : "settings.midi.ready");
}

/**
 * Connects the MIDI output choices: finding devices, the port, the channel,
 * the built-in sound and the one-note-at-a-time mode.
 * @param {Object} callbacks
 * @param {() => void} callbacks.onConnect
 * @param {(portId: string | null) => void} callbacks.onPort
 * @param {(channel: number) => void} callbacks.onChannel
 * @param {(enabled: boolean) => void} callbacks.onBuiltInSound
 * @param {(enabled: boolean) => void} callbacks.onOneNoteAtATime
 * @returns {MidiField}
 */
export function createMidiField({ onConnect, onPort, onChannel, onBuiltInSound, onOneNoteAtATime }) {
    const controls = requireElement("setting-midi-controls", HTMLElement);
    const portSelect = requireElement("setting-midi-port", HTMLSelectElement);
    const channelSelect = requireElement("setting-midi-channel", HTMLSelectElement);
    const builtInRow = requireElement("setting-midi-built-in-row", HTMLElement);
    const builtInInput = requireElement("setting-midi-built-in", HTMLInputElement);
    const oneNoteRow = requireElement("setting-midi-one-note-row", HTMLElement);
    const oneNoteInput = requireElement("setting-midi-one-note", HTMLInputElement);
    const note = requireElement("setting-midi-note", HTMLElement);
    const connectButton = requireElement("setting-midi-connect", HTMLButtonElement);

    for (let channel = 0; channel < MIDI_CHANNEL_COUNT; channel += 1) {
        channelSelect.add(
            new Option(formatMessage("settings.midi.channelValue", { channel: channel + 1 }), String(channel)),
        );
    }

    connectButton.addEventListener("click", onConnect);
    portSelect.addEventListener("change", () => {
        onPort(portSelect.value === NO_PORT_VALUE ? null : portSelect.value);
    });
    channelSelect.addEventListener("change", () => onChannel(Number(channelSelect.value)));
    builtInInput.addEventListener("change", () => onBuiltInSound(builtInInput.checked));
    oneNoteInput.addEventListener("change", () => onOneNoteAtATime(oneNoteInput.checked));

    return {
        show(midi) {
            const ready = midi.status === "ready";
            controls.hidden = !ready;
            builtInRow.hidden = !ready || midi.portId === null;
            oneNoteRow.hidden = builtInRow.hidden;
            oneNoteInput.checked = midi.oneNoteAtATime;
            connectButton.hidden = ready || midi.status === "pending" || midi.status === "unsupported";

            const options = [
                new Option(getMessage("settings.midi.portNone"), NO_PORT_VALUE),
                ...midi.ports.map((port) => new Option(port.name, port.id)),
            ];
            portSelect.replaceChildren(...options);
            portSelect.value = midi.portId ?? NO_PORT_VALUE;
            channelSelect.value = String(midi.channel);
            builtInInput.checked = midi.builtInSound;
            if (midi.status === "denied") {
                showFieldError(note, describeMidi(midi));
            } else {
                showFieldNote(note, describeMidi(midi));
            }
        },
    };
}
