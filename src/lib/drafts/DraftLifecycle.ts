// An in-flight bootstrap belongs to the document that started it, not a draft
// subsequently opened by the user. This counter is runtime-only.
let restoreEpoch = 0;
export const getDraftRestoreEpoch = () => restoreEpoch;
export const advanceDraftRestoreEpoch = () => { restoreEpoch++; };
