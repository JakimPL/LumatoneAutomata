// @ts-check

import { copyText } from "../clipboard.js";
import { requireElement } from "./dom.js";

/**
 * Creates a function that copies text and confirms it with a short message.
 * When the browser refuses clipboard access, the text appears in a dialog,
 * selected and ready to copy by hand.
 * @param {(text: string) => void} showToast
 * @returns {(text: string, confirmation: string) => Promise<void>}
 */
export function createCopier(showToast) {
    const dialog = requireElement("copy-dialog", HTMLDialogElement);
    const field = requireElement("copy-text", HTMLTextAreaElement);

    return async (text, confirmation) => {
        if (await copyText(text)) {
            showToast(confirmation);
            return;
        }
        field.value = text;
        dialog.showModal();
        field.select();
    };
}
