// @ts-check

/**
 * A MIDI port the browser offers.
 * @typedef {Object} MidiPort
 * @property {string} id
 * @property {string} name
 */

/**
 * The way notes travel through a port: out of the page or into it.
 * @typedef {"output" | "input"} MidiDirection
 */

/**
 * The ports the browser offers, by direction.
 * @typedef {Record<MidiDirection, MidiPort[]>} MidiPorts
 */

/**
 * Where access to MIDI devices stands.
 * - "idle": not asked for yet.
 * - "pending": the browser is asking the person.
 * - "ready": the ports are listed.
 * - "denied": the person or the browser refused.
 * - "insecure": the page came over plain http from another computer, and browsers allow MIDI only on secure pages.
 * - "unsupported": the browser has no Web MIDI.
 * @typedef {"idle" | "pending" | "ready" | "denied" | "insecure" | "unsupported"} MidiStatus
 */

/**
 * What the browser offers for MIDI.
 * @typedef {Object} MidiEnvironment
 * @property {boolean} isSecureContext Whether the page came over https or from this computer.
 * @property {((options: MIDIOptions) => Promise<MIDIAccess>) | null} requestMIDIAccess
 *   The browser's request for MIDI access, or null when the browser has no Web MIDI.
 */

/**
 * @typedef {Object} MidiConnection
 * @property {() => Promise<void>} connect Asks the browser for MIDI access and lists the ports.
 * @property {(portId: string) => MIDIOutput | null} findOutput The output port of the given id while it is connected.
 * @property {(portId: string) => MIDIInput | null} findInput The input port of the given id while it is connected.
 */

/** @type {MidiPorts} */
const NO_PORTS = Object.freeze({ output: [], input: [] });
const PORT_FAILURES = new Set(["InvalidAccessError", "InvalidStateError", "NotAllowedError"]);

/**
 * @param {unknown} error
 * @returns {error is DOMException} Whether the error tells that a port cannot be opened or used.
 */
export function isPortFailure(error) {
    return error instanceof DOMException && PORT_FAILURES.has(error.name);
}

/**
 * @returns {MidiEnvironment} What this browser offers for MIDI.
 */
export function readBrowserMidiEnvironment() {
    return {
        isSecureContext: window.isSecureContext,
        requestMIDIAccess:
            typeof navigator.requestMIDIAccess === "function"
                ? (options) => navigator.requestMIDIAccess(options)
                : null,
    };
}

/**
 * @param {Iterable<MIDIPort>} ports
 * @returns {MidiPort[]}
 */
function describePorts(ports) {
    return Array.from(ports, (port) => ({ id: port.id, name: port.name ?? port.id }));
}

/**
 * @template {MIDIPort} Port
 * @param {Port | undefined} port
 * @returns {Port | null} The port while it is connected.
 */
function keepConnected(port) {
    return port !== undefined && port.state === "connected" ? port : null;
}

/**
 * Holds the browser's MIDI access, which the MIDI output and input share, and
 * reports the ports it offers as they come and go.
 * @param {Object} dependencies
 * @param {MidiEnvironment} dependencies.environment
 * @param {(status: MidiStatus, ports: MidiPorts) => void} dependencies.onPortsChange
 *   Called whenever access changes or ports come and go.
 * @returns {MidiConnection}
 */
export function createMidiConnection({ environment, onPortsChange }) {
    /** @type {MIDIAccess | null} */
    let access = null;

    /**
     * @returns {MidiPorts}
     */
    function listPorts() {
        if (access === null) {
            return NO_PORTS;
        }
        return { output: describePorts(access.outputs.values()), input: describePorts(access.inputs.values()) };
    }

    return {
        async connect() {
            if (!environment.isSecureContext) {
                onPortsChange("insecure", NO_PORTS);
                return;
            }
            if (environment.requestMIDIAccess === null) {
                onPortsChange("unsupported", NO_PORTS);
                return;
            }
            if (access !== null) {
                onPortsChange("ready", listPorts());
                return;
            }
            onPortsChange("pending", NO_PORTS);
            try {
                access = await environment.requestMIDIAccess({ sysex: false });
            } catch (error) {
                if (!(error instanceof DOMException)) {
                    throw error;
                }
                console.warn(`MIDI access was refused: ${error.name}: ${error.message}`);
                onPortsChange("denied", NO_PORTS);
                return;
            }
            access.addEventListener("statechange", () => onPortsChange("ready", listPorts()));
            onPortsChange("ready", listPorts());
        },
        findOutput(portId) {
            return access === null ? null : keepConnected(access.outputs.get(portId));
        },
        findInput(portId) {
            return access === null ? null : keepConnected(access.inputs.get(portId));
        },
    };
}
