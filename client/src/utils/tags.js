// Each tag gets a stable colour dot from the 8-slot categorical palette
// (CSS variables --tag-1..--tag-8 in index.css, with light and dark values).
// The tag label itself always uses normal text colours; the dot only aids recognition.
const SLOTS = 8;

const hash = (text) => {
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
};

export const tagSlot = (tag) => (hash(String(tag)) % SLOTS) + 1;

export const tagColor = (tag) => `rgb(var(--tag-${tagSlot(tag)}))`;
