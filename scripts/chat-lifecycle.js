import {
    validateNotificationMetadata
} from "./chat-metadata.js";

import {
    getAnimationPhase,
    initializeCardAnimation,
    clearCardAnimation,
    applyAnimationPhase,
    prefersReducedMotion
} from "./chat-animation.js";

import {
    applyCardIntensity,
    resolveEffectiveIntensity,
    normalizeIntensity
} from "./chat-intensity.js";

import {
    getChatPreferences
} from "./chat-settings.js";

const lifecycleRecords = new WeakMap();

export function resolveLifecycleOptions(
    metadata,
    {
        preferences = getChatPreferences(),
        reducedMotion = prefersReducedMotion(),
        now = Date.now()
    } = {}
) {
    if (!validateNotificationMetadata(metadata)) {
        return null;
    }

    const intensity = normalizeIntensity(
        preferences?.intensity
    );

    const continuous =
        preferences?.continuous === true;

    const paused =
        preferences?.paused === true;

    const effectiveIntensity =
        resolveEffectiveIntensity({
            intensity,
            animated: true,
            reducedMotion,
            paused
        });

    const animated =
        effectiveIntensity !== "off";

    const phase = getAnimationPhase({
        createdAt: metadata.createdAt,
        now,
        animated,
        reducedMotion
    });

    return Object.freeze({
        createdAt: metadata.createdAt,
        intensity,
        effectiveIntensity,
        continuous,
        paused,
        reducedMotion,
        animated,
        phase
    });
}

export function initializeNotificationLifecycle(
    card,
    metadata,
    options = {}
) {
    if (!(card instanceof HTMLElement)) {
        return null;
    }

    if (!card.classList.contains("im-celebration")) {
        return null;
    }

    if (!validateNotificationMetadata(metadata)) {
        return null;
    }

    const resolved = resolveLifecycleOptions(
        metadata,
        options
    );

    if (!resolved) return null;

    // Native render hooks may provide detached DOM.
    // Do not start timers until the card is connected.

    if (!card.isConnected) {
        return {
            initialized: false,
            reason: "detached",
            phase: card.dataset.imAnimationPhase ?? null
        };
    }

    const signature = JSON.stringify({
        metadata,
        intensity: resolved.intensity,
        effectiveIntensity: resolved.effectiveIntensity,
        continuous: resolved.continuous,
        paused: resolved.paused,
        reducedMotion: resolved.reducedMotion
    });

    const existing = lifecycleRecords.get(card);

    // Repeated renders must not restart the celebration.

    if (
        existing &&
        existing.signature === signature &&
        card.dataset.imAnimationPhase === resolved.phase
    ) {
        return {
            initialized: true,
            reused: true,
            phase: card.dataset.imAnimationPhase,
            effectiveIntensity:
                resolved.effectiveIntensity
        };
    }

    clearCardAnimation(card);

    const profile = applyCardIntensity(card, {
        intensity: resolved.intensity,
        animated: resolved.animated,
        reducedMotion: resolved.reducedMotion,
        paused: resolved.paused
    });

    if (!profile) return null;

    card.classList.toggle(
        "im-settled-animation-disabled",
        !resolved.continuous
    );

    const phase = initializeCardAnimation(card, {
        createdAt: resolved.createdAt,
        animated: resolved.animated,
        reducedMotion: resolved.reducedMotion
    });

    lifecycleRecords.set(card, {
        signature,
        createdAt: resolved.createdAt,
        effectiveIntensity:
            resolved.effectiveIntensity,
        continuous: resolved.continuous
    });

    return {
        initialized: true,
        reused: false,
        phase,
        effectiveIntensity:
            resolved.effectiveIntensity
    };
}

export function clearNotificationLifecycle(card) {
    if (!(card instanceof HTMLElement)) {
        return false;
    }

    const tracked = lifecycleRecords.has(card);

    const timerCleared =
        clearCardAnimation(card);

    lifecycleRecords.delete(card);

    if (tracked || timerCleared) {
        applyAnimationPhase(card, "static");
    }

    return tracked || timerCleared;
}

export function getNotificationLifecycleDiagnostics(
    card
) {
    if (!(card instanceof HTMLElement)) {
        return null;
    }

    const record = lifecycleRecords.get(card);

    return {
        tracked: Boolean(record),
        connected: card.isConnected,
        messageId:
            card.dataset.imMessageId ?? null,
        createdAt:
            record?.createdAt ?? null,
        phase:
            card.dataset.imAnimationPhase ?? null,
        effectiveIntensity:
            record?.effectiveIntensity ?? null,
        continuous:
            record?.continuous ?? null
    };
}