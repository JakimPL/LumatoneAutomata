// @ts-check

const POINTER_CONTROL_SELECTOR = 'button, input[type="range"]';
const RELEASE_KEYS = new Set(["Enter", "Escape"]);

/**
 * @param {EventTarget | null} target
 * @returns {target is HTMLInputElement}
 */
function isSlider(target) {
    return target instanceof HTMLInputElement && target.type === "range";
}

/**
 * @param {EventTarget | null} target
 * @returns {target is HTMLInputElement}
 */
function isTextEntry(target) {
    return target instanceof HTMLInputElement && target.type !== "range";
}

/**
 * Hands keyboard focus back to the page once a person is done with a control
 * of the form, so the page's keyboard shortcuts keep working: after pressing a
 * button or moving a slider with the pointer, after Enter or Escape in a text
 * entry, and when the pointer goes down anywhere outside the form. Controls
 * reached with the Tab key keep their focus.
 * @param {HTMLFormElement} form
 * @returns {void}
 */
export function attachFocusRelease(form) {
    /** @type {HTMLInputElement | null} */
    let draggedSlider = null;

    form.addEventListener("submit", (event) => event.preventDefault());

    form.addEventListener("pointerdown", (event) => {
        draggedSlider = isSlider(event.target) ? event.target : null;
    });

    form.addEventListener("change", (event) => {
        if (draggedSlider !== null && event.target === draggedSlider) {
            draggedSlider.blur();
            draggedSlider = null;
        }
    });

    form.addEventListener("click", (event) => {
        const control = event.target instanceof Element ? event.target.closest(POINTER_CONTROL_SELECTOR) : null;
        if (control instanceof HTMLElement && event.detail > 0) {
            control.blur();
        }
    });

    form.addEventListener("keydown", (event) => {
        draggedSlider = null;
        if (RELEASE_KEYS.has(event.key) && isTextEntry(event.target)) {
            event.target.blur();
        }
    });

    window.addEventListener(
        "pointerdown",
        (event) => {
            const active = document.activeElement;
            const outside = !(event.target instanceof Node && form.contains(event.target));
            if (outside && active instanceof HTMLElement && form.contains(active)) {
                active.blur();
            }
        },
        { capture: true },
    );
}
