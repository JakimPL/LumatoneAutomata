import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createMidiConnection } from "../../../web/js/midi/connection.js";
import { createEchoLog } from "../../../web/js/midi/echoLog.js";
import { createMidiOutput } from "../../../web/js/midi/output.js";
import { MIDI_CHANNEL_COUNT } from "../../../web/js/midi/schedule.js";
import {
    createFakeMidiAccess,
    createFakeMidiPort,
    createGrantingEnvironment,
    createManualMidiClock,
    createManualTimers,
    createMidiReports,
    settle,
} from "./fakeMidiAccess.js";
import { describeMessages, findSoundingNotes, readChannels, readVelocities } from "./midiTraffic.js";

/** @typedef {import("./fakeMidiAccess.js").FakeMidiPort} FakeMidiPort */

const LEAD_SECONDS = 0.125;
const CLICK_LEAD_SECONDS = 0.02;
const VELOCITY = 80;
const CHORD = [
    { note: 60, delaySeconds: 0 },
    { note: 64, delaySeconds: 0 },
];
const ARPEGGIO = [
    { note: 60, delaySeconds: 0 },
    { note: 64, delaySeconds: 0.25 },
    { note: 67, delaySeconds: 0.5 },
];

/**
 * A synthesizer and a virtual cable, offered on a granting secure page, with a MIDI output on a clock the test
 * moves by hand.
 */
function openStudio() {
    const synthesizer = createFakeMidiPort("synthesizer", "Synthesizer");
    const cable = createFakeMidiPort("cable", "Virtual cable");
    const access = createFakeMidiAccess([synthesizer, cable], []);
    const clock = { milliseconds: 1000 };
    const timers = createManualTimers(clock);
    const reports = createMidiReports();
    const echoLog = createEchoLog();
    const connection = createMidiConnection({
        environment: createGrantingEnvironment(access),
        onPortsChange: (status, ports) => reports.portChanges.push({ status, ports }),
    });
    const output = createMidiOutput({
        connection,
        clock: createManualMidiClock(clock, timers),
        echoLog,
        onPortFailure: (portId) => reports.failedPorts.push(portId),
    });
    return { synthesizer, cable, access, clock, timers, echoLog, connection, output, reports };
}

/**
 * The studio with the synthesizer chosen and its opening messages cleared.
 */
async function openStudioOnSynthesizer() {
    const studio = openStudio();
    await studio.connection.connect();
    studio.output.select("synthesizer");
    await settle();
    studio.synthesizer.sent.length = 0;
    return studio;
}

/**
 * @param {FakeMidiPort} port
 * @returns {string[]} The messages sent since the last call, in words, and forgets them.
 */
function takeSent(port) {
    const text = describeMessages(port.sent);
    port.sent.length = 0;
    return text;
}

before(() => {
    mock.method(console, "warn", () => {});
});

describe("Playing on a synthesizer scenario", () => {
    const { synthesizer, cable, clock, timers, connection, output, reports } = openStudio();

    it("opens the chosen port and ends notes an earlier visit left on", async () => {
        await connection.connect();
        output.select("synthesizer");
        await settle();
        assert.deepEqual(synthesizer.lifecycle, ["open"]);
        assert.equal(readChannels(synthesizer.sent).size, MIDI_CHANNEL_COUNT);
        assert.ok(takeSent(synthesizer).every((text) => text === "all off at 1000"));
        assert.equal(output.isActive(), true);
    });

    it("plays a chord the given time from now", () => {
        const startsInSeconds = output.playChord(CHORD, LEAD_SECONDS, VELOCITY);
        assert.equal(startsInSeconds, LEAD_SECONDS);
        assert.deepEqual(readVelocities(synthesizer.sent), [VELOCITY, VELOCITY]);
        assert.deepEqual(takeSent(synthesizer), ["on 60 at 1125", "on 64 at 1125"]);
    });

    it("starts a chord due now after a short lead, and tells that lead", () => {
        clock.milliseconds = 2000;
        const startsInSeconds = output.playChord(CHORD, 0, VELOCITY);
        assert.ok(startsInSeconds > 0);
        const start = 2000 + startsInSeconds * 1000;
        assert.deepEqual(takeSent(synthesizer), [
            `off 60 at ${start - 1}`,
            `off 64 at ${start - 1}`,
            `on 60 at ${start}`,
            `on 64 at ${start}`,
        ]);
    });

    it("strikes again a note a chord holds when its key is clicked", () => {
        output.playNote(60, LEAD_SECONDS, VELOCITY);
        assert.deepEqual(takeSent(synthesizer), ["off 60 at 2124", "on 60 at 2125"]);
    });

    it("ends a clicked key's note after a while", () => {
        timers.advanceTo(3000);
        assert.deepEqual(takeSent(synthesizer), ["off 60 at 2725"]);
    });

    it("ends held notes at the requested time", () => {
        output.releaseAll(1);
        assert.deepEqual(takeSent(synthesizer), ["off 64 at 4000"]);
    });

    it("leaves no note on after a channel change in the middle of an arpeggio", () => {
        output.playChord(ARPEGGIO, LEAD_SECONDS, VELOCITY);
        output.setChannel(5);
        assert.deepEqual(findSoundingNotes(synthesizer.sent), []);
        synthesizer.sent.length = 0;
    });

    it("plays on the new channel", () => {
        output.playChord(CHORD, LEAD_SECONDS, VELOCITY);
        assert.deepEqual(readChannels(synthesizer.sent), new Set([5]));
    });

    it("leaves no note on after switching to one note at a time", () => {
        output.playChord(ARPEGGIO, LEAD_SECONDS, VELOCITY);
        output.setOneNoteAtATime(true);
        assert.deepEqual(findSoundingNotes(synthesizer.sent), []);
    });

    it("leaves no note on after moving to another port", async () => {
        output.playChord(ARPEGGIO, LEAD_SECONDS, VELOCITY);
        output.select("cable");
        await settle();
        assert.deepEqual(findSoundingNotes(synthesizer.sent), []);
        assert.deepEqual(cable.lifecycle, ["open"]);
    });

    it("stays silent while the chosen port is unplugged", () => {
        cable.state = "disconnected";
        cable.sent.length = 0;
        assert.equal(output.isActive(), false);
        assert.equal(output.playChord(CHORD, LEAD_SECONDS, VELOCITY), LEAD_SECONDS);
        assert.deepEqual(cable.sent, []);
        cable.state = "connected";
    });
});

describe("Clicking keys one after another scenario", () => {
    /** @type {Awaited<ReturnType<typeof openStudioOnSynthesizer>>} */
    let studio;

    before(async () => {
        studio = await openStudioOnSynthesizer();
    });

    it("ends each clicked note as the next one starts, a repeated pitch included", () => {
        const { output, timers, synthesizer } = studio;
        output.playNote(64, CLICK_LEAD_SECONDS, VELOCITY);
        timers.advanceTo(1250);
        output.playNote(59, CLICK_LEAD_SECONDS, VELOCITY);
        timers.advanceTo(1500);
        output.playNote(64, CLICK_LEAD_SECONDS, VELOCITY);
        assert.deepEqual(takeSent(synthesizer), [
            "on 64 at 1020",
            "off 64 at 1269",
            "on 59 at 1270",
            "off 59 at 1519",
            "on 64 at 1520",
        ]);
    });

    it("ends the last clicked note after a while", () => {
        studio.timers.advanceTo(3000);
        assert.deepEqual(takeSent(studio.synthesizer), ["off 64 at 2120"]);
        assert.equal(studio.timers.countPending(), 0);
    });

    it("ends a clicked note as a chord starts", () => {
        const { output, timers, synthesizer } = studio;
        output.playNote(62, CLICK_LEAD_SECONDS, VELOCITY);
        output.playChord(CHORD, LEAD_SECONDS, VELOCITY);
        assert.deepEqual(takeSent(synthesizer), ["on 62 at 3020", "off 62 at 3125", "on 60 at 3125", "on 64 at 3125"]);
        assert.equal(timers.countPending(), 0);
    });

    it("ends every chord note as a clicked note starts, one note at a time", () => {
        const { output, timers, synthesizer } = studio;
        output.setOneNoteAtATime(true);
        output.playChord(ARPEGGIO, LEAD_SECONDS, VELOCITY);
        synthesizer.sent.length = 0;
        timers.advanceTo(4000);
        output.playNote(62, CLICK_LEAD_SECONDS, VELOCITY);
        assert.deepEqual(takeSent(synthesizer), ["off 67 at 4019", "on 62 at 4020"]);
    });

    it("ends a clicked note on release", () => {
        studio.output.releaseAll(0);
        assert.deepEqual(takeSent(studio.synthesizer), ["off 62 at 4021"]);
        assert.equal(studio.timers.countPending(), 0);
    });
});

describe("Telling the notes sent apart from notes played scenario", () => {
    /** @type {Awaited<ReturnType<typeof openStudioOnSynthesizer>>} */
    let studio;

    before(async () => {
        studio = await openStudioOnSynthesizer();
    });

    it("notes every note-on sent in the echo log", () => {
        studio.output.playChord(CHORD, LEAD_SECONDS, VELOCITY);
        assert.equal(studio.echoLog.takeEcho(60, 1125), true);
        assert.equal(studio.echoLog.takeEcho(64, 1125), true);
    });

    it("leaves note-offs and other notes out of the echo log", () => {
        studio.output.releaseAll(0);
        assert.equal(studio.echoLog.takeEcho(60, 1125), false);
        assert.equal(studio.echoLog.takeEcho(62, 1125), false);
    });
});

describe("Reconnecting a plugged back device scenario", () => {
    const { synthesizer, connection, output } = openStudio();

    it("does nothing before a port is chosen", () => {
        output.reconnect();
        assert.deepEqual(synthesizer.lifecycle, []);
    });

    it("closes and opens the port again, ending every note", async () => {
        await connection.connect();
        output.select("synthesizer");
        await settle();
        output.playChord(ARPEGGIO, LEAD_SECONDS, VELOCITY);
        synthesizer.sent.length = 0;
        output.reconnect();
        await settle();
        assert.deepEqual(synthesizer.lifecycle, ["open", "close", "open"]);
        assert.equal(readChannels(synthesizer.sent).size, MIDI_CHANNEL_COUNT);
        assert.ok(describeMessages(synthesizer.sent).includes("all off at 1000"));
    });
});

describe("A port another program holds scenario", () => {
    const { synthesizer, connection, output, reports } = openStudio();

    it("gives up a port that refuses to open and tells which", async () => {
        synthesizer.openFailure = new DOMException("Busy", "InvalidAccessError");
        await connection.connect();
        output.select("synthesizer");
        await settle();
        assert.deepEqual(reports.failedPorts, ["synthesizer"]);
        assert.equal(output.isActive(), false);
    });

    it("tries the port again when it is chosen again", async () => {
        synthesizer.openFailure = null;
        output.select("synthesizer");
        await settle();
        assert.deepEqual(synthesizer.lifecycle, ["open", "open"]);
        assert.equal(output.isActive(), true);
    });

    it("gives up a port that stops taking notes", () => {
        synthesizer.sendFailure = new DOMException("Gone", "InvalidStateError");
        output.playChord(CHORD, LEAD_SECONDS, VELOCITY);
        assert.deepEqual(reports.failedPorts, ["synthesizer", "synthesizer"]);
        assert.equal(output.isActive(), false);
    });

    it("lets unexpected failures through", async () => {
        synthesizer.sendFailure = null;
        output.select("synthesizer");
        await settle();
        synthesizer.sendFailure = new TypeError("Broken");
        assert.throws(() => output.playChord(CHORD, LEAD_SECONDS, VELOCITY), TypeError);
    });
});
