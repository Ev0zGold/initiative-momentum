/**
 * Initiative Momentum
 * Token Visual Lifecycle Hook Service
 */

import {
    refreshTokenIndicators,
    clearTokenIndicators,
    removeTokenIndicator,
    getTokenVisualDiagnostics
} from "./token-visuals.js";

import { debugLog } from "./settings.js";

let registered = false;
let refreshQueued = false;
let canvasAvailable = false;
let refreshGeneration = 0;

/**
 * Refresh indicators only when the canvas is available.
 */
export function refreshTokenVisuals() {
    if (!canvasAvailable || !canvas.ready) {
        clearTokenIndicators();
        return 0;
    }

    return refreshTokenIndicators();
}

/**
 * Consolidate multiple refresh requests.
 */
function queueRefresh() {
    if (!canvasAvailable || refreshQueued) {
        return;
    }

    refreshQueued = true;

    const generation = refreshGeneration;

    requestAnimationFrame(() => {
        if (generation !== refreshGeneration) {
            return;
        }

        refreshQueued = false;

        if (!canvasAvailable || !canvas.ready) {
            return;
        }

        try {
            refreshTokenVisuals();
        } catch (error) {
            console.error(
                "Initiative Momentum | Token refresh failed",
                error
            );
        }
    });
}

/**
 * Invalidate pending refreshes and remove overlays.
 */
function resetCanvasVisuals() {
    canvasAvailable = false;
    refreshQueued = false;
    refreshGeneration++;

    const removed = clearTokenIndicators();

    debugLog("Canvas token indicators cleared", removed);
}

/**
 * Register automatic token visual lifecycle hooks.
 */
export function registerTokenHooks() {
    if (registered) return false;

    registered = true;
    canvasAvailable = Boolean(canvas.ready);

    // Canvas lifecycle.
    Hooks.on("canvasReady", () => {
        canvasAvailable = true;
        queueRefresh();
    });

    Hooks.on("canvasTearDown", resetCanvasVisuals);

    // Combatant lifecycle.
    Hooks.on("createCombatant", queueRefresh);
    Hooks.on("updateCombatant", queueRefresh);
    Hooks.on("deleteCombatant", queueRefresh);

    // Encounter lifecycle.
    Hooks.on("createCombat", queueRefresh);
    Hooks.on("updateCombat", queueRefresh);
    Hooks.on("deleteCombat", queueRefresh);

    // Token document lifecycle.
    Hooks.on("createToken", queueRefresh);
    Hooks.on("updateToken", queueRefresh);
    Hooks.on("deleteToken", queueRefresh);

    // Token rendering lifecycle.
    Hooks.on("drawToken", queueRefresh);
    Hooks.on("refreshToken", queueRefresh);

    Hooks.on("destroyToken", token => {
        removeTokenIndicator(token);
    });

    // Visibility and configuration changes.
    Hooks.on("sightRefresh", queueRefresh);
    Hooks.on("updateSetting", queueRefresh);

    queueRefresh();

    debugLog("Token visual hooks registered");

    return true;
}

/**
 * Return token hook registration status.
 */
export function tokenHooksRegistered() {
    return registered;
}

/**
 * Return token lifecycle diagnostics.
 */
export function getTokenHookDiagnostics() {
    return {
        registered,
        canvasAvailable,
        canvasReady: Boolean(canvas.ready),
        refreshQueued,
        refreshGeneration,
        ...getTokenVisualDiagnostics()
    };
}