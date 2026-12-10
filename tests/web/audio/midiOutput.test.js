import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createMidiOutput } from "../../../web/js/audio/midiOutput.js";
import { MIDI_CHANNEL_COUNT } from "../../../web/js/audio/midiSchedule.js";
import {
    createFakeMidiAccess,
    createFakeMidiPort,
    createGrantingEnvironment,
    createMidiReports,
    settle,
} from "./fakeMidiAccess.js";
import { describeMessages, findSoundingNotes, readChannels, readVelocities } from "./midiTraffic.js";

/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiEnvironment} MidiEnvironment */
/** @typedef {import("./fakeMidiAccess.js").FakeMidiPort} FakeMidiPort */

const LEAD_SECONDS = 0.125;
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
 * @param {MidiEnvironment} environment
 */
function openOutput(environment) {
    const reports = createMidiReports();
    const output = createMidiOutput({
        environment,
        onPortsChange: (status, ports) => reports.portChanges.push({ status, ports }),
        onPortFailure: (portId) => reports.failedPorts.push(portId),
    });
    return { output, reports };
}

/**
 * A synthesizer and a virtual cable, offered on a granting secure page.
 */
function openStudio() {
    const synthesizer = createFakeMidiPort("synthesizer", "Synthesizer");
    const cable = createFakeMidiPort("cable", "Virtual cable");
    const access = createFakeMidiAccess([synthesizer, cable]);
    const clock = { milliseconds: 1000 };
    return { synthesizer, cable, access, clock, ...openOutput(createGrantingEnvironment(access, clock)) };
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

describe("Connecting in a browser that offers no MIDI", () => {
    const granting = createGrantingEnvironment(createFakeMidiAccess([]), { milliseconds: 0 });

    it("asks for a secure page when the page came over plain http", async () => {
        const { output, reports } = openOutput({ ...granting, isSecureContext: false });
        await output.connect();
        assert.deepEqual(reports.portChanges, [{ status: "insecure", ports: [] }]);
    });

    it("tells that the browser has no Web MIDI", async () => {
        const { output, reports } = openOutput({ ...granting, requestMIDIAccess: null });
        await output.connect();
        assert.deepEqual(reports.portChanges, [{ status: "unsupported", ports: [] }]);
    });

    it("tells that access was refused", async () => {
        const refusing = async () => {
            throw new DOMException("Refused", "NotAllowedError");
        };
        const { output, reports } = openOutput({ ...granting, requestMIDIAccess: refusing });
        await output.connect();
        assert.deepEqual(
            reports.portChanges.map(({ status }) => status),
            ["pending", "denied"],
        );
    });

    it("lets unexpected failures through", async () => {
        const broken = async () => {
            throw new TypeError("Broken");
        };
        const { output } = openOutput({ ...granting, requestMIDIAccess: broken });
        await assert.rejects(output.connect(), TypeError);
    });
});

describe("Playing on a synthesizer scenario", () => {
    const { synthesizer, cable, access, clock, output, reports } = openStudio();

    it("lists the ports once access is granted", async () => {
        await output.connect();
        assert.deepEqual(reports.portChanges, [
            { status: "pending", ports: [] },
            {
                status: "ready",
                ports: [
                    { id: "synthesizer", name: "Synthesizer" },
                    { id: "cable", name: "Virtual cable" },
                ],
            },
        ]);
    });

    it("lists the ports again as they come and go", () => {
        access.outputs.delete("cable");
        access.announceChange();
        assert.deepEqual(reports.portChanges.at(-1), { status: "ready", ports: [{ id: "synthesizer", name: "Synthesizer" }] });
        access.outputs.set("cable", cable);
        access.announceChange();
        assert.equal(reports.portChanges.at(-1)?.ports.length, 2);
    });

    it("opens the chosen port and ends notes an earlier visit left on", async () => {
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

    it("leaves a sounding note alone when its key is painted", () => {
        output.playNote(60, LEAD_SECONDS, VELOCITY);
        assert.deepEqual(takeSent(synthesizer), []);
    });

    it("sounds a painted key's note for a while", () => {
        output.playNote(62, LEAD_SECONDS, VELOCITY);
        const [noteOn, noteOff] = synthesizer.sent;
        assert.equal(noteOn.time, 2125);
        assert.ok(noteOff.time > noteOn.time);
        assert.deepEqual(findSoundingNotes(synthesizer.sent), []);
        synthesizer.sent.length = 0;
    });

    it("ends held notes at the requested time", () => {
        output.releaseAll(1);
        assert.deepEqual(takeSent(synthesizer), ["off 60 at 3000", "off 64 at 3000"]);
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

describe("Reconnecting a plugged back device scenario", () => {
    const { synthesizer, output } = openStudio();

    it("does nothing before a port is chosen", () => {
        output.reconnect();
        assert.deepEqual(synthesizer.lifecycle, []);
    });

    it("closes and opens the port again, ending every note", async () => {
        await output.connect();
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
    const { synthesizer, output, reports } = openStudio();

    it("gives up a port that refuses to open and tells which", async () => {
        synthesizer.openFailure = new DOMException("Busy", "InvalidAccessError");
        await output.connect();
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
