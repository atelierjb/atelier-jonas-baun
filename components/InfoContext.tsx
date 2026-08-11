"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";

interface InfoContextValue {
    open: boolean;
    toggle: () => void;
    close: () => void;
    /**
     * Register a callback to run immediately *before* the open state flips.
     * Returns an unsubscribe.
     *
     * AppShell uses it to measure the frame while it still holds its old
     * geometry, so the transform can animate from where the miniature visually
     * was. InfoPanel uses it to measure its own box before the layout flip
     * relocates it. React has no pre-commit hook, so the measurement has to be
     * taken in the event handler — the same trick SliderItem.handleToggle uses
     * when it calls Flip.getState before onToggle().
     *
     * It lives on the context rather than on the button so every way of
     * changing the state — the toggle, clicking the miniature, Escape — gets
     * the capture for free.
     */
    registerCapture: (fn: () => void) => () => void;
}

const InfoContext = createContext<InfoContextValue | null>(null);

export function useInfo() {
    const ctx = useContext(InfoContext);
    if (!ctx) throw new Error("useInfo must be used within <InfoProvider>");
    return ctx;
}

/**
 * Holds the open/closed state for the info view.
 *
 * This lives in a provider because the pieces that need it are siblings, not
 * ancestor/descendant: the toggle button sits outside the scaled shell, the
 * shell wraps the whole site, and the text panel is a third element. Threading
 * props between them is not possible without hoisting all three into one
 * component.
 */
export function InfoProvider({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);

    // A set, not a single ref: both AppShell and InfoPanel need to measure
    // themselves before the flip, and a last-one-wins ref would silently drop
    // whichever registered first.
    const capturesRef = useRef<Set<() => void>>(new Set());

    const registerCapture = useCallback((fn: () => void) => {
        const captures = capturesRef.current;
        captures.add(fn);
        return () => {
            captures.delete(fn);
        };
    }, []);

    const runCaptures = () => capturesRef.current.forEach((fn) => fn());

    const toggle = useCallback(() => {
        runCaptures();
        setOpen((o) => !o);
    }, []);

    const close = useCallback(() => {
        runCaptures();
        setOpen(false);
    }, []);

    // Escape closes. Registered once here rather than in the panel so the
    // shortcut works no matter which piece of the info view has focus.
    useEffect(() => {
        if (!open) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [open, close]);

    const value = useMemo(
        () => ({ open, toggle, close, registerCapture }),
        [open, toggle, close, registerCapture]
    );

    return <InfoContext.Provider value={value}>{children}</InfoContext.Provider>;
}
