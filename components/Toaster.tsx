"use client";

import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { toggleShortlist } from "@/app/actions";
import { TOAST_MS, toastReducer, undoOf, type ToastContent } from "@/lib/toast";
import { cn } from "@/lib/utils";

const ToastContext = createContext<(t: ToastContent) => void>(() => {});
export const useToast = () => useContext(ToastContext);

// One polite live region, always mounted so screen readers announce changes; it never takes focus.
export function Toaster({ children }: { children: React.ReactNode }) {
  const [toast, dispatch] = useReducer(toastReducer, null);
  const [paused, setPaused] = useState(false);
  const [, start] = useTransition();
  const nextId = useRef(0);
  const show = useCallback((t: ToastContent) => dispatch({ type: "show", toast: { ...t, id: ++nextId.current } }), []);

  useEffect(() => {
    if (!toast || toast.error || paused) return;
    const timer = setTimeout(() => dispatch({ type: "dismiss", id: toast.id }), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, paused]);

  const undo = () => {
    if (!toast?.undo) return;
    const { toggle, ok, failed } = undoOf(toast.undo);
    dispatch({ type: "dismiss", id: toast.id });
    start(async () => {
      const res = await toggleShortlist(...toggle);
      show(res.ok ? ok : failed);
    });
  };

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-xl border bg-popover py-1 pr-1 pl-4 text-sm shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2",
              toast.error && "border-rose-200 text-rose-900",
            )}
          >
            <p className="flex-1 py-2">{toast.text}</p>
            {toast.undo && (
              <button type="button" onClick={undo} className="min-h-11 rounded-md px-3 font-semibold text-primary hover:bg-muted">
                Undo
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => dispatch({ type: "dismiss", id: toast.id })}
              className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
