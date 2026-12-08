// @ts-check

const PITCH_CLASS_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PITCH_CLASS_COUNT = 12;
const LOWEST_MIDI_NOTE = 0;
const HIGHEST_MIDI_NOTE = 127;
const MIDI_OCTAVE_OFFSET = 1;

/**
 * @param {number} note
 * @returns {number} Pitch class from 0 (C) to 11 (B).
 */
export function getPitchClass(note) {
    return ((note % PITCH_CLASS_COUNT) + PITCH_CLASS_COUNT) % PITCH_CLASS_COUNT;
}

/**
 * @param {number} note
 * @returns {boolean} True when the note lies in the MIDI range.
 */
export function isPlayableNote(note) {
    return note >= LOWEST_MIDI_NOTE && note <= HIGHEST_MIDI_NOTE;
}

/**
 * Names a MIDI note in scientific pitch notation, where note 60 is C4.
 * @param {number} note
 * @returns {string}
 */
export function getNoteName(note) {
    const octave = Math.floor(note / PITCH_CLASS_COUNT) - MIDI_OCTAVE_OFFSET;
    return `${PITCH_CLASS_NAMES[getPitchClass(note)]}${octave}`;
}
