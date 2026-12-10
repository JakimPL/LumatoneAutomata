// @ts-check

import { isPortFailure } from "./connection.js";
import {
    MIDI_CHANNEL_COUNT,
    planChord,
    planClickedNote,
    planRelease,
    planReset,
    planSilence,
    readStruckNote,
} from "./schedule.js";

/** @typedef {import("../audio/engine.js").Strike} Strike */
/** @typedef {import("./connection.js").MidiConnection} MidiConnection */
/** @typedef {import("./echoLog.js").EchoLog} EchoLog */
/** @typedef {import("./schedule.js").HeldNote} HeldNote */
/** @typedef {import("./schedule.js").TimedMessage} TimedMessage */

/**
 * @typedef {Object} MidiOutput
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
 *   Sounds the note of a clicked key the given time from now for a short while. It ends the note of the previous
 *   clicked key and a chord note of the same pitch as it starts; with one note at a time it ends every chord note.
 * @property {(delaySeconds: number) => void} releaseAll Ends every held note the given time from now.
 * @property {() => boolean} isActive Tells whether a port is selected and connected.
 */

/**
 * The clock MIDI timestamps use, with timers on it.
 * @typedef {Object} MidiClock
 * @property {() => number} now Current time in milliseconds on the `performance.now()` clock.
 * @property {(callback: () => void, milliseconds: number) => number} setTimer
 *   Runs the callback once after the given time and returns the timer's number.
 * @property {(timer: number) => void} clearTimer Stops a timer that has not run yet.
 */

/**
 * The note of the clicked key that sounds at the moment, with the timer that ends it.
 * @typedef {Object} ClickedNote
 * @property {HeldNote} note
 * @property {number} timer
 */

const MILLISECONDS_PER_SECOND = 1000;
const MINIMUM_LEAD_SECONDS = 0.01;
const CLICKED_NOTE_HOLD_SECONDS = 0.6;

/**
 * @returns {MidiClock} The browser's clock and timers.
 */
export function readBrowserMidiClock() {
    return {
        now: () => performance.now(),
        setTimer: (callback, milliseconds) => window.setTimeout(callback, milliseconds),
        clearTimer: (timer) => window.clearTimeout(timer),
    };
}

/**
 * Sends the automaton's notes to a MIDI port, such as a hardware synthesizer,
 * a software instrument or a virtual cable into a DAW. Notes are timestamped,
 * so the rhythm stays even however busy the page is.
 * @param {Object} dependencies
 * @param {Pick<MidiConnection, "findOutput">} dependencies.connection
 * @param {MidiClock} dependencies.clock
 * @param {EchoLog} dependencies.echoLog Receives every note-on sent.
 * @param {(portId: string) => void} dependencies.onPortFailure
 *   Called when the selected port cannot be opened or written to, for example because another program holds it.
 * @returns {MidiOutput}
 */
export function createMidiOutput({ connection, clock, echoLog, onPortFailure }) {
    /** @type {string | null} */
    let selectedId = null;
    let channel = 0;
    let oneNoteAtATime = false;
    /** @type {HeldNote[]} */
    let held = [];
    /** @type {ClickedNote | null} */
    let clicked = null;

    /**
     * @returns {MIDIOutput | null}
     */
    function currentPort() {
        return selectedId === null ? null : connection.findOutput(selectedId);
    }

    /**
     * Stops the timer of the clicked note and hands the note over to the caller, which ends it.
     * @returns {HeldNote[]} The note of the clicked key while it sounds, or no note.
     */
    function takeClickedNote() {
        if (clicked === null) {
            return [];
        }
        clock.clearTimer(clicked.timer);
        const { note } = clicked;
        clicked = null;
        return [note];
    }

    /**
     * Ends the note of the clicked key once it has sounded for a while.
     * @returns {void}
     */
    function endClickedNote() {
        const notes = takeClickedNote();
        const port = currentPort();
        if (port !== null) {
            transmit(port, planRelease(notes, clock.now(), channel));
        }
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
        takeClickedNote();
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
        const sentTime = clock.now();
        for (const { data, time } of messages) {
            const note = readStruckNote(data);
            if (note !== null) {
                echoLog.recordSent(note, sentTime, time);
            }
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
        transmit(port, planReset(clock.now()));
    }

    /**
     * Ends the held notes on the current port and silences the channel.
     * @returns {void}
     */
    function silence() {
        const sounding = [...held, ...takeClickedNote()];
        held = [];
        const port = currentPort();
        if (port !== null) {
            transmit(port, planSilence(sounding, clock.now(), channel));
        }
    }

    return {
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
            const sounding = [...held, ...takeClickedNote()];
            held = [];
            const port = currentPort();
            if (port === null) {
                return leadSeconds;
            }
            const chordTime = clock.now() + leadSeconds * MILLISECONDS_PER_SECOND;
            const plan = planChord({ held: sounding, strikes, chordTime, velocity, channel, oneNoteAtATime });
            if (transmit(port, plan.messages)) {
                held = plan.held;
            }
            return leadSeconds;
        },
        playNote(note, startsInSeconds, velocity) {
            const port = currentPort();
            if (port === null) {
                return;
            }
            const [previous = null] = takeClickedNote();
            const onTime = clock.now() + Math.max(MINIMUM_LEAD_SECONDS, startsInSeconds) * MILLISECONDS_PER_SECOND;
            const plan = planClickedNote({ held, clicked: previous, note, onTime, velocity, channel, oneNoteAtATime });
            if (!transmit(port, plan.messages)) {
                return;
            }
            held = plan.held;
            const endTime = plan.clicked.onTime + CLICKED_NOTE_HOLD_SECONDS * MILLISECONDS_PER_SECOND;
            clicked = { note: plan.clicked, timer: clock.setTimer(endClickedNote, endTime - clock.now()) };
        },
        releaseAll(delaySeconds) {
            const sounding = [...held, ...takeClickedNote()];
            held = [];
            const port = currentPort();
            if (port !== null) {
                const releaseTime = clock.now() + delaySeconds * MILLISECONDS_PER_SECOND;
                transmit(port, planRelease(sounding, releaseTime, channel));
            }
        },
        isActive() {
            return currentPort() !== null;
        },
    };
}
