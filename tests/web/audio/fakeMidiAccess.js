/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiEnvironment} MidiEnvironment */
/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiPort} MidiPort */
/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiStatus} MidiStatus */
/** @typedef {import("../../../web/js/audio/midiSchedule.js").TimedMessage} TimedMessage */

/**
 * A MIDI output port that records what it is sent and can fail like a real one.
 * @typedef {Object} FakeMidiPort
 * @property {string} id
 * @property {string} name
 * @property {"connected" | "disconnected"} state
 * @property {TimedMessage[]} sent Every message sent, in the order of sending.
 * @property {("open" | "close")[]} lifecycle Every opening and closing, in order.
 * @property {Error | null} openFailure What opening throws, or null when it succeeds.
 * @property {Error | null} sendFailure What sending throws, or null when it succeeds.
 * @property {() => Promise<void>} open
 * @property {() => Promise<void>} close
 * @property {(data: number[], time: number) => void} send
 */

/**
 * The browser's MIDI access with a fixed set of output ports, which can announce a change of ports.
 * @typedef {Object} FakeMidiAccess
 * @property {Map<string, FakeMidiPort>} outputs
 * @property {(type: string, listener: () => void) => void} addEventListener
 * @property {() => void} announceChange Tells the listeners that ports came or went.
 */

/**
 * A MIDI output together with everything it reported.
 * @typedef {Object} MidiReports
 * @property {{ status: MidiStatus, ports: MidiPort[] }[]} portChanges Every report of access and ports, in order.
 * @property {string[]} failedPorts Every port reported as failed, in order.
 */

/**
 * @param {string} id
 * @param {string} name
 * @returns {FakeMidiPort}
 */
export function createFakeMidiPort(id, name) {
    /** @type {FakeMidiPort} */
    const port = {
        id,
        name,
        state: "connected",
        sent: [],
        lifecycle: [],
        openFailure: null,
        sendFailure: null,
        async open() {
            port.lifecycle.push("open");
            if (port.openFailure !== null) {
                throw port.openFailure;
            }
        },
        async close() {
            port.lifecycle.push("close");
        },
        send(data, time) {
            if (port.sendFailure !== null) {
                throw port.sendFailure;
            }
            port.sent.push({ data: [...data], time });
        },
    };
    return port;
}

/**
 * @param {FakeMidiPort[]} ports
 * @returns {FakeMidiAccess}
 */
export function createFakeMidiAccess(ports) {
    /** @type {(() => void)[]} */
    const listeners = [];
    return {
        outputs: new Map(ports.map((port) => [port.id, port])),
        addEventListener(type, listener) {
            if (type === "statechange") {
                listeners.push(listener);
            }
        },
        announceChange() {
            listeners.forEach((listener) => listener());
        },
    };
}

/**
 * A secure page in a browser that grants MIDI access, on a clock the test moves by hand.
 * @param {FakeMidiAccess} access
 * @param {{ milliseconds: number }} clock
 * @returns {MidiEnvironment}
 */
export function createGrantingEnvironment(access, clock) {
    return {
        isSecureContext: true,
        requestMIDIAccess: async () => /** @type {MIDIAccess} */ (/** @type {unknown} */ (access)),
        now: () => clock.milliseconds,
    };
}

/**
 * @returns {MidiReports}
 */
export function createMidiReports() {
    return { portChanges: [], failedPorts: [] };
}

/**
 * @returns {Promise<void>} Settles once the promises already started have run their course.
 */
export function settle() {
    return new Promise((resolve) => setImmediate(resolve));
}
