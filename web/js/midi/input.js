// @ts-check

import { isPortFailure } from "./connection.js";
import { readStruckNote } from "./schedule.js";

/** @typedef {import("./connection.js").MidiConnection} MidiConnection */
/** @typedef {import("./echoLog.js").EchoLog} EchoLog */

/**
 * @typedef {Object} MidiInput
 * @property {(portId: string | null) => void} select Listens to the given port from now on, or to none.
 * @property {() => void} reconnect
 *   Closes and opens the selected port again, which restores a device that was unplugged and plugged back in.
 */

/**
 * The port the input listens to, with its listener.
 * @typedef {Object} Listening
 * @property {MIDIInput} port
 * @property {(event: MIDIMessageEvent) => void} listener
 */

/**
 * Receives notes from a MIDI port, such as a keyboard controller, on every
 * channel. It passes on the note of every note-on a person plays and leaves
 * out the notes the page itself sent, which a loopback brings back.
 * @param {Object} dependencies
 * @param {Pick<MidiConnection, "findInput">} dependencies.connection
 * @param {EchoLog} dependencies.echoLog
 * @param {(note: number) => void} dependencies.onNote Receives the note of every note-on played.
 * @param {(portId: string) => void} dependencies.onPortFailure
 *   Called when the selected port cannot be opened, for example because another program holds it.
 * @returns {MidiInput}
 */
export function createMidiInput({ connection, echoLog, onNote, onPortFailure }) {
    /** @type {string | null} */
    let selectedId = null;
    /** @type {Listening | null} */
    let listening = null;

    /**
     * @param {MIDIMessageEvent} event
     * @returns {void}
     */
    function receive(event) {
        if (event.data === null) {
            return;
        }
        const note = readStruckNote(event.data);
        if (note !== null && !echoLog.takeEcho(note, event.timeStamp)) {
            onNote(note);
        }
    }

    /**
     * @returns {void}
     */
    function stopListening() {
        if (listening === null) {
            return;
        }
        listening.port.removeEventListener("midimessage", listening.listener);
        void listening.port.close();
        listening = null;
    }

    /**
     * @param {MIDIInput} port
     * @returns {Promise<void>}
     */
    async function open(port) {
        try {
            await port.open();
        } catch (error) {
            if (!isPortFailure(error)) {
                throw error;
            }
            console.warn(`MIDI input "${port.name}" failed: ${error.name}: ${error.message}`);
            if (listening?.port === port) {
                stopListening();
                selectedId = null;
            }
            onPortFailure(port.id);
        }
    }

    /**
     * Listens to the selected port while it is connected.
     * @returns {void}
     */
    function startListening() {
        const port = selectedId === null ? null : connection.findInput(selectedId);
        if (port === null) {
            return;
        }
        /** @type {(event: MIDIMessageEvent) => void} */
        const listener = (event) => receive(event);
        port.addEventListener("midimessage", listener);
        listening = { port, listener };
        void open(port);
    }

    return {
        select(portId) {
            if (portId === selectedId && listening !== null) {
                return;
            }
            stopListening();
            selectedId = portId;
            startListening();
        },
        reconnect() {
            stopListening();
            startListening();
        },
    };
}
