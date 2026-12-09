import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getNoteName, getPitchClass, isPlayableNote } from "../../../web/js/music/noteNames.js";

describe("getNoteName", () => {
    it("names notes in scientific pitch notation", () => {
        assert.equal(getNoteName(60), "C4");
        assert.equal(getNoteName(69), "A4");
        assert.equal(getNoteName(23), "B0");
    });
});

describe("getPitchClass", () => {
    it("wraps below zero", () => {
        assert.equal(getPitchClass(-1), 11);
    });
});

describe("isPlayableNote", () => {
    it("accepts the MIDI range only", () => {
        assert.equal(isPlayableNote(0), true);
        assert.equal(isPlayableNote(127), true);
        assert.equal(isPlayableNote(-1), false);
        assert.equal(isPlayableNote(128), false);
    });
});
