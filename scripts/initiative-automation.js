import {
    MODULE_ID,
    MODULE_TITLE
} from "./constants.js";

import {
    checkCompatibility
} from "./compatibility.js";

import {
    isEnabled,
    notificationsEnabled,
    debugLog
} from "./settings.js";

import {
    getNaturalD20
} from "./roll-utils.js";

import {
    resolveInitiativeCombatant
} from "./combatant-utils.js";

import {
    assignMomentum,
    clearMomentum
} from "./momentum-state.js";

import {
    createNotificationMetadata,
    createNotificationFlags,
    getNotificationMetadata
} from "./chat-metadata.js";

let registered = false;
let hookId = null;

const processed = new Set();
const queues = new Map();

const counters = {
    received: 0,
    processed: 0,
    assigned: 0,
    neutral: 0,
    notifications: 0,
    privateSuppressed: 0,
    duplicates: 0,
    ignored: 0,
    errors: 0
};

function isAuthority() {
    return game.user?.isGM === true &&
        game.users.activeGM?.id === game.user.id;
}

function canProcess() {
    return isAuthority() &&
        checkCompatibility().compatible &&
        isEnabled();
}

function resolveUniqueCombatant(message) {
    const matches = [];

    for (const combat of game.combats.contents) {
        const combatant = resolveInitiativeCombatant(
            message,
            combat
        );

        if (combatant) matches.push(combatant);
    }

    return matches.length === 1
        ? matches[0]
        : null;
}

// Momentum is stored on shared combatant documents. Do not persist
// initiative outcomes from secret rolls or hidden/tokenless combatants.
function isPublicInitiative(message, combatant) {
    return message.isContentVisible === true &&
        message.blind !== true &&
        Array.isArray(message.whisper) &&
        message.whisper.length === 0 &&
        combatant.hidden !== true &&
        combatant.token?.hidden !== true &&
        Boolean(combatant.token);
}

function canAnnounce(message, combatant) {
    return notificationsEnabled() &&
        isPublicInitiative(message, combatant);
}

function notificationExists(sourceMessageId) {
    return game.messages.contents.some(message =>
        message.author?.isGM === true &&
        getNotificationMetadata(message)
            ?.sourceMessageId === sourceMessageId
    );
}

async function announce(message, combatant, natural) {
    if (!canAnnounce(message, combatant)) {
        counters.privateSuppressed++;
        return;
    }

    if (notificationExists(message.id)) {
        counters.duplicates++;
        return;
    }

    const metadata = createNotificationMetadata({
        natural,
        actorName: combatant.name,
        sourceMessageId: message.id,
        combatId: combatant.parent.id,
        combatantId: combatant.id,
        createdAt: Date.now()
    });

    if (!metadata) {
        throw new Error("Notification metadata invalid.");
    }

    const content = natural === 20
        ? "<p><strong>Initiative Momentum</strong>: Natural 20. Advantage on the first attack roll.</p>"
        : "<p><strong>Initiative Fumble</strong>: Natural 1. Disadvantage on the first attack roll.</p>";

    const notification = await ChatMessage.create({
        content,
        speaker: { alias: "Initiative Momentum" },
        whisper: [],
        blind: false,
        flags: createNotificationFlags(metadata)
    });

    if (!notification) {
        throw new Error("Notification creation failed.");
    }

    counters.notifications++;
}

async function processInitiative(message, combatant) {
    if (!canProcess()) return;

    const current = game.combats.get(
        combatant.parent?.id
    )?.combatants.get(combatant.id);

    if (!current || current.initiative == null) {
        counters.ignored++;
        return;
    }

    if (message.rolls.length !== 1) {
        counters.ignored++;
        return;
    }

    const natural = getNaturalD20(message.rolls[0]);

    if (natural === null) {
        counters.ignored++;
        return;
    }

    if (!isPublicInitiative(message, current)) {
        // A new private initiative supersedes any earlier public momentum,
        // but its outcome must not be saved in publicly replicated flags.
        await clearMomentum(current);
        counters.privateSuppressed++;
        counters.ignored++;
        return;
    }

    const state = await assignMomentum(current, natural);

    counters.processed++;

    if (state) {
        counters.assigned++;

        if (canProcess() && notificationsEnabled()) {
            await announce(message, current, natural);
        }
    } else {
        counters.neutral++;
    }

    debugLog("Initiative processed", {
        messageId: message.id,
        combatantId: current.id,
        natural,
        state
    });
}

function handleInitiative(message) {
    if (!message?.flags?.core?.initiativeRoll) return;
    if (!canProcess()) return;

    counters.received++;

    if (processed.has(message.id)) {
        counters.duplicates++;
        return;
    }

    const combatant = resolveUniqueCombatant(message);

    if (!combatant ||
        !message.author ||
        !Array.isArray(message.rolls)) {
        counters.ignored++;
        return;
    }

    if (!message.author.isGM &&
        !combatant.actor?.testUserPermission(
            message.author,
            "OWNER"
        )) {
        counters.ignored++;
        return;
    }

    processed.add(message.id);

    const key = combatant.uuid;
    const previous = queues.get(key) ?? Promise.resolve();

    const task = previous
        .then(() => processInitiative(message, combatant))
        .catch(error => {
            counters.errors++;
            console.error(
                `${MODULE_TITLE} | Initiative automation`,
                error
            );
        });

    queues.set(key, task);

    void task.finally(() => {
        if (queues.get(key) === task) {
            queues.delete(key);
        }
    });
}

export function registerInitiativeAutomation() {
    if (registered) return false;

    hookId = Hooks.on(
        "createChatMessage",
        handleInitiative
    );

    registered = true;

    return true;
}

export function initiativeAutomationRegistered() {
    return registered;
}

export function getInitiativeAutomationDiagnostics() {
    return {
        registered,
        hookId,
        authority: isAuthority(),
        processedMessages: processed.size,
        pendingCombatants: queues.size,
        ...counters
    };
}