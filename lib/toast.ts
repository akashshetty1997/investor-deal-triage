// Shortlist toasts: what to say, and what Undo does. Pure, so it's tested without a DOM.
export const TOAST_MS = 5000; // auto-dismiss for confirmations (3–5 s guideline); errors stay until closed

export type Undo = { propertyId: string; name: string; on: boolean };
export type ToastContent = { text: string; undo: Undo | null; error: boolean };
export type Toast = ToastContent & { id: number };
export type ToastEvent = { type: "show"; toast: Toast } | { type: "dismiss"; id: number };

export function shortlistToast(propertyId: string, name: string, on: boolean): ToastContent {
  return on
    ? { text: `Added ${name} to your shortlist`, undo: null, error: false }
    : { text: `Removed ${name} from your shortlist`, undo: { propertyId, name, on: true }, error: false };
}

// Undo replays the opposite toggle. Its own confirmation has no Undo, so it can't loop.
export function undoOf(u: Undo): { toggle: [string, boolean]; ok: ToastContent; failed: ToastContent } {
  return {
    toggle: [u.propertyId, u.on],
    ok: { text: `Added ${u.name} back to your shortlist`, undo: null, error: false },
    failed: { text: `Couldn't put ${u.name} back. Try the star again.`, undo: null, error: true },
  };
}

// One toast at a time; a timer from an older toast never closes a newer one.
export function toastReducer(cur: Toast | null, e: ToastEvent): Toast | null {
  if (e.type === "show") return e.toast;
  return cur?.id === e.id ? null : cur;
}
