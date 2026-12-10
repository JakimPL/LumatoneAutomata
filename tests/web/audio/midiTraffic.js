/** @typedef {import("../../../web/js/audio/midiSchedule.js").TimedMessage} TimedMessage */

const STATUS_MASK = 0xf0;
const CHANNEL_MASK = 0x0f;
const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL_CHANGE = 0xb0;
const ALL_NOTES_OFF = 123;

/**
 * @param {TimedMessage[]} messages
 * @returns {TimedMessage[]} The messages in the order they are due; messages due together keep their order.
 */
function sortByTime(messages) {
    return [...messages].sort((first, second) => first.time - second.time);
}

/**
 * @param {TimedMessage} message
 * @returns {string} The message in words, such as "on 60 at 1000".
 */
function describeMessage({ data, time }) {
    const kind = data[0] & STATUS_MASK;
    if (kind === NOTE_ON) {
        return `on ${data[1]} at ${time}`;
    }
    if (kind === NOTE_OFF) {
        return `off ${data[1]} at ${time}`;
    }
    if (kind === CONTROL_CHANGE && data[1] === ALL_NOTES_OFF) {
        return `all off at ${time}`;
    }
    throw new Error(`Unexpected MIDI message: ${data.join(" ")}`);
}

/**
 * @param {TimedMessage[]} messages
 * @returns {string[]} The messages in words, in the order they are due and alphabetically among those due together.
 */
export function describeMessages(messages) {
    return messages
        .map((message) => ({ time: message.time, text: describeMessage(message) }))
        .sort((first, second) => first.time - second.time || first.text.localeCompare(second.text))
        .map(({ text }) => text);
}

/**
 * @param {TimedMessage[]} messages
 * @returns {Set<number>} The channels the messages are sent on.
 */
export function readChannels(messages) {
    return new Set(messages.map(({ data }) => data[0] & CHANNEL_MASK));
}

/**
 * @param {TimedMessage[]} messages
 * @returns {number[]} The velocity of every note-on, in the order they are due.
 */
export function readVelocities(messages) {
    return sortByTime(messages)
        .filter(({ data }) => (data[0] & STATUS_MASK) === NOTE_ON)
        .map(({ data }) => data[2]);
}

/**
 * Plays the messages through in the order they are due, as a synthesizer receives them.
 * @param {TimedMessage[]} messages
 * @returns {string[]} The notes left on afterwards, as "channel:note".
 */
export function findSoundingNotes(messages) {
    /** @type {Set<string>} */
    const sounding = new Set();
    for (const { data } of sortByTime(messages)) {
        const kind = data[0] & STATUS_MASK;
        const channel = data[0] & CHANNEL_MASK;
        if (kind === NOTE_ON && data[2] > 0) {
            sounding.add(`${channel}:${data[1]}`);
        } else if (kind === NOTE_OFF || kind === NOTE_ON) {
            sounding.delete(`${channel}:${data[1]}`);
        } else if (kind === CONTROL_CHANGE && data[1] === ALL_NOTES_OFF) {
            [...sounding].filter((key) => key.startsWith(`${channel}:`)).forEach((key) => sounding.delete(key));
        }
    }
    return [...sounding];
}
