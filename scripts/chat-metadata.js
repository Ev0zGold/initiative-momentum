import { MODULE_ID } from "./constants.js";

export const NOTIFICATION_SCHEMA_VERSION = 1;

export const NOTIFICATION_FLAG = "notification";

export const METADATA_LIMITS = Object.freeze({
    ACTOR_NAME: 200,
    DOCUMENT_ID: 16
});

function isDocumentId(value) {
    return (
        typeof value === "string" &&
        /^[A-Za-z0-9]{16}$/.test(value)
    );
}

export function validateNotificationMetadata(data) {
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        return false;
    }

    if (data.version !== NOTIFICATION_SCHEMA_VERSION) {
        return false;
    }

    if (![20, 1].includes(data.natural)) {
        return false;
    }

    if (
        typeof data.actorName !== "string" ||
        data.actorName.trim().length === 0 ||
        data.actorName.length > METADATA_LIMITS.ACTOR_NAME
    ) {
        return false;
    }

    if (
        !Number.isSafeInteger(data.createdAt) ||
        data.createdAt <= 0
    ) {
        return false;
    }

    if (!isDocumentId(data.sourceMessageId)) {
        return false;
    }

    if (!isDocumentId(data.combatId)) {
        return false;
    }

    if (!isDocumentId(data.combatantId)) {
        return false;
    }

    return true;
}

export function createNotificationMetadata({
    natural,
    actorName,
    sourceMessageId,
    combatId,
    combatantId,
    createdAt = Date.now()
} = {}) {
    const metadata = {
        version: NOTIFICATION_SCHEMA_VERSION,
        natural,
        actorName:
            typeof actorName === "string"
                ? actorName.trim()
                : actorName,
        createdAt,
        sourceMessageId,
        combatId,
        combatantId
    };

    if (!validateNotificationMetadata(metadata)) {
        return null;
    }

    return Object.freeze(metadata);
}

export function getNotificationMetadata(message) {
    if (
        !message ||
        message.documentName !== "ChatMessage" ||
        typeof message.getFlag !== "function"
    ) {
        return null;
    }

    const data = message.getFlag(
        MODULE_ID,
        NOTIFICATION_FLAG
    );

    if (!validateNotificationMetadata(data)) {
        return null;
    }

    return Object.freeze({
        version: data.version,
        natural: data.natural,
        actorName: data.actorName.trim(),
        createdAt: data.createdAt,
        sourceMessageId: data.sourceMessageId,
        combatId: data.combatId,
        combatantId: data.combatantId
    });
}

export function createNotificationFlags(metadata) {
    if (!validateNotificationMetadata(metadata)) {
        return null;
    }

    return {
        [MODULE_ID]: {
            [NOTIFICATION_FLAG]: {
                version: metadata.version,
                natural: metadata.natural,
                actorName: metadata.actorName.trim(),
                createdAt: metadata.createdAt,
                sourceMessageId: metadata.sourceMessageId,
                combatId: metadata.combatId,
                combatantId: metadata.combatantId
            }
        }
    };
}