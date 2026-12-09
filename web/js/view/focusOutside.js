// @ts-check

/**
 * Hands keyboard focus back to the page when the pointer goes down outside an
 * element that holds it. Surfaces that keep the pointer to themselves, such as
 * the keybed, leave the focus in place otherwise.
 * @param {HTMLElement} element
 * @returns {void}
 */
export function releaseFocusOutside(element) {
    window.addEventListener(
        "pointerdown",
        (event) => {
            const active = document.activeElement;
            const outside = !(event.target instanceof Node && element.contains(event.target));
            if (outside && active instanceof HTMLElement && element.contains(active)) {
                active.blur();
            }
        },
        { capture: true },
    );
}
