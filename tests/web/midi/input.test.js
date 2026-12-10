import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createMidiConnection } from "../../../web/js/midi/connection.js";
import { createEchoLog } from "../../../web/js/midi/echoLog.js";
import { createMidiInput } from "../../../web/js/midi/input.js";
import { createFakeMidiAccess, createFakeMidiInput, createGrantingEnvironment, settle } from "./fakeMidiAccess.js";

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL_CHANGE = 0xb0;
const VELOCITY = 100;

/**
 * A keyboard controller and a virtual cable, offered on a granting secure page, with a MIDI input that records
 * the notes it passes on.
 */
async function openStudio() {
    const keyboard = createFakeMidiInput("keyboard", "Keyboard");
    const cable = createFakeMidiInput("cable", "Virtual cable");
    const connection = createMidiConnection({
        environment: createGrantingEnvironment(createFakeMidiAccess([], [keyboard, cable])),
        onPortsChange: () => {},
    });
    await connection.connect();
    const echoLog = createEchoLog();
    /** @type {number[]} */
    const notes = [];
    /** @type {string[]} */
    const failedPorts = [];
    const input = createMidiInput({
        connection,
        echoLog,
        onNote: (note) => notes.push(note),
        onPortFailure: (portId) => failedPorts.push(portId),
    });
    return { keyboard, cable, echoLog, input, notes, failedPorts };
}

before(() => {
    mock.method(console, "warn", () => {});
});

describe("Playing keys from a controller scenario", () => {
    /** @type {Awaited<ReturnType<typeof openStudio>>} */
    let studio;

    before(async () => {
        studio = await openStudio();
    });

    it("listens to no port before one is chosen", () => {
        studio.keyboard.receive([NOTE_ON, 60, VELOCITY], 1000);
        assert.deepEqual(studio.notes, []);
        assert.equal(studio.keyboard.countListeners(), 0);
    });

    it("opens the chosen port and passes on the notes struck there", async () => {
        studio.input.select("keyboard");
        await settle();
        assert.deepEqual(studio.keyboard.lifecycle, ["open"]);
        studio.keyboard.receive([NOTE_ON, 60, VELOCITY], 1000);
        assert.deepEqual(studio.notes, [60]);
    });

    it("passes on notes from every channel", () => {
        studio.keyboard.receive([NOTE_ON | 9, 62, VELOCITY], 1100);
        assert.deepEqual(studio.notes, [60, 62]);
    });

    it("leaves out note-offs, note-ons of velocity 0 and other messages", () => {
        studio.keyboard.receive([NOTE_OFF, 60, 0], 1200);
        studio.keyboard.receive([NOTE_ON, 62, 0], 1200);
        studio.keyboard.receive([CONTROL_CHANGE, 64, 127], 1200);
        assert.deepEqual(studio.notes, [60, 62]);
    });

    it("leaves out the notes the page sent that come back", () => {
        studio.echoLog.recordSent(64, 1290, 1300);
        studio.keyboard.receive([NOTE_ON, 64, VELOCITY], 1302);
        assert.deepEqual(studio.notes, [60, 62]);
    });

    it("passes on the same note played by a person later", () => {
        studio.keyboard.receive([NOTE_ON, 64, VELOCITY], 2000);
        assert.deepEqual(studio.notes, [60, 62, 64]);
    });

    it("stops listening to the earlier port when another is chosen", () => {
        studio.input.select("cable");
        assert.equal(studio.keyboard.countListeners(), 0);
        assert.deepEqual(studio.keyboard.lifecycle, ["open", "close"]);
        studio.keyboard.receive([NOTE_ON, 65, VELOCITY], 2100);
        studio.cable.receive([NOTE_ON, 67, VELOCITY], 2100);
        assert.deepEqual(studio.notes, [60, 62, 64, 67]);
    });

    it("stops listening when no port is chosen", () => {
        studio.input.select(null);
        assert.equal(studio.cable.countListeners(), 0);
    });
});

describe("An input that comes and goes scenario", () => {
    /** @type {Awaited<ReturnType<typeof openStudio>>} */
    let studio;

    before(async () => {
        studio = await openStudio();
    });

    it("listens once the chosen port is plugged in", async () => {
        studio.keyboard.state = "disconnected";
        studio.input.select("keyboard");
        assert.equal(studio.keyboard.countListeners(), 0);
        studio.keyboard.state = "connected";
        studio.input.select("keyboard");
        await settle();
        assert.equal(studio.keyboard.countListeners(), 1);
    });

    it("opens the port afresh on request with one listener", async () => {
        studio.input.reconnect();
        await settle();
        assert.deepEqual(studio.keyboard.lifecycle, ["open", "close", "open"]);
        assert.equal(studio.keyboard.countListeners(), 1);
    });

    it("gives up a port that refuses to open and tells which", async () => {
        studio.cable.openFailure = new DOMException("Busy", "InvalidAccessError");
        studio.input.select("cable");
        await settle();
        assert.deepEqual(studio.failedPorts, ["cable"]);
        assert.equal(studio.cable.countListeners(), 0);
    });

    it("tries the port again when it is chosen again", async () => {
        studio.cable.openFailure = null;
        studio.input.select("cable");
        await settle();
        assert.equal(studio.cable.countListeners(), 1);
    });
});
