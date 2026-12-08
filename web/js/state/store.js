// @ts-check

/**
 * @template State
 * @typedef {Object} Store
 * @property {() => State} getState
 * @property {(changes: Partial<State>) => void} setState Merges the changes and notifies subscribers.
 * @property {(listener: (state: State, previousState: State) => void) => void} subscribe
 */

/**
 * Creates an observable state container. Views subscribe and redraw
 * themselves whenever the state changes.
 * @template State
 * @param {State} initialState
 * @returns {Store<State>}
 */
export function createStore(initialState) {
    let state = initialState;
    /** @type {Set<(state: State, previousState: State) => void>} */
    const listeners = new Set();

    return {
        getState: () => state,
        setState(changes) {
            const previousState = state;
            state = { ...state, ...changes };
            listeners.forEach((listener) => listener(state, previousState));
        },
        subscribe(listener) {
            listeners.add(listener);
        },
    };
}
