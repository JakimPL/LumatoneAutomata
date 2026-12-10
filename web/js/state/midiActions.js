// @ts-check

/** @typedef {import("../midi/connection.js").MidiConnection} MidiConnection */
/** @typedef {import("../midi/connection.js").MidiDirection} MidiDirection */
/** @typedef {import("../midi/connection.js").MidiPort} MidiPort */
/** @typedef {import("../midi/connection.js").MidiPorts} MidiPorts */
/** @typedef {import("../midi/connection.js").MidiStatus} MidiStatus */
/** @typedef {import("../midi/input.js").MidiInput} MidiInput */
/** @typedef {import("../midi/output.js").MidiOutput} MidiOutput */
/** @typedef {import("./appState.js").AppState} AppState */
/** @typedef {import("./appState.js").MidiPortChoice} MidiPortChoice */
/** @typedef {import("./appState.js").MidiState} MidiState */
/** @typedef {import("./midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */
/** @typedef {import("./store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} MidiActions
 * @property {() => void} restore
 *   Takes in the choices of an earlier visit and, when a port was chosen then, looks for it again.
 * @property {() => void} connect Asks the browser for access to MIDI devices.
 * @property {() => void} reconnect Opens the chosen ports afresh, for a device that was unplugged and plugged back in.
 * @property {(status: MidiStatus, ports: MidiPorts) => void} receivePorts
 *   Takes in a change of MIDI access or of the connected ports, and picks the chosen ports again when they return.
 * @property {(direction: MidiDirection, portId: string) => void} markPortUnavailable
 *   Sets aside a port that failed to open or take notes, until the person chooses it again.
 * @property {(direction: MidiDirection, portId: string | null) => void} selectPort
 * @property {(channel: number) => void} setChannel
 * @property {(enabled: boolean) => void} setBuiltInSound
 * @property {(enabled: boolean) => void} setOneNoteAtATime
 */

/** @type {readonly MidiDirection[]} */
const DIRECTIONS = Object.freeze(["output", "input"]);
const SYSTEM_PORT_NUMBER_PATTERN = / \d+:\d+$/;

/**
 * Firefox on Linux appends the ALSA client and port numbers to port names,
 * and those numbers change when devices are plugged in a different order.
 * @param {string} name
 * @returns {string} The name without the trailing port numbers.
 */
function stablePortName(name) {
    return name.replace(SYSTEM_PORT_NUMBER_PATTERN, "");
}

/**
 * @param {MidiPort[]} ports
 * @param {MidiPortChoice} choice
 * @returns {MidiPort | undefined} The port the person chose, among the ports now offered.
 */
function findChosenPort(ports, choice) {
    const offered = ports.filter((port) => port.id !== choice.unavailablePortId);
    const byId = offered.find((port) => port.id === choice.portId);
    if (byId !== undefined || choice.portName === null) {
        return byId;
    }
    const chosenName = stablePortName(choice.portName);
    return offered.find((port) => stablePortName(port.name) === chosenName);
}

/**
 * Creates the operations on the MIDI choices: the output port the notes go
 * to, the input port whose notes light keys, and the output's options.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {Pick<MidiConnection, "connect">} dependencies.connection
 * @param {MidiOutput} dependencies.midiOutput
 * @param {MidiInput} dependencies.midiInput
 * @param {MidiPreferenceStore} dependencies.preferences
 * @returns {MidiActions}
 */
export function createMidiActions({ store, connection, midiOutput, midiInput, preferences }) {
    /** @type {Readonly<Record<MidiDirection, MidiOutput | MidiInput>>} */
    const devices = Object.freeze({ output: midiOutput, input: midiInput });

    /**
     * @param {Partial<MidiState>} changes
     * @returns {void}
     */
    function updateChoices(changes) {
        const midi = { ...store.getState().midi, ...changes };
        store.setState({ midi });
        preferences.save(midi);
    }

    /**
     * @param {MidiState} midi
     * @param {MidiDirection} direction
     * @param {Partial<MidiPortChoice>} changes
     * @returns {MidiState}
     */
    function changeChoice(midi, direction, changes) {
        return { ...midi, [direction]: { ...midi[direction], ...changes } };
    }

    return {
        restore() {
            const saved = preferences.load();
            if (saved === null) {
                return;
            }
            const { midi } = store.getState();
            store.setState({
                midi: {
                    ...midi,
                    output: { ...midi.output, portName: saved.outputPortName },
                    input: { ...midi.input, portName: saved.inputPortName },
                    channel: saved.channel,
                    builtInSound: saved.builtInSound,
                    oneNoteAtATime: saved.oneNoteAtATime,
                },
            });
            midiOutput.setChannel(saved.channel);
            midiOutput.setOneNoteAtATime(saved.oneNoteAtATime);
            if (saved.outputPortName !== null || saved.inputPortName !== null) {
                void connection.connect();
            }
        },
        connect() {
            void connection.connect();
        },
        reconnect() {
            midiOutput.reconnect();
            midiInput.reconnect();
        },
        receivePorts(status, ports) {
            let midi = { ...store.getState().midi, status, ports };
            for (const direction of DIRECTIONS) {
                const chosen = findChosenPort(ports[direction], midi[direction]);
                const portId = chosen === undefined ? null : chosen.id;
                devices[direction].select(portId);
                midi = changeChoice(midi, direction, { portId });
            }
            store.setState({ midi });
        },
        markPortUnavailable(direction, portId) {
            store.setState({
                midi: changeChoice(store.getState().midi, direction, { portId: null, unavailablePortId: portId }),
            });
        },
        selectPort(direction, portId) {
            const midi = store.getState().midi;
            const port = midi.ports[direction].find((candidate) => candidate.id === portId);
            const selectedId = port === undefined ? null : port.id;
            devices[direction].select(selectedId);
            updateChoices(
                changeChoice(midi, direction, {
                    portId: selectedId,
                    portName: port === undefined ? null : port.name,
                    unavailablePortId: null,
                }),
            );
        },
        setChannel(channel) {
            midiOutput.setChannel(channel);
            updateChoices({ channel });
        },
        setBuiltInSound(enabled) {
            updateChoices({ builtInSound: enabled });
        },
        setOneNoteAtATime(enabled) {
            midiOutput.setOneNoteAtATime(enabled);
            updateChoices({ oneNoteAtATime: enabled });
        },
    };
}
