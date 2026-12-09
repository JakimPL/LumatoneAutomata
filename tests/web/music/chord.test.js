import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { arrangeChord, mergeUnisons } from "../../../web/js/music/chord.js";

const POSITIONS_X = Float64Array.from([2, 0, 1, 3]);
const POSITIONS_Y = Float64Array.from([0, 0, 0, 0]);
const NOTES = Int16Array.from([62, 60, 61, 200]);

describe("arrangeChord", () => {
    const cells = Uint8Array.from([1, 1, 1, 1]);

    it("orders the lit keys from left to right and leaves out unplayable notes", () => {
        const keys = arrangeChord(cells, NOTES, POSITIONS_X, POSITIONS_Y, 0);
        assert.deepEqual(keys.map((key) => key.cell), [1, 2, 0]);
    });

    it("sounds every key together with a span of zero", () => {
        const keys = arrangeChord(cells, NOTES, POSITIONS_X, POSITIONS_Y, 0);
        assert.deepEqual(keys.map((key) => key.delaySeconds), [0, 0, 0]);
    });

    it("spreads the keys evenly over the span", () => {
        const keys = arrangeChord(cells, NOTES, POSITIONS_X, POSITIONS_Y, 0.9);
        assert.deepEqual(keys.map((key) => key.delaySeconds), [0, 0.3, 0.6]);
    });
});

describe("mergeUnisons", () => {
    it("keeps one key per note and moment", () => {
        const keys = [
            { cell: 0, note: 60, delaySeconds: 0 },
            { cell: 1, note: 60, delaySeconds: 0 },
            { cell: 2, note: 60, delaySeconds: 0.5 },
            { cell: 3, note: 64, delaySeconds: 0 },
        ];
        assert.deepEqual(mergeUnisons(keys).map((key) => key.cell), [0, 2, 3]);
    });
});
