// @ts-check

import { formatMessage, getMessage } from "../../messages.js";

/** @typedef {import("../../audio/midiOutput.js").MidiStatus} MidiStatus */
/** @typedef {import("../../messages.js").MessageKey} MessageKey */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */

/**
 * What the MIDI lamp shows: no port in use, notes going out, or a matter that
 * needs the person.
 * @typedef {"off" | "on" | "alert"} MidiLamp
 */

/**
 * What the MIDI display shows while the port list is out of reach.
 * @typedef {Object} MidiNotice
 * @property {string} text
 * @property {boolean} offersSearch Whether the person can ask the browser for MIDI devices from here.
 */

/**
 * One line of the port list.
 * @typedef {Object} PortRow
 * @property {string} text
 * @property {string | null} portId Port the line stands for, or null.
 * @property {boolean} selectable Whether the person can choose the line.
 * @property {boolean} chosen Whether the line is the current choice.
 * @property {boolean} alert Whether the line names a port that needs the person.
 */

/** @type {Readonly<Record<Exclude<MidiStatus, "ready">, MidiNotice>>} */
const NOTICES = Object.freeze({
    idle: { text: "", offersSearch: true },
    pending: { text: getMessage("midi.notice.pending"), offersSearch: false },
    denied: { text: getMessage("midi.notice.denied"), offersSearch: true },
    insecure: { text: getMessage("midi.notice.insecure"), offersSearch: false },
    unsupported: { text: getMessage("midi.notice.unsupported"), offersSearch: false },
});

const ALERT_STATUSES = new Set(["denied", "insecure", "unsupported"]);

/**
 * @param {MidiState} midi
 * @returns {boolean} Whether the person chose a port that takes no notes at this moment.
 */
function awaitsChosenPort(midi) {
    return midi.portId === null && midi.portName !== null;
}

/**
 * @param {MidiState} midi
 * @returns {MidiNotice | null} The notice for the display, or null once the ports are listed.
 */
export function describeMidiNotice(midi) {
    return midi.status === "ready" ? null : NOTICES[midi.status];
}

/**
 * Lists the lines of the port list: no port, every port the browser offers,
 * and the chosen port when it is away. A list with no ports to offer says so.
 * @param {MidiState} midi
 * @returns {PortRow[]}
 */
export function listPortRows(midi) {
    const awaited = awaitsChosenPort(midi);
    const busyPort = midi.ports.find((port) => port.id === midi.unavailablePortId);
    /** @type {PortRow[]} */
    const rows = [
        {
            text: getMessage("midi.port.off"),
            portId: null,
            selectable: true,
            chosen: midi.portId === null && !awaited,
            alert: false,
        },
    ];
    for (const port of midi.ports) {
        const busy = port === busyPort;
        rows.push({
            text: busy ? formatMessage("midi.port.busy", { name: port.name }) : port.name,
            portId: port.id,
            selectable: true,
            chosen: port.id === midi.portId || busy,
            alert: busy,
        });
    }
    if (awaited && busyPort === undefined) {
        rows.push({
            text: formatMessage("midi.port.lost", { name: String(midi.portName) }),
            portId: null,
            selectable: false,
            chosen: true,
            alert: true,
        });
    } else if (midi.ports.length === 0) {
        rows.push({
            text: getMessage("midi.ports.none"),
            portId: null,
            selectable: false,
            chosen: false,
            alert: false,
        });
    }
    return rows;
}

/**
 * @param {MidiState} midi
 * @returns {MidiLamp}
 */
export function readMidiLamp(midi) {
    if (midi.portId !== null) {
        return "on";
    }
    return ALERT_STATUSES.has(midi.status) || (midi.status === "ready" && awaitsChosenPort(midi)) ? "alert" : "off";
}
