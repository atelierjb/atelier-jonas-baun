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
     * Register a callback that runs just *before* `open` flips; returns an
     * unsubscribe. InfoShell and InfoPanel use it to measure where they are, so
     * they can animate from there (React has no "before re-render" hook). Every
     * way of toggling — button, miniature, Escape — runs it.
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
 * The info view's open/closed state. A context, because the pieces that need
 * it (the toggle, the scaled shell, the panel, the marquee) don't share a
 * parent that could pass it down as props.
 */
export function InfoProvider({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);

    // A set, since both InfoShell and InfoPanel register one.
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

    // Escape closes, wherever focus is.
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
