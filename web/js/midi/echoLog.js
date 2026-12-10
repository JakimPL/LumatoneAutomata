// @ts-check

/**
 * Remembers the notes the page sends to its MIDI output, so the MIDI input
 * can tell them apart from notes a person plays when a loopback, such as a
 * virtual cable, brings them back.
 * @typedef {Object} EchoLog
 * @property {(note: number, sentTime: number, dueTime: number) => void} recordSent
 *   Notes a note-on handed to the port at the sent time, to sound at the due time.
 * @property {(note: number, time: number) => boolean} takeEcho
 *   Tells whether a note-on that arrived at the given time is a sent note coming back, and forgets that note.
 */

/**
 * @typedef {Object} SentNote
 * @property {number} note
 * @property {number} sentTime
 * @property {number} dueTime
 */

const ECHO_DELAY_MILLISECONDS = 50;
const MEMORY_MILLISECONDS = 5000;

/**
 * Creates the log. All times are in milliseconds on the `performance.now()`
 * clock. A sent note comes back between the moment the page hands it to the
 * port, for ports that send at once, and shortly after the moment it is due.
 * @returns {EchoLog}
 */
export function createEchoLog() {
    /** @type {SentNote[]} */
    let sent = [];

    return {
        recordSent(note, sentTime, dueTime) {
            sent = sent.filter((entry) => entry.dueTime >= sentTime - MEMORY_MILLISECONDS);
            sent.push({ note, sentTime, dueTime });
        },
        takeEcho(note, time) {
            const echo = sent.find(
                (entry) =>
                    entry.note === note && entry.sentTime <= time && time <= entry.dueTime + ECHO_DELAY_MILLISECONDS,
            );
            if (echo === undefined) {
                return false;
            }
            sent = sent.filter((entry) => entry !== echo);
            return true;
        },
    };
}
