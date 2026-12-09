import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeNoteValues } from "../../../web/js/music/layout.js";

const ROW = [0, 1, 2, 3, 4].map((column) => ({ row: 0, column }));

describe("computeNoteValues", () => {
    it("puts the middle scale degree on the center note", () => {
        const notes = computeNoteValues(ROW, [2], [1, 0], 60);
        assert.equal(notes[2], 60);
    });

    it("climbs through the interval cycle along a row", () => {
        const notes = computeNoteValues(ROW, [2, 1], [1, 0], 60);
        const steps = Array.from(notes.slice(1), (note, index) => note - notes[index]);
        assert.deepEqual(steps, [1, 2, 1, 2]);
    });

    it("counts several scale steps per column when the coefficient says so", () => {
        const notes = computeNoteValues(ROW, [2], [2, 0], 60);
        assert.equal(notes[1] - notes[0], 4);
    });
});
