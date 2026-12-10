import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createEchoLog } from "../../../web/js/midi/echoLog.js";

describe("Telling echoes apart scenario", () => {
    const echoLog = createEchoLog();

    it("knows nothing before a note is sent", () => {
        assert.equal(echoLog.takeEcho(60, 1000), false);
    });

    it("takes a sent note that comes back shortly after it is due", () => {
        echoLog.recordSent(60, 1000, 1100);
        assert.equal(echoLog.takeEcho(60, 1103), true);
    });

    it("takes each sent note back once", () => {
        assert.equal(echoLog.takeEcho(60, 1103), false);
    });

    it("takes a sent note that a port passes on at once, ahead of its due time", () => {
        echoLog.recordSent(62, 2000, 2400);
        assert.equal(echoLog.takeEcho(62, 2001), true);
    });

    it("leaves another note alone", () => {
        echoLog.recordSent(64, 3000, 3000);
        assert.equal(echoLog.takeEcho(65, 3002), false);
    });

    it("leaves the same note alone long after it sounded", () => {
        assert.equal(echoLog.takeEcho(64, 3500), false);
    });

    it("leaves the same note alone before it was sent", () => {
        echoLog.recordSent(67, 4000, 4010);
        assert.equal(echoLog.takeEcho(67, 3990), false);
    });

    it("forgets notes sent long ago", () => {
        echoLog.recordSent(69, 20000, 20000);
        assert.equal(echoLog.takeEcho(67, 4010), false);
    });
});
