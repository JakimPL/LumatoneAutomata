// @ts-check

/**
 * Frequency modulation of the tone by a sine at a fixed ratio of its pitch,
 * fading out after the attack; it gives bells and glassy tones their
 * shimmering, out-of-tune overtones.
 * @typedef {Object} FrequencyModulation
 * @property {number} ratio Modulator frequency as a multiple of the note's frequency.
 * @property {number} index Peak depth, as a multiple of the modulator frequency.
 * @property {number} fallSeconds Time constant of the depth's fall after the attack.
 */

/**
 * A lowpass filter that opens at the attack and closes as the note rings,
 * tracking the pitch of the note.
 * @typedef {Object} FilterSweep
 * @property {number} openRatio Cutoff at the attack, as a multiple of the note's frequency.
 * @property {number} closedRatio Cutoff the filter settles to, as a multiple of the note's frequency.
 * @property {number} fallSeconds Time constant of the cutoff's fall from open to closed.
 * @property {number} resonance Quality factor of the filter.
 */

/**
 * How loud a note is over time: a short rise, then a fall to silence that is
 * longest for the lowest notes.
 * @typedef {Object} AmplitudeShape
 * @property {number} attackSeconds
 * @property {number} longestDecaySeconds Decay of the lowest note.
 * @property {number} shortestDecaySeconds Decay of the highest notes.
 * @property {number} decayLossPerSemitone Seconds of decay each semitone above the lowest note takes away.
 */

/**
 * The description of one synthesized sound.
 * @typedef {Object} SynthPatch
 * @property {readonly number[]} harmonics Level of each harmonic, the fundamental at index 1.
 * @property {readonly number[]} unisonCents Detune of each oscillator; several oscillators make a fuller tone.
 * @property {FrequencyModulation | null} modulation
 * @property {FilterSweep} filter
 * @property {AmplitudeShape} amplitude
 * @property {number} gain Loudness of the patch next to the others.
 * @property {number} space Share of the sound sent to the room reverb, from 0 to 1.
 */

export const LOWEST_DECAY_NOTE = 21;
export const HIGHEST_FILTER_FREQUENCY = 14000;
const CONCERT_PITCH = 440;
const CONCERT_PITCH_NOTE = 69;
const SEMITONES_PER_OCTAVE = 12;

/**
 * @param {number} note MIDI note.
 * @returns {number} Frequency in hertz in equal temperament.
 */
export function noteFrequency(note) {
    return CONCERT_PITCH * 2 ** ((note - CONCERT_PITCH_NOTE) / SEMITONES_PER_OCTAVE);
}

/**
 * @param {AmplitudeShape} amplitude
 * @param {number} note MIDI note.
 * @returns {number} Seconds a note takes to fade, shrinking toward the top of the keyboard.
 */
export function readDecaySeconds(amplitude, note) {
    const decay = amplitude.longestDecaySeconds - (note - LOWEST_DECAY_NOTE) * amplitude.decayLossPerSemitone;
    return Math.max(amplitude.shortestDecaySeconds, Math.min(amplitude.longestDecaySeconds, decay));
}

/**
 * @param {number} count Number of harmonics.
 * @returns {number[]} The harmonics of a sawtooth wave: every harmonic, falling with its number.
 */
export function sawtoothHarmonics(count) {
    return [0, ...Array.from({ length: count }, (_, index) => 1 / (index + 1))];
}

/**
 * @param {number} count Number of harmonics, odd and even together.
 * @returns {number[]} The harmonics of a square wave: odd harmonics only, falling with their number.
 */
export function squareHarmonics(count) {
    return [0, ...Array.from({ length: count }, (_, index) => ((index + 1) % 2 === 1 ? 1 / (index + 1) : 0))];
}
