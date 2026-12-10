import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    INSTRUMENTS,
    INSTRUMENT_FAMILIES,
    INSTRUMENT_IDS,
    getInstrument,
    isInstrumentId,
} from "../../../web/js/audio/instruments.js";
import { MESSAGES } from "../../../web/js/messages.js";

describe("instrument catalog", () => {
    it("gives every instrument its own id", () => {
        assert.equal(new Set(INSTRUMENT_IDS).size, INSTRUMENTS.length);
    });

    it("names every instrument with a message", () => {
        for (const instrument of INSTRUMENTS) {
            assert.ok(instrument.name in MESSAGES, instrument.id);
        }
    });

    it("places every instrument in a listed family", () => {
        for (const instrument of INSTRUMENTS) {
            assert.ok(INSTRUMENT_FAMILIES.includes(instrument.family), instrument.id);
        }
    });
});

describe("getInstrument", () => {
    it("finds an instrument by its id", () => {
        const [first] = INSTRUMENTS;
        assert.equal(getInstrument(first.id), first);
    });

    it("rejects an unknown id", () => {
        assert.throws(() => getInstrument(/** @type {never} */ ("theremin")), RangeError);
    });
});

describe("isInstrumentId", () => {
    it("tells catalog ids from other values", () => {
        assert.equal(isInstrumentId(INSTRUMENT_IDS[0]), true);
        assert.equal(isInstrumentId("theremin"), false);
        assert.equal(isInstrumentId(null), false);
    });
});
