import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createMidiConnection } from "../../../web/js/midi/connection.js";
import {
    createFakeMidiAccess,
    createFakeMidiInput,
    createFakeMidiPort,
    createGrantingEnvironment,
    createMidiReports,
} from "./fakeMidiAccess.js";

/** @typedef {import("../../../web/js/midi/connection.js").MidiEnvironment} MidiEnvironment */

const NO_PORTS = { output: [], input: [] };

/**
 * @param {MidiEnvironment} environment
 */
function openConnection(environment) {
    const reports = createMidiReports();
    const connection = createMidiConnection({
        environment,
        onPortsChange: (status, ports) => reports.portChanges.push({ status, ports }),
    });
    return { connection, reports };
}

before(() => {
    mock.method(console, "warn", () => {});
});

describe("Connecting in a browser that offers no MIDI", () => {
    const granting = createGrantingEnvironment(createFakeMidiAccess([], []));

    it("asks for a secure page when the page came over plain http", async () => {
        const { connection, reports } = openConnection({ ...granting, isSecureContext: false });
        await connection.connect();
        assert.deepEqual(reports.portChanges, [{ status: "insecure", ports: NO_PORTS }]);
    });

    it("tells that the browser has no Web MIDI", async () => {
        const { connection, reports } = openConnection({ ...granting, requestMIDIAccess: null });
        await connection.connect();
        assert.deepEqual(reports.portChanges, [{ status: "unsupported", ports: NO_PORTS }]);
    });

    it("tells that access was refused", async () => {
        const refusing = async () => {
            throw new DOMException("Refused", "NotAllowedError");
        };
        const { connection, reports } = openConnection({ ...granting, requestMIDIAccess: refusing });
        await connection.connect();
        assert.deepEqual(
            reports.portChanges.map(({ status }) => status),
            ["pending", "denied"],
        );
    });

    it("lets unexpected failures through", async () => {
        const broken = async () => {
            throw new TypeError("Broken");
        };
        const { connection } = openConnection({ ...granting, requestMIDIAccess: broken });
        await assert.rejects(connection.connect(), TypeError);
    });
});

describe("Listing the ports of a studio scenario", () => {
    const synthesizer = createFakeMidiPort("synthesizer-out", "Synthesizer");
    const cable = createFakeMidiPort("cable", "Virtual cable");
    const keyboard = createFakeMidiInput("keyboard", "Keyboard");
    const access = createFakeMidiAccess([synthesizer, cable], [keyboard]);
    const { connection, reports } = openConnection(createGrantingEnvironment(access));

    it("finds no port before access is granted", () => {
        assert.equal(connection.findOutput("cable"), null);
        assert.equal(connection.findInput("keyboard"), null);
    });

    it("lists the outputs and inputs once access is granted", async () => {
        await connection.connect();
        assert.deepEqual(reports.portChanges, [
            { status: "pending", ports: NO_PORTS },
            {
                status: "ready",
                ports: {
                    output: [
                        { id: "synthesizer-out", name: "Synthesizer" },
                        { id: "cable", name: "Virtual cable" },
                    ],
                    input: [{ id: "keyboard", name: "Keyboard" }],
                },
            },
        ]);
    });

    it("lists the ports again as they come and go", () => {
        access.outputs.delete("cable");
        access.announceChange();
        assert.deepEqual(reports.portChanges.at(-1)?.ports.output, [{ id: "synthesizer-out", name: "Synthesizer" }]);
        access.outputs.set("cable", cable);
        access.announceChange();
        assert.equal(reports.portChanges.at(-1)?.ports.output.length, 2);
    });

    it("lists the ports again without asking the browser twice", async () => {
        await connection.connect();
        assert.equal(reports.portChanges.at(-1)?.status, "ready");
        assert.equal(reports.portChanges.filter(({ status }) => status === "pending").length, 1);
    });

    it("finds connected ports by id", () => {
        assert.equal(connection.findOutput("cable"), /** @type {unknown} */ (cable));
        assert.equal(connection.findInput("keyboard"), /** @type {unknown} */ (keyboard));
        assert.equal(connection.findInput("cable"), null);
    });

    it("finds no port that is unplugged", () => {
        keyboard.state = "disconnected";
        assert.equal(connection.findInput("keyboard"), null);
        keyboard.state = "connected";
    });
});
