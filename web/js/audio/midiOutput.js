// @ts-check

import { MIDI_CHANNEL_COUNT, planChord, planRelease, planReset, planSilence, planSingleNote } from "./midiSchedule.js";

/** @typedef {import("./engine.js").Strike} Strike */
/** @typedef {import("./midiSchedule.js").HeldNote} HeldNote */
/** @typedef {import("./midiSchedule.js").TimedMessage} TimedMessage */

/**
 * A MIDI output port the browser offers.
 * @typedef {Object} MidiPort
 * @property {string} id
 * @property {string} name
 */

/**
 * Where access to MIDI devices stands.
 * - "idle": not asked for yet.
 * - "pending": the browser is asking the person.
 * - "ready": the ports are listed.
 * - "denied": the person or the browser refused.
 * - "insecure": the page came over plain http from another computer, and browsers allow MIDI only on secure pages.
 * - "unsupported": the browser has no Web MIDI.
 * @typedef {"idle" | "pending" | "ready" | "denied" | "insecure" | "unsupported"} MidiStatus
 */

/**
 * @typedef {Object} MidiOutput
 * @property {() => Promise<void>} connect Asks the browser for MIDI access and lists the output ports.
 * @property {(portId: string | null) => void} select
 *   Sends notes to the given port from now on, or to none, and ends notes an earlier visit may have left on.
 * @property {() => void} reconnect
 *   Closes and opens the selected port again, which restores a device that was unplugged and plugged back in.
 * @property {(channel: number) => void} setChannel Sends on the given channel, from 0 to 15.
 * @property {(enabled: boolean) => void} setOneNoteAtATime
 *   Ends every note as the next one starts, for monophonic and duophonic synthesizers, which keep sounding
 *   only the lowest or the last of several held notes.
 * @property {(strikes: Strike[], startsInSeconds: number, velocity: number) => number}
 *   playChord Schedules a chord to start the given time from now and returns the seconds until it starts.
 *   Notes of the previous chord end in the order they were struck as the new chord unfolds.
 * @property {(note: number, startsInSeconds: number, velocity: number) => void} playNote
 *   Sounds one note the given time from now for a short while, leaving the notes of chords untouched.
 * @property {(delaySeconds: number) => void} releaseAll Ends every held note the given time from now.
 * @property {() => boolean} isActive Tells whether a port is selected and connected.
 */

/**
 * What the browser offers for MIDI.
 * @typedef {Object} MidiEnvironment
 * @property {boolean} isSecureContext Whether the page came over https or from this computer.
 * @property {((options: MIDIOptions) => Promise<MIDIAccess>) | null} requestMIDIAccess
 *   The browser's request for MIDI access, or null when the browser has no Web MIDI.
 * @property {() => number} now Current time in milliseconds on the clock MIDI timestamps use.
 */

const MILLISECONDS_PER_SECOND = 1000;
const MINIMUM_LEAD_SECONDS = 0.01;
const SINGLE_NOTE_HOLD_SECONDS = 0.6;
const PORT_FAILURES = new Set(["InvalidAccessError", "InvalidStateError", "NotAllowedError"]);

/**
 * @param {unknown} error
 * @returns {error is DOMException} Whether the error tells that a port cannot be opened or written to.
 */
function isPortFailure(error) {
    return error instanceof DOMException && PORT_FAILURES.has(error.name);
}

/**
 * @returns {MidiEnvironment} What this browser offers for MIDI.
 */
export function readBrowserMidiEnvironment() {
    return {
        isSecureContext: window.isSecureContext,
        requestMIDIAccess:
            typeof navigator.requestMIDIAccess === "function"
                ? (options) => navigator.requestMIDIAccess(options)
                : null,
        now: () => performance.now(),
    };
}

/**
 * Sends the automaton's notes to a MIDI port, such as a hardware synthesizer,
 * a software instrument or a virtual cable into a DAW. Notes are timestamped,
 * so the rhythm stays even however busy the page is.
 * @param {Object} dependencies
 * @param {MidiEnvironment} dependencies.environment
 * @param {(status: MidiStatus, ports: MidiPort[]) => void} dependencies.onPortsChange
 *   Called whenever access changes or ports come and go.
 * @param {(portId: string) => void} dependencies.onPortFailure
 *   Called when the selected port cannot be opened or written to, for example because another program holds it.
 * @returns {MidiOutput}
 */
export function createMidiOutput({ environment, onPortsChange, onPortFailure }) {
    /** @type {MIDIAccess | null} */
    let access = null;
    /** @type {string | null} */
    let selectedId = null;
    let channel = 0;
    let oneNoteAtATime = false;
    /** @type {HeldNote[]} */
    let held = [];

    /**
     * @returns {MidiPort[]}
     */
    function listPorts() {
        if (access === null) {
            return [];
        }
        return Array.from(access.outputs.values(), (port) => ({ id: port.id, name: port.name ?? port.id }));
    }

    /**
     * @returns {MIDIOutput | null}
     */
    function currentPort() {
        if (access === null || selectedId === null) {
            return null;
        }
        const port = access.outputs.get(selectedId);
        return port !== undefined && port.state === "connected" ? port : null;
    }

    /**
     * Gives up the selected port after it failed and reports the failure.
     * @param {MIDIOutput} port
     * @param {DOMException} error
     * @returns {void}
     */
    function abandon(port, error) {
        console.warn(`MIDI port "${port.name}" failed: ${error.name}: ${error.message}`);
        held = [];
        selectedId = null;
        onPortFailure(port.id);
    }

    /**
     * @param {MIDIOutput} port
     * @param {TimedMessage[]} messages
     * @returns {boolean} Whether the port took every message.
     */
    function transmit(port, messages) {
        try {
            messages.forEach(({ data, time }) => port.send(data, time));
        } catch (error) {
            if (!isPortFailure(error)) {
                throw error;
            }
            abandon(port, error);
            return false;
        }
        return true;
    }

    /**
     * @param {MIDIOutput} port
     * @returns {Promise<void>}
     */
    async function open(port) {
        try {
            await port.open();
        } catch (error) {
            if (!isPortFailure(error)) {
                throw error;
            }
            abandon(port, error);
            return;
        }
        transmit(port, planReset(environment.now()));
    }

    /**
     * Ends the held notes on the current port and silences the channel.
     * @returns {void}
     */
    function silence() {
        const port = currentPort();
        if (port !== null) {
            transmit(port, planSilence(held, environment.now(), channel));
        }
        held = [];
    }

    return {
        async connect() {
            if (!environment.isSecureContext) {
                onPortsChange("insecure", []);
                return;
            }
            if (environment.requestMIDIAccess === null) {
                onPortsChange("unsupported", []);
                return;
            }
            if (access !== null) {
                onPortsChange("ready", listPorts());
                return;
            }
            onPortsChange("pending", []);
            try {
                access = await environment.requestMIDIAccess({ sysex: false });
            } catch (error) {
                if (!(error instanceof DOMException)) {
                    throw error;
                }
                console.warn(`MIDI access was refused: ${error.name}: ${error.message}`);
                onPortsChange("denied", []);
                return;
            }
            access.addEventListener("statechange", () => onPortsChange("ready", listPorts()));
            onPortsChange("ready", listPorts());
        },
        select(portId) {
            if (portId === selectedId) {
                return;
            }
            silence();
            selectedId = portId;
            const port = currentPort();
            if (port !== null) {
                void open(port);
            }
        },
        reconnect() {
            const port = currentPort();
            if (port === null) {
                return;
            }
            silence();
            void port.close().then(() => open(port));
        },
        setChannel(nextChannel) {
            const clamped = Math.max(0, Math.min(MIDI_CHANNEL_COUNT - 1, Math.round(nextChannel)));
            if (clamped !== channel) {
                silence();
                channel = clamped;
            }
        },
        setOneNoteAtATime(enabled) {
            if (enabled !== oneNoteAtATime) {
                silence();
                oneNoteAtATime = enabled;
            }
        },
        playChord(strikes, startsInSeconds, velocity) {
            const leadSeconds = Math.max(MINIMUM_LEAD_SECONDS, startsInSeconds);
            const port = currentPort();
            if (port === null) {
                held = [];
                return leadSeconds;
            }
            const chordTime = environment.now() + leadSeconds * MILLISECONDS_PER_SECOND;
            const plan = planChord({ held, strikes, chordTime, velocity, channel, oneNoteAtATime });
            if (transmit(port, plan.messages)) {
                held = plan.held;
            }
            return leadSeconds;
        },
        playNote(note, startsInSeconds, velocity) {
            const port = currentPort();
            if (port === null || held.some((heldNote) => heldNote.note === note)) {
                return;
            }
            const onTime = environment.now() + Math.max(MINIMUM_LEAD_SECONDS, startsInSeconds) * MILLISECONDS_PER_SECOND;
            const offTime = onTime + SINGLE_NOTE_HOLD_SECONDS * MILLISECONDS_PER_SECOND;
            transmit(port, planSingleNote(note, onTime, offTime, velocity, channel));
        },
        releaseAll(delaySeconds) {
            const port = currentPort();
            if (port !== null) {
                const releaseTime = environment.now() + delaySeconds * MILLISECONDS_PER_SECOND;
                transmit(port, planRelease(held, releaseTime, channel));
            }
            held = [];
        },
        isActive() {
            return currentPort() !== null;
        },
    };
}
