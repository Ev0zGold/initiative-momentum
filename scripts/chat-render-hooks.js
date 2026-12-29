import {
    safelyClearRenderedNotification
} from "./chat-renderer.js";

import {
    isNotificationRenderingEnabled,
    resolveCurrentNotificationMessage,
    initializeRenderedNotification
} from "./chat-eligibility.js";

import {
    MODULE_TITLE
} from "./constants.js";

import {
    checkCompatibility
} from "./compatibility.js";

import {
    debugLog
} from "./settings.js";

import {
    getChatMessageRoot,
    canRenderNotification,
    renderChatNotification,
    clearRenderedNotification
} from "./chat-renderer.js";

import {
    getAttachmentDiagnostics
} from "./chat-attachment.js";

import {
    getChatAnimationDiagnostics
} from "./chat-animation.js";

const RENDER_HOOK = "renderChatMessageHTML";

let registered = false;
let renderHookId = null;

const trackedRenderRoots = new Set();
const trackedRootReferences = new WeakMap();

function trackRenderRoot(root) {
    if (!(root instanceof HTMLElement)) return false;

    for (const reference of trackedRenderRoots) {
        if (!reference.deref()) {
            trackedRenderRoots.delete(reference);
        }
    }

    if (trackedRootReferences.has(root)) {
        return false;
    }

    const reference = new WeakRef(root);

    trackedRootReferences.set(root, reference);
    trackedRenderRoots.add(reference);

    return true;
}

function untrackRenderRoot(root) {
    const reference = trackedRootReferences.get(root);

    if (!reference) return false;

    trackedRenderRoots.delete(reference);
    trackedRootReferences.delete(root);

    return true;
}

const counters = {
    renderEvents: 0,
    renderedNotifications: 0,
    initializedNotifications: 0,
    pendingNotifications: 0,
    rejectedNotifications: 0,
    initializationErrors: 0,
    ignoredMessages: 0,
    incompatibleEvents: 0,
    errors: 0
};

function handleChatMessageRender(message, html) {
    counters.renderEvents++;

    const root = getChatMessageRoot(html);

    if (!root) {
        counters.ignoredMessages++;
        return;
    }

    try {
        if (!checkCompatibility().compatible) {
            untrackRenderRoot(root);
            safelyClearRenderedNotification(root);

            counters.incompatibleEvents++;
            return;
        }

        const currentMessage =
            resolveCurrentNotificationMessage(message?.id);

        if (
            !isNotificationRenderingEnabled() ||
            !currentMessage ||
            !canRenderNotification(currentMessage)
        ) {
            untrackRenderRoot(root);
            safelyClearRenderedNotification(root);

            counters.ignoredMessages++;
            return;
        }

        const card = renderChatNotification(currentMessage, root);

        if (!card) {
            counters.ignoredMessages++;
            return;
        }

        const lifecycleResult =
            initializeRenderedNotification(
                currentMessage.id,
                root,
                card
            );

        switch (lifecycleResult?.status) {
            case "initialized":
                counters.initializedNotifications++;
                break;

            case "pending":
                counters.pendingNotifications++;
                break;

            case "error":
                counters.initializationErrors++;
                counters.ignoredMessages++;
                untrackRenderRoot(root);
                safelyClearRenderedNotification(root);
                return;

            default:
                counters.rejectedNotifications++;
                counters.ignoredMessages++;
                untrackRenderRoot(root);
                safelyClearRenderedNotification(root);
                return;
        }

        trackRenderRoot(root);

        counters.renderedNotifications++;

        debugLog(
            "Chat notification rendered",
            {
                messageId: message.id,
                natural: card.dataset.imNatural,
                connected: card.isConnected,
                phase: card.dataset.imAnimationPhase
            }
        );

    } catch (error) {
        counters.errors++;

        try {
            untrackRenderRoot(root);
            safelyClearRenderedNotification(root);
        } catch (cleanupError) {
            console.error(
                `${MODULE_TITLE} | Chat render cleanup failed`,
                cleanupError
            );
        }

        console.error(
            `${MODULE_TITLE} | Chat notification rendering failed`,
            error
        );
    }
}

export function registerChatRenderHooks() {
    if (registered) {
        return false;
    }

    if (!checkCompatibility().compatible) {
        return false;
    }

    renderHookId = Hooks.on(
        RENDER_HOOK,
        handleChatMessageRender
    );

    registered = true;

    debugLog(
        "Native chat rendering hook registered",
        RENDER_HOOK
    );

    return true;
}

export function unregisterChatRenderHooks() {
    if (!registered) {
        return false;
    }

    Hooks.off(
        RENDER_HOOK,
        renderHookId
    );

    renderHookId = null;
    registered = false;

    const cleared = clearTrackedRenderRoots();

    debugLog("Chat rendering hook unregistered", {
        clearedRenderRoots: cleared
    });

    debugLog(
        "Native chat rendering hook unregistered"
    );

    return true;
}

export function chatRenderHooksRegistered() {
    return registered;
}

function getScopedRegistryDiagnostics() {
    let liveRoots = 0;
    let connectedRoots = 0;
    let disconnectedRoots = 0;
    let staleReferences = 0;

    for (const reference of trackedRenderRoots) {
        const root = reference.deref();

        if (!root) {
            staleReferences++;
            continue;
        }

        liveRoots++;

        if (root.isConnected) {
            connectedRoots++;
        } else {
            disconnectedRoots++;
        }
    }

    return {
        totalReferences: trackedRenderRoots.size,
        liveRoots,
        connectedRoots,
        disconnectedRoots,
        staleReferences
    };
}

export function getChatRenderHookDiagnostics() {
    const lifecycleRegistered =
        registered && renderHookId !== null;

    const lifecycleCompatible =
        checkCompatibility().compatible === true;

    const lifecycleEnabled =
        isNotificationRenderingEnabled() === true;

    const lifecycleActive =
        lifecycleRegistered &&
        lifecycleCompatible &&
        lifecycleEnabled;
    return {
        registered,
        hook: RENDER_HOOK,
        hookId: renderHookId,
        animationLifecycleRegistered: lifecycleRegistered,
        animationLifecycleCompatible: lifecycleCompatible,
        animationLifecycleEnabled: lifecycleEnabled,
        animationLifecycleActive: lifecycleActive,
        attachments: getAttachmentDiagnostics(),
        registry: getScopedRegistryDiagnostics(),
        animationEngine: getChatAnimationDiagnostics(),
        ...counters
    };
}

function clearTrackedRenderRoots() {
    let cleared = 0;

    for (const reference of trackedRenderRoots) {
        const root = reference.deref();

        if (!root) {
            trackedRenderRoots.delete(reference);
            continue;
        }

        try {
            if (safelyClearRenderedNotification(root)) {
                cleared++;
            }
        } catch (error) {
            console.error(
                `${MODULE_TITLE} | Scoped cleanup failed`,
                error
            );
        } finally {
            untrackRenderRoot(root);
        }
    }

    return cleared;
}