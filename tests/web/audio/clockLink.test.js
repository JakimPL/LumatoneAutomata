import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { createClockLink } from "../../../web/js/audio/clockLink.js";

describe("Clock link scenario", () => {
    let pageSeconds = 0;
    mock.method(performance, "now", () => pageSeconds * 1000);
    const context = /** @type {BaseAudioContext} */ (/** @type {unknown} */ ({ currentTime: 5 }));
    const clock = createClockLink(context);

    it("maps the page time onto the audio clock", () => {
        assert.equal(clock.toAudioTime(0.5), 5.5);
    });

    it("ignores a reading that lags behind by less than one clock step", () => {
        pageSeconds = 1;
        Object.assign(context, { currentTime: 5.98 });
        assert.ok(Math.abs(clock.toAudioTime(0) - 6) < 0.001);
    });

    it("follows a reading that runs ahead", () => {
        pageSeconds = 2;
        Object.assign(context, { currentTime: 7.05 });
        assert.equal(clock.toAudioTime(0), 7.05);
    });

    it("adopts a reading that falls far behind", () => {
        pageSeconds = 3;
        Object.assign(context, { currentTime: 7.5 });
        assert.equal(clock.toAudioTime(0), 7.5);
    });
});
