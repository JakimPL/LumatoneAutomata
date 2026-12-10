// @ts-check

import { formatMessage, getMessage } from "../../messages.js";

/** @typedef {import("../../midi/connection.js").MidiDirection} MidiDirection */
/** @typedef {import("../../midi/connection.js").MidiPort} MidiPort */
/** @typedef {import("../../midi/connection.js").MidiStatus} MidiStatus */
/** @typedef {import("../../messages.js").MessageKey} MessageKey */
/** @typedef {import("../../state/appState.js").MidiPortChoice} MidiPortChoice */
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

/** @type {readonly MidiDirection[]} */
const DIRECTIONS = Object.freeze(["output", "input"]);

/**
 * @param {MidiPortChoice} choice
 * @returns {boolean} Whether the person chose a port that is out of use at this moment.
 */
function awaitsChosenPort(choice) {
    return choice.portId === null && choice.portName !== null;
}

/**
 * @param {MidiState} midi
 * @returns {MidiNotice | null} The notice for the display, or null once the ports are listed.
 */
export function describeMidiNotice(midi) {
    return midi.status === "ready" ? null : NOTICES[midi.status];
}

/**
 * Lists the lines of the port list of one direction: no port, every port the
 * browser offers, and the chosen port when it is away. A list with no ports to
 * offer says so.
 * @param {MidiState} midi
 * @param {MidiDirection} direction
 * @returns {PortRow[]}
 */
export function listPortRows(midi, direction) {
    /** @type {MidiPort[]} */
    const ports = midi.ports[direction];
    const choice = midi[direction];
    const awaited = awaitsChosenPort(choice);
    const busyPort = ports.find((port) => port.id === choice.unavailablePortId);
    /** @type {PortRow[]} */
    const rows = [
        {
            text: getMessage("midi.port.off"),
            portId: null,
            selectable: true,
            chosen: choice.portId === null && !awaited,
            alert: false,
        },
    ];
    for (const port of ports) {
        const busy = port === busyPort;
        rows.push({
            text: busy ? formatMessage("midi.port.busy", { name: port.name }) : port.name,
            portId: port.id,
            selectable: true,
            chosen: port.id === choice.portId || busy,
            alert: busy,
        });
    }
    if (awaited && busyPort === undefined) {
        rows.push({
            text: formatMessage("midi.port.lost", { name: String(choice.portName) }),
            portId: null,
            selectable: false,
            chosen: true,
            alert: true,
        });
    } else if (ports.length === 0) {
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
 * @param {MidiDirection} direction
 * @returns {MidiLamp} The lamp of one direction: its port in use, or its chosen port out of reach.
 */
export function readPortLamp(midi, direction) {
    const choice = midi[direction];
    if (choice.portId !== null) {
        return "on";
    }
    return midi.status === "ready" && awaitsChosenPort(choice) ? "alert" : "off";
}

/**
 * @param {MidiState} midi
 * @returns {MidiLamp} The lamp for MIDI as a whole: a matter that needs the person comes first, then a port in use.
 */
export function readMidiLamp(midi) {
    const lamps = DIRECTIONS.map((direction) => readPortLamp(midi, direction));
    if (ALERT_STATUSES.has(midi.status) || lamps.includes("alert")) {
        return "alert";
    }
    return lamps.includes("on") ? "on" : "off";
}
