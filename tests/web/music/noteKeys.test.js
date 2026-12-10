import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findKeysOfNote, isEveryKeyLit } from "../../../web/js/music/noteKeys.js";

const NOTE_VALUES = Int16Array.from([60, 62, 60, 64, 60]);

describe("findKeysOfNote", () => {
    it("finds every key of the note", () => {
        assert.deepEqual(findKeysOfNote(NOTE_VALUES, 60), [0, 2, 4]);
    });

    it("finds no key for a note the keyboard lacks", () => {
        assert.deepEqual(findKeysOfNote(NOTE_VALUES, 61), []);
    });
});

describe("isEveryKeyLit", () => {
    const keys = [0, 2, 4];

    it("tells that none of the keys is lit", () => {
        assert.equal(isEveryKeyLit(Uint8Array.from([0, 1, 0, 1, 0]), keys), false);
    });

    it("tells that some of the keys are lit", () => {
        assert.equal(isEveryKeyLit(Uint8Array.from([1, 0, 0, 0, 1]), keys), false);
    });

    it("tells that every key is lit", () => {
        assert.equal(isEveryKeyLit(Uint8Array.from([1, 0, 1, 0, 1]), keys), true);
    });
});
