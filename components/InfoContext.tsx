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
    type RefObject,
} from "react";

interface InfoContextValue {
    open: boolean;
    toggle: () => void;
    close: () => void;
    /**
     * The empty box InfoPanel lays out where the scaled-down site should land.
     * AppShell measures it to derive the scale factor and offset.
     *
     * Sharing a ref through context rather than having AppShell query the DOM
     * keeps the two components decoupled from each other's markup: InfoPanel
     * owns where the miniature goes, AppShell owns how it gets there.
     */
    slotRef: RefObject<HTMLElement | null>;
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
 * ancestor/descendant: the toggle button is inside <header>, the transform
 * target wraps <main>, and the text panel is a third sibling. Threading props
 * between them is not possible without hoisting all three into one component.
 */
export function InfoProvider({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    const slotRef = useRef<HTMLElement | null>(null);

    const toggle = useCallback(() => setOpen((o) => !o), []);
    const close = useCallback(() => setOpen(false), []);

    // Escape closes. Registered once here rather than in the panel so the
    // shortcut works no matter which piece of the info view has focus.
    useEffect(() => {
        if (!open) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [open]);

    const value = useMemo(
        () => ({ open, toggle, close, slotRef }),
        [open, toggle, close]
    );

    return <InfoContext.Provider value={value}>{children}</InfoContext.Provider>;
}
