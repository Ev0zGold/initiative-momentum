import {
    getNotificationMetadata
} from "./chat-metadata.js";

import {
    queueNotificationAttachment
} from "./chat-attachment.js";

import {
    checkCompatibility
} from "./compatibility.js";

import {
    isEnabled,
    notificationsEnabled
} from "./settings.js";

export function isNotificationRenderingEnabled() {
    return (
        checkCompatibility().compatible === true &&
        isEnabled() === true &&
        notificationsEnabled() === true
    );
}

import {
    canRenderNotification,
    ownsRenderedNotification,
    safelyClearRenderedNotification,
    getChatContentContainer
} from "./chat-renderer.js";

export function resolveCurrentNotificationMessage(messageId) {
    if (!isNotificationRenderingEnabled()) {
        return null;
    }

    if (
        typeof messageId !== "string" ||
        !/^[A-Za-z0-9]{16}$/.test(messageId)
    ) {
        return null;
    }

    const message = game.messages?.get(messageId);

    if (!message || message.id !== messageId) {
        return null;
    }

    if (!canRenderNotification(message)) {
        return null;
    }

    return message;
}

export function isNotificationAttachmentEligible(
    messageId,
    html,
    card
) {
    const message = resolveCurrentNotificationMessage(
        messageId
    );

    if (!message) return false;

    return ownsRenderedNotification(
        message,
        html,
        card
    );
}

export function initializeRenderedNotification(
    messageId,
    html,
    card
) {
    const message = resolveCurrentNotificationMessage(
        messageId
    );

    if (
        !message ||
        !ownsRenderedNotification(message, html, card)
    ) {
        return {
            status: "rejected"
        };
    }

    const metadata = getNotificationMetadata(message);

    if (!metadata) {
        return {
            status: "rejected"
        };
    }

    const signature = JSON.stringify(metadata);

    const rejectCard = () => {
        const container = getChatContentContainer(html);

        if (container && card.parentNode === container) {
            safelyClearRenderedNotification(
                container,
                { expectedCard: card }
            );
        }

        return false;
    };

    const result = queueNotificationAttachment(
        card,
        metadata,
        {
            onExpired: rejectCard,
            onFailed: rejectCard,

            isEligible: () => {
                try {
                    const current =
                        resolveCurrentNotificationMessage(messageId);

                    if (
                        !current ||
                        JSON.stringify(
                            getNotificationMetadata(current)
                        ) !== signature ||
                        !isNotificationAttachmentEligible(
                            messageId,
                            html,
                            card
                        )
                    ) {
                        return rejectCard();
                    }

                    return true;
                } catch (error) {
                    rejectCard();
                    throw error;
                }
            }
        }
    );

    if (
        result.status === "rejected" ||
        result.status === "error"
    ) {
        rejectCard();
    }

    return result;
}