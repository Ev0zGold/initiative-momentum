import { CHAT_ANIMATION } from "./chat-notifications.js";

const activeTimers = new Map();

export function prefersReducedMotion() {
    return globalThis.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
    )?.matches ?? false;
}

export function getAnimationPhase({
    createdAt,
    now = Date.now(),
    animated = true,
    reducedMotion = prefersReducedMotion()
} = {}) {
    if (!animated || reducedMotion) {
        return "static";
    }

    if (
        !Number.isFinite(createdAt) ||
        !Number.isFinite(now) ||
        createdAt <= 0 ||
        createdAt > now
    ) {
        return "settled";
    }

    const age = now - createdAt;

    return age < CHAT_ANIMATION.CELEBRATION_DURATION
        ? "celebrating"
        : "settled";
}

export function clearCardAnimation(card) {
    if (!activeTimers.has(card)) return false;

    clearTimeout(activeTimers.get(card));
    activeTimers.delete(card);

    return true;
}

export function applyAnimationPhase(card, phase) {
    if (!(card instanceof HTMLElement)) return false;

    if (!["static", "settled", "celebrating"].includes(phase)) {
        return false;
    }

    clearCardAnimation(card);

    card.classList.toggle(
        "im-animation-enabled",
        phase !== "static"
    );

    card.classList.toggle(
        "im-animation-disabled",
        phase === "static"
    );

    card.classList.toggle(
        "settled",
        phase === "settled"
    );

    card.dataset.imAnimationPhase = phase;

    return true;
}

export function initializeCardAnimation(
    card,
    {
        createdAt,
        animated = true,
        reducedMotion = prefersReducedMotion()
    } = {}
) {
    if (!(card instanceof HTMLElement)) return null;

    const now = Date.now();

    const phase = getAnimationPhase({
        createdAt,
        now,
        animated,
        reducedMotion
    });

    applyAnimationPhase(card, phase);

    if (phase !== "celebrating") {
        return phase;
    }

    const remaining = Math.max(
        0,
        CHAT_ANIMATION.CELEBRATION_DURATION -
        (now - createdAt)
    );

    const timer = setTimeout(() => {
        activeTimers.delete(card);

        if (!card.isConnected) return;

        const nextPhase = prefersReducedMotion()
            ? "static"
            : "settled";

        applyAnimationPhase(card, nextPhase);
    }, remaining);

    activeTimers.set(card, timer);

    return phase;
}

export function cleanupDisconnectedCards() {
    let removed = 0;

    for (const card of activeTimers.keys()) {
        if (!card.isConnected) {
            clearCardAnimation(card);
            removed++;
        }
    }

    return removed;
}

export function clearAllChatAnimations() {
    const count = activeTimers.size;

    for (const card of activeTimers.keys()) {
        clearCardAnimation(card);
    }

    return count;
}

export function getChatAnimationDiagnostics() {
    return {
        activeTimerCount: activeTimers.size,
        celebrationDuration:
            CHAT_ANIMATION.CELEBRATION_DURATION,
        reducedMotion: prefersReducedMotion(),
        connectedCards: Array.from(
            activeTimers.keys()
        ).filter(card => card.isConnected).length,
        disconnectedCards: Array.from(
            activeTimers.keys()
        ).filter(card => !card.isConnected).length
    };
}