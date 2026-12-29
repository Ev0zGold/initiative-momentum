import {
    validateNotificationMetadata
} from "./chat-metadata.js";

import {
    clearNotificationLifecycle,
    getNotificationLifecycleDiagnostics
} from "./chat-lifecycle.js";

import {
    cancelNotificationAttachment
} from "./chat-attachment.js";

import {
    getNotificationMetadata
} from "./chat-metadata.js";

import {
    renderNotificationCard
} from "./chat-notifications.js";

import {
    applyAnimationPhase
} from "./chat-animation.js";

const CARD_SELECTOR = ".im-celebration";

const renderedCards = new WeakMap();

export function getChatMessageRoot(html) {
    if (html instanceof HTMLElement) {
        return html;
    }

    if (html?.[0] instanceof HTMLElement) {
        return html[0];
    }

    return null;
}

export function getChatContentContainer(html) {
    const root = getChatMessageRoot(html);

    if (!root) {
        return null;
    }

    if (root.matches(".message-content")) {
        return root;
    }

    return root.querySelector(".message-content");
}

export function canRenderNotification(message) {
    if (
        !message ||
        message.documentName !== "ChatMessage"
    ) {
        return false;
    }

    if (message.isContentVisible !== true) {
        return false;
    }

    // Conservative initial author check.
    // Full authority verification is implemented separately.

    if (message.author?.isGM !== true) {
        return false;
    }

    return Boolean(
        getNotificationMetadata(message)
    );
}

export function createLocalNotificationCard(metadata) {
    if (!validateNotificationMetadata(metadata)) {
        return null;
    }

    const html = renderNotificationCard({
        natural: metadata.natural,
        actorName: metadata.actorName,
        animated: true
    });

    if (!html) {
        return null;
    }

    const template = document.createElement("template");

    template.innerHTML = html;

    const card = template.content.querySelector(
        CARD_SELECTOR
    );

    if (!(card instanceof HTMLElement)) {
        return null;
    }

    // Preserve the complete visual structure,
    // but remain static until lifecycle initialization.

    applyAnimationPhase(card, "static");

    return card;
}

export function clearRenderedNotification(html, { restoreFallback = false } = {}) {
    const container = getChatContentContainer(html);

    if (!container) {
        return false;
    }

    const record = renderedCards.get(container);

    if (!record) {
        return false;
    }

    cancelNotificationAttachment(record.card);
    clearNotificationLifecycle(record.card);

    if (record.card.parentNode === container) {
        record.card.remove();

        if (restoreFallback === true && container.childNodes.length === 0) {
            container.appendChild(record.fallback);
        }
    }

    renderedCards.delete(container);

    return true;
}

export function renderChatNotification(message, html) {
    const container = getChatContentContainer(html);

    if (!container) {
        return null;
    }

    if (!canRenderNotification(message)) {
        clearRenderedNotification(container);
        return null;
    }

    const metadata = getNotificationMetadata(message);

    const signature = JSON.stringify(metadata);

    const existing = renderedCards.get(container);

    if (
        existing &&
        existing.messageId === message.id &&
        existing.content === message.content &&
        existing.signature === signature &&
        existing.card.parentNode === container &&
        container.childNodes.length === 1 &&
        container.firstChild === existing.card &&
        existing.card.dataset.imMessageId === message.id
    ) {
        return existing.card;
    }

    // Build the replacement before changing the DOM.
    const card = createLocalNotificationCard(metadata);

    if (!card) {
        clearRenderedNotification(container);
        return null;
    }

    const restoreFallback = Boolean(
        existing &&
        existing.messageId === message.id &&
        existing.content === message.content &&
        message.isContentVisible === true &&
        existing.card.parentNode === container &&
        existing.card.dataset.imMessageId === message.id &&
        container.childNodes.length === 1
    );

    clearRenderedNotification(container, {
        restoreFallback
    });

    const fallback = document.createDocumentFragment();

    while (container.firstChild) {
        fallback.appendChild(container.firstChild);
    }

    card.dataset.imMessageId = message.id;

    container.appendChild(card);

    renderedCards.set(container, {
        messageId: message.id,
        content: message.content,
        signature,
        card,
        fallback
    });

    return card;
}

export function ownsRenderedNotification(message, html, card) {
    const container = getChatContentContainer(html);

    if (!container || !(card instanceof HTMLElement)) {
        return false;
    }

    if (!canRenderNotification(message)) {
        return false;
    }

    const record = renderedCards.get(container);
    const metadata = getNotificationMetadata(message);

    return Boolean(
        record &&
        record.card === card &&
        record.messageId === message.id &&
        record.content === message.content &&
        record.signature === JSON.stringify(metadata) &&
        card.dataset.imMessageId === message.id &&
        card.parentNode === container &&
        container.childNodes.length === 1 &&
        container.firstChild === card
    );
}

export function safelyClearRenderedNotification(
    html,
    { expectedCard = null } = {}
) {
    const container = getChatContentContainer(html);

    if (!container) return false;

    const record = renderedCards.get(container);

    if (!record) return false;

    if (expectedCard && record.card !== expectedCard) {
        return false;
    }

    let restoreFallback = false;

    try {
        const message = game.messages?.get(record.messageId);

        restoreFallback = Boolean(
            message &&
            message.id === record.messageId &&
            ownsRenderedNotification(
                message,
                container,
                record.card
            )
        );
    } catch (error) {
        restoreFallback = false;
    }

    return clearRenderedNotification(
        container,
        { restoreFallback }
    );
}

export function getChatRenderDiagnostics(html) {
    const container = getChatContentContainer(html);

    const record = container
        ? renderedCards.get(container)
        : null;

    return {
        containerPresent: Boolean(container),
        tracked: Boolean(record),
        lifecycle: record
            ? getNotificationLifecycleDiagnostics(record.card)
            : null,
        messageId: record?.messageId ?? null,
        cardPresent: Boolean(
            record &&
            record.card.parentNode === container
        ),
        connected: record?.card.isConnected ?? false,
        natural: record?.card.dataset.imNatural ?? null,
        theme: record?.card.dataset.imTheme ?? null,
        phase: record?.card.dataset.imAnimationPhase ?? null,
        svgPresent: Boolean(
            record?.card.querySelector("svg")
        ),
        particleCount: record?.card.querySelectorAll(
            ".im-celebration-particle"
        ).length ?? 0
    };
}