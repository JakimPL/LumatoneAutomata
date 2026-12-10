/** @typedef {import("../../../web/js/midi/connection.js").MidiEnvironment} MidiEnvironment */
/** @typedef {import("../../../web/js/midi/connection.js").MidiPorts} MidiPorts */
/** @typedef {import("../../../web/js/midi/connection.js").MidiStatus} MidiStatus */
/** @typedef {import("../../../web/js/midi/output.js").MidiClock} MidiClock */
/** @typedef {import("../../../web/js/midi/schedule.js").TimedMessage} TimedMessage */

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
 * A MIDI input port that delivers the messages the test plays into it and can fail to open like a real one.
 * @typedef {Object} FakeMidiInput
 * @property {string} id
 * @property {string} name
 * @property {"connected" | "disconnected"} state
 * @property {("open" | "close")[]} lifecycle Every opening and closing, in order.
 * @property {Error | null} openFailure What opening throws, or null when it succeeds.
 * @property {() => Promise<void>} open
 * @property {() => Promise<void>} close
 * @property {(type: string, listener: (event: { data: Uint8Array, timeStamp: number }) => void) => void} addEventListener
 * @property {(type: string, listener: (event: { data: Uint8Array, timeStamp: number }) => void) => void} removeEventListener
 * @property {(data: number[], timeStamp: number) => void} receive Delivers a message to the listeners.
 * @property {() => number} countListeners
 */

/**
 * The browser's MIDI access with a fixed set of ports, which can announce a change of ports.
 * @typedef {Object} FakeMidiAccess
 * @property {Map<string, FakeMidiPort>} outputs
 * @property {Map<string, FakeMidiInput>} inputs
 * @property {(type: string, listener: () => void) => void} addEventListener
 * @property {() => void} announceChange Tells the listeners that ports came or went.
 */

/**
 * Everything the MIDI connection, output and input reported.
 * @typedef {Object} MidiReports
 * @property {{ status: MidiStatus, ports: MidiPorts }[]} portChanges Every report of access and ports, in order.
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
 * @param {string} id
 * @param {string} name
 * @returns {FakeMidiInput}
 */
export function createFakeMidiInput(id, name) {
    /** @type {Set<(event: { data: Uint8Array, timeStamp: number }) => void>} */
    const listeners = new Set();
    /** @type {FakeMidiInput} */
    const port = {
        id,
        name,
        state: "connected",
        lifecycle: [],
        openFailure: null,
        async open() {
            port.lifecycle.push("open");
            if (port.openFailure !== null) {
                throw port.openFailure;
            }
        },
        async close() {
            port.lifecycle.push("close");
        },
        addEventListener(type, listener) {
            if (type === "midimessage") {
                listeners.add(listener);
            }
        },
        removeEventListener(type, listener) {
            if (type === "midimessage") {
                listeners.delete(listener);
            }
        },
        receive(data, timeStamp) {
            listeners.forEach((listener) => listener({ data: Uint8Array.from(data), timeStamp }));
        },
        countListeners: () => listeners.size,
    };
    return port;
}

/**
 * @param {FakeMidiPort[]} outputs
 * @param {FakeMidiInput[]} inputs
 * @returns {FakeMidiAccess}
 */
export function createFakeMidiAccess(outputs, inputs) {
    /** @type {(() => void)[]} */
    const listeners = [];
    return {
        outputs: new Map(outputs.map((port) => [port.id, port])),
        inputs: new Map(inputs.map((port) => [port.id, port])),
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
 * Timers that run when the test moves the clock past them.
 * @typedef {Object} ManualTimers
 * @property {(callback: () => void, milliseconds: number) => number} setTimer
 * @property {(timer: number) => void} clearTimer
 * @property {(milliseconds: number) => void} advanceTo Moves the clock and runs the timers due by then, in order.
 * @property {() => number} countPending
 */

/**
 * @param {{ milliseconds: number }} clock
 * @returns {ManualTimers}
 */
export function createManualTimers(clock) {
    /** @type {Map<number, { dueTime: number, callback: () => void }>} */
    const pending = new Map();
    let lastTimer = 0;
    return {
        setTimer(callback, milliseconds) {
            lastTimer += 1;
            pending.set(lastTimer, { dueTime: clock.milliseconds + milliseconds, callback });
            return lastTimer;
        },
        clearTimer(timer) {
            pending.delete(timer);
        },
        advanceTo(milliseconds) {
            for (;;) {
                const due = [...pending.entries()]
                    .filter(([, timer]) => timer.dueTime <= milliseconds)
                    .sort(([, first], [, second]) => first.dueTime - second.dueTime);
                if (due.length === 0) {
                    break;
                }
                const [[timer, { dueTime, callback }]] = due;
                pending.delete(timer);
                clock.milliseconds = dueTime;
                callback();
            }
            clock.milliseconds = milliseconds;
        },
        countPending: () => pending.size,
    };
}

/**
 * A secure page in a browser that grants MIDI access.
 * @param {FakeMidiAccess} access
 * @returns {MidiEnvironment}
 */
export function createGrantingEnvironment(access) {
    return {
        isSecureContext: true,
        requestMIDIAccess: async () => /** @type {MIDIAccess} */ (/** @type {unknown} */ (access)),
    };
}

/**
 * @param {{ milliseconds: number }} clock
 * @param {ManualTimers} timers
 * @returns {MidiClock} The clock and timers the test moves by hand.
 */
export function createManualMidiClock(clock, timers) {
    return { now: () => clock.milliseconds, setTimer: timers.setTimer, clearTimer: timers.clearTimer };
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
