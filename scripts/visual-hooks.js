/**
 * Initiative Momentum
 * Combat Tracker Visual Hook Service
 */

import {
    getTrackerRoot,
    renderMomentumIndicators,
    clearMomentumIndicators
} from "./momentum-visuals.js";

import { debugLog } from "./settings.js";

let registered = false;
let refreshQueued = false;

const trackers = new Set();

/**
 * Render indicators for a native combat tracker.
 */
function renderTracker(app, element) {
    const root = getTrackerRoot(
        element ?? app?.element
    );

    if (!root) return 0;

    const combat = app?.viewed ?? game.combat;

    return renderMomentumIndicators(root, combat);
}

/**
 * Refresh all known, currently rendered trackers.
 */
export function refreshCombatTrackers() {
    if (ui.combat) {
        trackers.add(ui.combat);
    }

    let rendered = 0;

    for (const app of trackers) {
        const root = getTrackerRoot(app?.element);

        if (!root?.isConnected) {
            trackers.delete(app);
            continue;
        }

        rendered += renderTracker(app, root);
    }

    debugLog("Combat tracker visuals refreshed", rendered);

    return rendered;
}

/**
 * Consolidate multiple document updates into one refresh.
 */
function queueRefresh() {
    if (refreshQueued) return;

    refreshQueued = true;

    requestAnimationFrame(() => {
        refreshQueued = false;

        try {
            refreshCombatTrackers();
        } catch (error) {
            console.error(
                "Initiative Momentum | Visual refresh failed",
                error
            );
        }
    });
}

/**
 * Register native Foundry visual lifecycle hooks.
 */
export function registerVisualHooks() {
    if (registered) return false;

    registered = true;

    const onRender = (app, element) => {
        trackers.add(app);
        queueRefresh();
    };

    Hooks.on("renderCombatTracker", onRender);
    Hooks.on("renderCombatTracker5e", onRender);

    Hooks.on("updateCombatant", queueRefresh);
    Hooks.on("createCombatant", queueRefresh);
    Hooks.on("deleteCombatant", queueRefresh);

    Hooks.on("createCombat", queueRefresh);
    Hooks.on("updateCombat", queueRefresh);
    Hooks.on("deleteCombat", queueRefresh);

    Hooks.on("updateSetting", queueRefresh);

    Hooks.on("closeCombatTracker", app => {
        clearMomentumIndicators(app?.element);
        trackers.delete(app);
    });

    Hooks.on("closeCombatTracker5e", app => {
        clearMomentumIndicators(app?.element);
        trackers.delete(app);
    });

    queueRefresh();

    debugLog("Visual hooks registered");

    return true;
}

/**
 * Expose visual registration status for diagnostics.
 */
export function visualHooksRegistered() {
    return registered;
}