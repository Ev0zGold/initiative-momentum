import {
    validateNotificationMetadata
} from "./chat-metadata.js";

import {
    initializeNotificationLifecycle
} from "./chat-lifecycle.js";

export const ATTACHMENT_TIMEOUT = 10000;

const pending = new Map();

let observer = null;

const counters = {
    queued: 0,
    initialized: 0,
    reused: 0,
    cancelled: 0,
    expired: 0,
    rejected: 0,
    errors: 0
};

function stopObserverIfIdle() {
    if (pending.size !== 0) return;

    observer?.disconnect();
    observer = null;
}

function releaseRequest(card) {
    const record = pending.get(card);

    if (!record) return null;

    clearTimeout(record.timeout);
    pending.delete(card);

    stopObserverIfIdle();

    return record;
}

function expireRequest(card, record) {
    if (pending.get(card) !== record) {
        return false;
    }

    releaseRequest(card);
    counters.expired++;

    try {
        record.onExpired?.();
    } catch (error) {
        counters.errors++;

        console.error(
            "Initiative Momentum | Attachment expiration cleanup failed",
            error
        );
    }

    return true;
}

function initializeRequest(card, record) {
    try {
        if (record.isEligible() !== true) {
            counters.rejected++;
            return {
                status: "rejected"
            };
        }

        const result = initializeNotificationLifecycle(
            card,
            record.metadata
        );

        if (result?.initialized !== true) {
            counters.rejected++;

            return {
                status: "rejected"
            };
        }

        counters.initialized++;

        return {
            status: "initialized",
            result
        };

    } catch (error) {
        counters.errors++;

        console.error(
            "Initiative Momentum | Attachment initialization failed",
            error
        );

        return {
            status: "error"
        };
    }
}

function processPendingAttachments() {
    for (const [card, record] of pending) {
        if (Date.now() >= record.expiresAt) {
            expireRequest(card, record);
            continue;
        }

        if (!card.isConnected) continue;

        releaseRequest(card);
        const result = initializeRequest(card, record);

        if (result?.status !== "initialized") {
            try {
                record.onFailed?.(result?.status);
            } catch (error) {
                counters.errors++;

                console.error(
                    "Initiative Momentum | Attachment failure cleanup failed",
                    error
                );
            }
        }
    }

    stopObserverIfIdle();
}

function ensureObserver() {
    if (observer) return;

    observer = new MutationObserver(
        processPendingAttachments
    );

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true
    });
}

export function queueNotificationAttachment(
    card,
    metadata,
    { isEligible, onExpired, onFailed } = {}
) {
    if (
        !(card instanceof HTMLElement) ||
        !card.classList.contains("im-celebration") ||
        !validateNotificationMetadata(metadata) ||
        typeof isEligible !== "function" ||
        (
            onExpired !== undefined &&
            typeof onExpired !== "function"
        ) ||
        (
            onFailed !== undefined &&
            typeof onFailed !== "function"
        )
    ) {
        counters.rejected++;

        return {
            status: "rejected"
        };
    }

    const canonical = Object.freeze({
        version: metadata.version,
        natural: metadata.natural,
        actorName: metadata.actorName.trim(),
        createdAt: metadata.createdAt,
        sourceMessageId: metadata.sourceMessageId,
        combatId: metadata.combatId,
        combatantId: metadata.combatantId
    });

    const signature = JSON.stringify(canonical);

    const existing = pending.get(card);

    if (
        existing &&
        existing.signature === signature &&
        !card.isConnected &&
        Date.now() < existing.expiresAt
    ) {
        existing.isEligible = isEligible;
        existing.onExpired = onExpired;
        existing.onFailed = onFailed;

        counters.reused++;

        return {
            status: "pending",
            reused: true
        };
    }

    if (existing) {
        releaseRequest(card);
    }

    const record = {
        metadata: canonical,
        signature,
        isEligible,
        onExpired,
        onFailed,
        expiresAt: Date.now() + ATTACHMENT_TIMEOUT,
        timeout: null
    };

    if (card.isConnected) {
        return initializeRequest(card, record);
    }

    pending.set(card, record);

    try {
        record.timeout = setTimeout(() => {
            expireRequest(card, record);
        }, ATTACHMENT_TIMEOUT);

        ensureObserver();

    } catch (error) {
        releaseRequest(card);
        counters.errors++;

        console.error(
            "Initiative Momentum | Attachment observer failed",
            error
        );

        return {
            status: "error"
        };
    }

    counters.queued++;

    return {
        status: "pending",
        reused: false
    };
}

export function cancelNotificationAttachment(card) {
    if (!releaseRequest(card)) return false;

    counters.cancelled++;

    return true;
}

export function cancelAllNotificationAttachments() {
    let cancelled = 0;

    for (const card of pending.keys()) {
        if (cancelNotificationAttachment(card)) {
            cancelled++;
        }
    }

    stopObserverIfIdle();

    return cancelled;
}

export function getAttachmentDiagnostics() {
    return {
        timeoutMilliseconds: ATTACHMENT_TIMEOUT,
        pendingCount: pending.size,
        observerActive: observer !== null,
        ...counters
    };
}