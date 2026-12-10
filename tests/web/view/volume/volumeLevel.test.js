import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readVolumeLevel } from "../../../../web/js/view/volume/volumeLevel.js";

describe("readVolumeLevel", () => {
    it("shows silence at no volume", () => {
        assert.equal(readVolumeLevel(0), "off");
    });

    it("shows a soft sound below half volume", () => {
        assert.equal(readVolumeLevel(0.01), "low");
        assert.equal(readVolumeLevel(0.49), "low");
    });

    it("shows a loud sound from half volume up", () => {
        assert.equal(readVolumeLevel(0.5), "high");
        assert.equal(readVolumeLevel(1), "high");
    });
});
