import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseConfig } from "../../../web/js/config/loader.js";
import { DataFormatError } from "../../../web/js/validation/readers.js";
import { readRawConfig } from "../fixtures.js";

describe("parseConfig", () => {
    it("accepts a complete configuration", () => {
        const config = parseConfig(readRawConfig());
        assert.equal(config.activeKeyField, "small");
        assert.deepEqual(config.keyFields.small.coefficients, [1, -1]);
    });

    const invalidChanges = {
        "an active key field missing from the list": { activeKeyField: "large" },
        "a color in another notation": { pitchClassColors: Array.from({ length: 12 }, () => "red") },
        "too few colors": { pitchClassColors: Array.from({ length: 11 }, () => "#a0b0c0") },
        "a fractional scale step": { intervals: [2, 1.5] },
        "an unknown start pattern": { startPattern: "full" },
        "a tempo far outside the playable range": { tempo: 100000 },
        "an unknown instrument": { instrument: "theremin" },
        "a samples folder without a closing slash": { samplesDirectory: "samples" },
    };
    for (const [description, change] of Object.entries(invalidChanges)) {
        it(`rejects ${description}`, () => {
            assert.throws(() => parseConfig({ ...readRawConfig(), ...change }), DataFormatError);
        });
    }
});
