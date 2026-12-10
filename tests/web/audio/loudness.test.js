import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { chordNoteLevel, chordNoteVelocity } from "../../../web/js/audio/loudness.js";

const NOTE_COUNTS = [1, 2, 4, 8, 28, 280];

describe("chordNoteLevel", () => {
    it("softens each note as the chord grows", () => {
        const levels = NOTE_COUNTS.map(chordNoteLevel);
        levels.slice(1).forEach((level, index) => assert.ok(level < levels[index]));
    });

    it("lets the combined power of a chord grow with its size", () => {
        const powers = NOTE_COUNTS.map((count) => count * chordNoteLevel(count) ** 2);
        powers.slice(1).forEach((power, index) => assert.ok(power > powers[index]));
    });

    it("keeps the combined amplitude of a chord below the plain sum of its notes", () => {
        NOTE_COUNTS.slice(1).forEach((count) => {
            assert.ok(count * chordNoteLevel(count) < count * chordNoteLevel(1));
        });
    });
});

describe("chordNoteVelocity", () => {
    it("softens each note as the chord grows", () => {
        const velocities = NOTE_COUNTS.map(chordNoteVelocity);
        velocities.slice(1).forEach((velocity, index) => assert.ok(velocity < velocities[index]));
    });

    it("gives whole velocities a note-on accepts, however large the chord", () => {
        [...NOTE_COUNTS, 100000].map(chordNoteVelocity).forEach((velocity) => {
            assert.ok(Number.isInteger(velocity) && velocity >= 1 && velocity <= 127);
        });
    });
});
