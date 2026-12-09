import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    DataFormatError,
    readChoice,
    readInteger,
    readList,
    readNumber,
    readObject,
    readString,
} from "../../../web/js/validation/readers.js";

describe("readers", () => {
    it("pass valid values through", () => {
        assert.deepEqual(readObject({ key: 1 }, "value"), { key: 1 });
        assert.equal(readString("text", "value"), "text");
        assert.equal(readNumber(0.5, "value", 0, 1), 0.5);
        assert.equal(readInteger(3, "value", 0, 5), 3);
        assert.deepEqual(readList([1], "value"), [1]);
        assert.equal(readChoice("b", "value", ["a", "b"]), "b");
    });

    it("reject values of another shape", () => {
        assert.throws(() => readObject([], "value"), DataFormatError);
        assert.throws(() => readString("", "value"), DataFormatError);
        assert.throws(() => readNumber(2, "value", 0, 1), DataFormatError);
        assert.throws(() => readInteger(1.5, "value", 0, 5), DataFormatError);
        assert.throws(() => readList([], "value"), DataFormatError);
        assert.throws(() => readChoice("c", "value", ["a", "b"]), DataFormatError);
    });

    it("name the offending value in the message", () => {
        assert.throws(() => readInteger("3", "tempo", 0, 5), /tempo/);
    });
});
