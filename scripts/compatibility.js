/**
 * Initiative Momentum
 * Compatibility and Conflict Detection
 */

import {
    MODULE_TITLE,
    LEGACY_MODULE_ID,
    COMPATIBILITY
} from "./constants.js";

export function checkCompatibility() {
    const issues = [];

    const foundryVersion =
        game.release?.version ?? game.version;

    const systemId = game.system?.id;
    const systemVersion = game.system?.version;

    const isNewer = foundry.utils.isNewerVersion;

    if (
        !foundryVersion ||
        isNewer(
            COMPATIBILITY.MINIMUM_FOUNDRY,
            foundryVersion
        )
    ) {
        issues.push("FOUNDRY_VERSION");
    }

    if (systemId !== COMPATIBILITY.SYSTEM) {
        issues.push("UNSUPPORTED_SYSTEM");
    } else if (
        !systemVersion ||
        isNewer(
            COMPATIBILITY.MINIMUM_SYSTEM,
            systemVersion
        )
    ) {
        issues.push("SYSTEM_VERSION");
    }

    const legacyModule =
        game.modules.get(LEGACY_MODULE_ID);

    if (legacyModule?.active) {
        issues.push("LEGACY_MODULE_CONFLICT");
    }

    return {
        compatible: issues.length === 0,
        foundryVersion,
        systemId,
        systemVersion,
        issues
    };
}

export function reportCompatibility() {
    const result = checkCompatibility();

    if (result.compatible) {
        console.info(
            `${MODULE_TITLE} | Compatibility PASS`,
            result
        );
    } else {
        console.warn(
            `${MODULE_TITLE} | Compatibility FAIL`,
            result
        );
    }

    return result;
}