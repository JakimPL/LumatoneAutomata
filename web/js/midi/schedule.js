// @ts-check

/** @typedef {import("../audio/engine.js").Strike} Strike */

/**
 * A note sent to a MIDI port that has not been ended yet.
 * @typedef {Object} HeldNote
 * @property {number} note
 * @property {number} onTime Time of its note-on, in milliseconds on the `performance.now()` clock.
 * @property {number} delayMilliseconds Time from the start of its chord to its note-on.
 */

/**
 * A MIDI message and the moment it is due, in milliseconds on the `performance.now()` clock.
 * @typedef {Object} TimedMessage
 * @property {number[]} data
 * @property {number} time
 */

/**
 * The messages that play a chord and the notes it leaves sounding.
 * @typedef {Object} ChordPlan
 * @property {TimedMessage[]} messages
 * @property {HeldNote[]} held
 */

/**
 * The messages that sound the note of a clicked key and the notes sounding after it.
 * @typedef {Object} ClickedNotePlan
 * @property {TimedMessage[]} messages
 * @property {HeldNote[]} held Notes of the chord that keep sounding.
 * @property {HeldNote} clicked The note of the clicked key, which sounds until it is ended.
 */

export const MIDI_CHANNEL_COUNT = 16;
const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL_CHANGE = 0xb0;
const ALL_NOTES_OFF = 123;
const LOWEST_VELOCITY = 1;
const HIGHEST_VELOCITY = 127;
const MILLISECONDS_PER_SECOND = 1000;
const RETRIGGER_GAP_MILLISECONDS = 1;
const STATUS_MASK = 0xf0;
const NOTE_ON_LENGTH = 3;

/**
 * @param {ArrayLike<number>} data A MIDI message.
 * @returns {number | null} The note a note-on strikes, or null for any other message, a note-on of velocity 0
 *   included, which ends its note.
 */
export function readStruckNote(data) {
    const struck = data.length >= NOTE_ON_LENGTH && (data[0] & STATUS_MASK) === NOTE_ON && data[2] > 0;
    return struck ? data[1] : null;
}

/**
 * @param {number} channel
 * @param {number} note
 * @param {number} velocity
 * @param {number} time
 * @returns {TimedMessage}
 */
function noteOn(channel, note, velocity, time) {
    return { data: [NOTE_ON | channel, note, velocity], time };
}

/**
 * @param {number} channel
 * @param {number} note
 * @param {number} time
 * @returns {TimedMessage}
 */
function noteOff(channel, note, time) {
    return { data: [NOTE_OFF | channel, note, 0], time };
}

/**
 * @param {number} onTime
 * @param {number} time
 * @returns {number} The requested end of a note, moved past its note-on when it would come first.
 */
function endAfter(onTime, time) {
    return Math.max(onTime + RETRIGGER_GAP_MILLISECONDS, time);
}

/**
 * @param {number} velocity
 * @returns {number} The velocity as a whole number a note-on accepts.
 */
function toNoteVelocity(velocity) {
    return Math.max(LOWEST_VELOCITY, Math.min(HIGHEST_VELOCITY, Math.round(velocity)));
}

/**
 * Plans a chord in which each note ends as the next one starts, so a
 * monophonic synthesizer plays every note in turn.
 * @param {HeldNote[]} held
 * @param {Strike[]} strikes
 * @param {number} chordTime
 * @param {number} velocity
 * @param {number} channel
 * @returns {ChordPlan}
 */
function planMonophonicChord(held, strikes, chordTime, velocity, channel) {
    const messages = held.map(({ note, onTime }) =>
        noteOff(channel, note, endAfter(onTime, chordTime - RETRIGGER_GAP_MILLISECONDS)),
    );
    /** @type {HeldNote | null} */
    let previous = null;
    for (const { note, delaySeconds } of strikes) {
        const delayMilliseconds = delaySeconds * MILLISECONDS_PER_SECOND;
        const onTime = chordTime + delayMilliseconds;
        if (previous !== null) {
            messages.push(noteOff(channel, previous.note, endAfter(previous.onTime, onTime - RETRIGGER_GAP_MILLISECONDS)));
        }
        messages.push(noteOn(channel, note, velocity, onTime));
        previous = { note, onTime, delayMilliseconds };
    }
    return { messages, held: previous === null ? [] : [previous] };
}

/**
 * Plans a chord whose notes stay on together. Notes of the previous chord end
 * in the order they were struck as the new chord unfolds; a note struck again
 * ends just before its new start.
 * @param {HeldNote[]} held
 * @param {Strike[]} strikes
 * @param {number} chordTime
 * @param {number} velocity
 * @param {number} channel
 * @returns {ChordPlan}
 */
function planPolyphonicChord(held, strikes, chordTime, velocity, channel) {
    /** @type {Map<number, number>} */
    const nextOnTimes = new Map();
    for (const { note, delaySeconds } of strikes) {
        const onTime = chordTime + delaySeconds * MILLISECONDS_PER_SECOND;
        nextOnTimes.set(note, Math.min(onTime, nextOnTimes.get(note) ?? onTime));
    }

    const messages = held.map(({ note, onTime, delayMilliseconds }) => {
        const unfoldTime = chordTime + delayMilliseconds;
        const retriggerTime = nextOnTimes.get(note);
        const offTime =
            retriggerTime === undefined ? unfoldTime : Math.min(unfoldTime, retriggerTime - RETRIGGER_GAP_MILLISECONDS);
        return noteOff(channel, note, endAfter(onTime, offTime));
    });

    /** @type {Map<number, HeldNote>} */
    const struck = new Map();
    for (const { note, delaySeconds } of strikes) {
        const delayMilliseconds = delaySeconds * MILLISECONDS_PER_SECOND;
        const onTime = chordTime + delayMilliseconds;
        const earlier = struck.get(note);
        if (earlier !== undefined) {
            messages.push(noteOff(channel, note, endAfter(earlier.onTime, onTime - RETRIGGER_GAP_MILLISECONDS)));
        }
        messages.push(noteOn(channel, note, velocity, onTime));
        struck.set(note, { note, onTime, delayMilliseconds });
    }
    return { messages, held: [...struck.values()] };
}

/**
 * Plans the messages that play a chord after the notes still held.
 * @param {Object} chord
 * @param {HeldNote[]} chord.held Notes of the previous chord.
 * @param {Strike[]} chord.strikes
 * @param {number} chord.chordTime Start of the chord, in milliseconds on the `performance.now()` clock.
 * @param {number} chord.velocity MIDI velocity of every note.
 * @param {number} chord.channel MIDI channel from 0 to 15.
 * @param {boolean} chord.oneNoteAtATime Whether each note ends as the next one starts.
 * @returns {ChordPlan}
 */
export function planChord({ held, strikes, chordTime, velocity, channel, oneNoteAtATime }) {
    const noteVelocity = toNoteVelocity(velocity);
    return oneNoteAtATime
        ? planMonophonicChord(held, strikes, chordTime, noteVelocity, channel)
        : planPolyphonicChord(held, strikes, chordTime, noteVelocity, channel);
}

/**
 * Plans the note of a clicked key. The note of the previous clicked key ends
 * as the new one starts, so clicked notes follow each other the way a
 * monophonic synthesizer expects them. A chord note of the same pitch ends as
 * well, so the note is struck afresh; one note at a time ends every chord note.
 * A note of the same pitch that starts later than requested moves the new
 * start past it.
 * @param {Object} click
 * @param {HeldNote[]} click.held Notes of the chord still sounding.
 * @param {HeldNote | null} click.clicked The note of the previous clicked key while it sounds.
 * @param {number} click.note
 * @param {number} click.onTime Requested start, in milliseconds on the `performance.now()` clock.
 * @param {number} click.velocity MIDI velocity of the note.
 * @param {number} click.channel MIDI channel from 0 to 15.
 * @param {boolean} click.oneNoteAtATime Whether every chord note ends as the clicked note starts.
 * @returns {ClickedNotePlan}
 */
export function planClickedNote({ held, clicked, note, onTime, velocity, channel, oneNoteAtATime }) {
    const endingChordNotes = oneNoteAtATime ? held : held.filter((heldNote) => heldNote.note === note);
    const ending = clicked === null ? endingChordNotes : [...endingChordNotes, clicked];
    const startTime = Math.max(
        onTime,
        ...ending
            .filter((endingNote) => endingNote.note === note)
            .map((endingNote) => endingNote.onTime + 2 * RETRIGGER_GAP_MILLISECONDS),
    );
    const messages = ending.map((endingNote) =>
        noteOff(channel, endingNote.note, endAfter(endingNote.onTime, startTime - RETRIGGER_GAP_MILLISECONDS)),
    );
    messages.push(noteOn(channel, note, toNoteVelocity(velocity), startTime));
    return {
        messages,
        held: held.filter((heldNote) => !endingChordNotes.includes(heldNote)),
        clicked: { note, onTime: startTime, delayMilliseconds: 0 },
    };
}

/**
 * Plans the end of every held note at the given time; a note that is still
 * waiting to start ends just after it starts.
 * @param {HeldNote[]} held
 * @param {number} releaseTime
 * @param {number} channel
 * @returns {TimedMessage[]}
 */
export function planRelease(held, releaseTime, channel) {
    return held.map(({ note, onTime }) => noteOff(channel, note, endAfter(onTime, releaseTime)));
}

/**
 * Plans silence on a channel: every held note ends now, or just after it
 * starts, and an All Notes Off follows the last start, so no note is left on.
 * @param {HeldNote[]} held
 * @param {number} now
 * @param {number} channel
 * @returns {TimedMessage[]}
 */
export function planSilence(held, now, channel) {
    const messages = planRelease(held, now, channel);
    const lastTime = Math.max(now, ...messages.map((message) => message.time));
    messages.push({ data: [CONTROL_CHANGE | channel, ALL_NOTES_OFF, 0], time: lastTime });
    return messages;
}

/**
 * Plans an All Notes Off on every channel, which ends notes a closed page may have left on.
 * @param {number} time
 * @returns {TimedMessage[]}
 */
export function planReset(time) {
    return Array.from({ length: MIDI_CHANNEL_COUNT }, (_, channel) => ({
        data: [CONTROL_CHANGE | channel, ALL_NOTES_OFF, 0],
        time,
    }));
}
