// @ts-check

/** @typedef {import("../audio/midiOutput.js").MidiOutput} MidiOutput */
/** @typedef {import("../audio/midiOutput.js").MidiPort} MidiPort */
/** @typedef {import("../audio/midiOutput.js").MidiStatus} MidiStatus */
/** @typedef {import("./appState.js").AppState} AppState */
/** @typedef {import("./appState.js").MidiState} MidiState */
/** @typedef {import("./midiPreferences.js").MidiPreferenceStore} MidiPreferenceStore */
/** @typedef {import("./store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} MidiActions
 * @property {() => void} restore
 *   Takes in the choices of an earlier visit and, when a port was chosen then, looks for it again.
 * @property {() => void} connect Asks the browser for access to MIDI devices.
 * @property {() => void} reconnect Opens the selected port afresh, for a device that was unplugged and plugged back in.
 * @property {(status: MidiStatus, ports: MidiPort[]) => void} receivePorts
 *   Takes in a change of MIDI access or of the connected ports, and picks the chosen port again when it returns.
 * @property {(portId: string) => void} markPortUnavailable
 *   Sets aside a port that failed to open or take notes, until the person chooses it again.
 * @property {(portId: string | null) => void} selectPort
 * @property {(channel: number) => void} setChannel
 * @property {(enabled: boolean) => void} setBuiltInSound
 * @property {(enabled: boolean) => void} setOneNoteAtATime
 */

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
 * @param {MidiState} midi
 * @returns {MidiPort | undefined} The port the person chose, among the ports now offered.
 */
function findChosenPort(ports, midi) {
    const offered = ports.filter((port) => port.id !== midi.unavailablePortId);
    const byId = offered.find((port) => port.id === midi.portId);
    if (byId !== undefined || midi.portName === null) {
        return byId;
    }
    const chosenName = stablePortName(midi.portName);
    return offered.find((port) => stablePortName(port.name) === chosenName);
}

/**
 * Creates the operations on the MIDI output choices.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {MidiOutput} dependencies.midiOutput
 * @param {MidiPreferenceStore} dependencies.preferences
 * @returns {MidiActions}
 */
export function createMidiActions({ store, midiOutput, preferences }) {
    /**
     * @param {Partial<MidiState>} changes
     * @returns {void}
     */
    function updateChoices(changes) {
        const midi = { ...store.getState().midi, ...changes };
        store.setState({ midi });
        preferences.save(midi);
    }

    return {
        restore() {
            const saved = preferences.load();
            if (saved === null) {
                return;
            }
            store.setState({ midi: { ...store.getState().midi, ...saved } });
            midiOutput.setChannel(saved.channel);
            midiOutput.setOneNoteAtATime(saved.oneNoteAtATime);
            if (saved.portName !== null) {
                void midiOutput.connect();
            }
        },
        connect() {
            void midiOutput.connect();
        },
        reconnect() {
            midiOutput.reconnect();
        },
        receivePorts(status, ports) {
            const { midi } = store.getState();
            const chosen = findChosenPort(ports, midi);
            const portId = chosen === undefined ? null : chosen.id;
            midiOutput.select(portId);
            store.setState({ midi: { ...midi, status, ports, portId } });
        },
        markPortUnavailable(portId) {
            store.setState({ midi: { ...store.getState().midi, portId: null, unavailablePortId: portId } });
        },
        selectPort(portId) {
            const port = store.getState().midi.ports.find((candidate) => candidate.id === portId);
            const selectedId = port === undefined ? null : port.id;
            midiOutput.select(selectedId);
            updateChoices({
                portId: selectedId,
                portName: port === undefined ? null : port.name,
                unavailablePortId: null,
            });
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
