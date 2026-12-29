/**
 * Initiative Momentum
 * Battle Map Token Visual Service
 */

import { MODES } from "./constants.js";
import { getMomentum } from "./momentum-state.js";
import { isEnabled, debugLog } from "./settings.js";

const BADGE_NAME = "initiative-momentum-token-badge";

const COLORS = Object.freeze({
    ADVANTAGE: 0xE8B85C,
    DISADVANTAGE: 0xED6464,
    BACKGROUND: 0x17191E
});

const overlays = new Map();

/**
 * Create a non-interactive PIXI momentum badge.
 */
export function createTokenBadge(mode) {
    if (
        mode !== MODES.ADVANTAGE &&
        mode !== MODES.DISADVANTAGE
    ) {
        return null;
    }

    const advantage = mode === MODES.ADVANTAGE;

    const color = advantage
        ? COLORS.ADVANTAGE
        : COLORS.DISADVANTAGE;

    const badge = new PIXI.Graphics();

    badge.name = BADGE_NAME;
    badge.eventMode = "none";
    badge.interactiveChildren = false;

    badge.lineStyle(2, color, 1);
    badge.beginFill(COLORS.BACKGROUND, 0.95);
    badge.drawCircle(0, 0, 12);
    badge.endFill();

    badge.lineStyle(2.5, color, 1);

    for (const offset of [-3, 3]) {
        if (advantage) {
            badge.moveTo(-5, offset + 2);
            badge.lineTo(0, offset - 3);
            badge.lineTo(5, offset + 2);
        } else {
            badge.moveTo(-5, offset - 2);
            badge.lineTo(0, offset + 3);
            badge.lineTo(5, offset - 2);
        }
    }

    return badge;
}

/**
 * Position and scale a badge relative to its token.
 */
export function positionTokenBadge(token, badge) {
    if (!token || !badge || badge.destroyed) {
        return false;
    }

    const dimension = Math.min(token.w, token.h);

    if (!Number.isFinite(dimension) || dimension <= 0) {
        return false;
    }

    const scale = Math.min(
        1.5,
        dimension / 100
    );

    badge.scale.set(scale);

    badge.position.set(
        token.w - (12 * scale),
        12 * scale
    );

    return true;
}

/**
 * Remove a token's module-owned badge.
 */
export function removeTokenIndicator(token) {
    if (!token) return false;

    const entry = overlays.get(token);

    overlays.delete(token);

    if (!entry) return false;

    const badge = entry.badge;

    if (!badge.destroyed) {
        badge.parent?.removeChild(badge);
        badge.destroy();
    }

    return true;
}

/**
 * Remove all module-owned token indicators.
 */
export function clearTokenIndicators() {
    let removed = 0;

    for (const token of Array.from(overlays.keys())) {
        if (removeTokenIndicator(token)) {
            removed++;
        }
    }

    return removed;
}

/**
 * Resolve a unique combatant for a canvas token.
 */
export function resolveTokenCombatant(
    token,
    combat = game.combat
) {
    if (!token || !combat?.combatants) {
        return null;
    }

    const sceneId = token.document?.parent?.id;

    if (!sceneId) return null;

    const matches = Array.from(combat.combatants)
        .filter(combatant => {
            const combatantScene =
                combatant.sceneId ??
                combatant.token?.parent?.id ??
                combat.scene?.id;

            return (
                combatant.tokenId === token.id &&
                combatantScene === sceneId
            );
        });

    return matches.length === 1
        ? matches[0]
        : null;
}

/**
 * Determine whether a token may display an indicator.
 */
export function canDisplayTokenIndicator(token) {
    if (!token || token.destroyed) return false;

    if (!canvas.ready || !isEnabled()) {
        return false;
    }

    if (!token.visible || token.isVisible === false) {
        return false;
    }

    if (!game.user.isGM && token.document?.hidden) {
        return false;
    }

    return true;
}

/**
 * Synchronize a token badge with combatant momentum.
 */
export function renderTokenIndicator(
    token,
    combat = game.combat
) {
    if (!canDisplayTokenIndicator(token)) {
        removeTokenIndicator(token);
        return false;
    }

    const combatant = resolveTokenCombatant(
        token,
        combat
    );

    if (!combatant || (
        !game.user.isGM && combatant.hidden
    )) {
        removeTokenIndicator(token);
        return false;
    }

    const state = getMomentum(combatant);

    if (!state) {
        removeTokenIndicator(token);
        return false;
    }

    const existing = overlays.get(token);

    if (
        existing &&
        existing.mode === state.mode &&
        !existing.badge.destroyed &&
        existing.badge.parent === token
    ) {
        if (!positionTokenBadge(token, existing.badge)) {
            removeTokenIndicator(token);
            return false;
        }

        return true;
    }

    removeTokenIndicator(token);

    const badge = createTokenBadge(state.mode);

    if (!badge) return false;

    if (!positionTokenBadge(token, badge)) {
        badge.destroy();
        return false;
    }

    try {
        token.addChild(badge);

        overlays.set(token, {
            badge,
            mode: state.mode,
            combatantId: combatant.id
        });

        return true;

    } catch (error) {
        badge.parent?.removeChild(badge);
        badge.destroy();

        debugLog("Token badge attachment failed", error);

        return false;
    }
}

/**
 * Synchronize all tokens on the current canvas.
 */
export function refreshTokenIndicators() {
    if (!canvas.ready || !isEnabled()) {
        clearTokenIndicators();
        return 0;
    }

    const tokens = Array.from(
        canvas.tokens?.placeables ?? []
    );

    const activeTokens = new Set(tokens);

    for (const token of Array.from(overlays.keys())) {
        if (!activeTokens.has(token)) {
            removeTokenIndicator(token);
        }
    }

    let rendered = 0;

    for (const token of tokens) {
        if (renderTokenIndicator(token)) {
            rendered++;
        }
    }

    debugLog("Token indicators refreshed", rendered);

    return rendered;
}

/**
 * Return diagnostic information without exposing graphics.
 */
export function getTokenVisualDiagnostics() {
    return {
        overlayCount: overlays.size,

        overlays: Array.from(overlays.entries())
            .map(([token, entry]) => ({
                tokenId: token.id,
                combatantId: entry.combatantId,
                mode: entry.mode,
                attached: entry.badge.parent === token,
                destroyed: entry.badge.destroyed
            }))
    };
}