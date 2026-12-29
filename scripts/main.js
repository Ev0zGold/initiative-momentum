import { registerAttackAutomation, attackAutomationRegistered, getAttackAutomationDiagnostics } from "./attack-automation.js";
import {
    registerInitiativeAutomation,
    initiativeAutomationRegistered,
    getInitiativeAutomationDiagnostics
} from "./initiative-automation.js";

import {
    registerChatRenderHooks,
    chatRenderHooksRegistered,
    getChatRenderHookDiagnostics
} from "./chat-render-hooks.js";

import {
    registerCelebrationPreviewHooks,
    celebrationPreviewHooksRegistered,
    refreshCelebrationPreviews,
    getCelebrationPreviewHookDiagnostics
} from "./chat-preview-hooks.js";

import {
    registerChatSettings,
    chatSettingsRegistered,
    getChatPreferences,
    getChatSettingsDiagnostics
} from "./chat-settings.js";

import {
    registerSheetHooks,
    sheetHooksRegistered,
    refreshSheetVisuals,
    getSheetHookDiagnostics
} from "./sheet-hooks.js";
/**
 * Initiative Momentum
 * Main Module Entry Point
 */

import {
    MODULE_ID,
    MODULE_TITLE,
    MODULE_VERSION
} from "./constants.js";

import {
    checkCompatibility,
    reportCompatibility
} from "./compatibility.js";

import {
    registerSettings,
    isEnabled,
    notificationsEnabled,
    debugEnabled
} from "./settings.js";

import {
    getMomentum
} from "./momentum-state.js";

import {
    registerVisualHooks,
    visualHooksRegistered,
    refreshCombatTrackers
} from "./visual-hooks.js";

import {
    registerTokenHooks,
    tokenHooksRegistered,
    refreshTokenVisuals,
    getTokenHookDiagnostics
} from "./token-hooks.js";

/**
 * Initialize module settings.
 */
Hooks.once("init", () => {
    console.info(
        `${MODULE_TITLE} | Initializing v${MODULE_VERSION}`
    );

    registerSettings();
    registerChatSettings();
});

/**
 * Initialize compatible module services.
 */
Hooks.once("ready", () => {
    const compatibility = reportCompatibility();

    const module = game.modules.get(MODULE_ID);

    module.api = Object.freeze({
    getAttackDiagnostics() {
      return getAttackAutomationDiagnostics();
    },
    attackAutomationRegistered() {
      return attackAutomationRegistered();
    },
        getInitiativeDiagnostics() {
            return getInitiativeAutomationDiagnostics();
        },

        initiativeAutomationRegistered() {
            return initiativeAutomationRegistered();
        },

        chatRenderHooksRegistered() {
            return chatRenderHooksRegistered();
        },

        getChatRenderDiagnostics() {
            return getChatRenderHookDiagnostics();
        },

        celebrationPreviewHooksRegistered() {
            return celebrationPreviewHooksRegistered();
        },

        getCelebrationPreviewDiagnostics() {
            return getCelebrationPreviewHookDiagnostics();
        },

        refreshCelebrationPreviews() {
            if (!checkCompatibility().compatible) {
                return 0;
            }

            if (!celebrationPreviewHooksRegistered()) {
                return 0;
            }

            return refreshCelebrationPreviews();
        },

        getChatPreferences() {
            return getChatPreferences();
        },

        getChatSettingsDiagnostics() {
            return getChatSettingsDiagnostics();
        },

        chatSettingsRegistered() {
            return chatSettingsRegistered();
        },

        version: MODULE_VERSION,

        getDiagnostics() {
            return {
                moduleId: MODULE_ID,
                version: MODULE_VERSION,

                compatibility: checkCompatibility(),

                settings: {
                    enabled: isEnabled(),
                    notifications: notificationsEnabled(),
                    debug: debugEnabled()
                },

                services: {
                    combatTrackerVisuals:
                        visualHooksRegistered(),

                    tokenVisuals: tokenHooksRegistered(), sheetVisuals: sheetHooksRegistered()
                },

                chatPreview: getCelebrationPreviewHookDiagnostics(),
            chatSettings: getChatSettingsDiagnostics(),
            chatRendering: getChatRenderHookDiagnostics(),
            automationRegistered: initiativeAutomationRegistered() && attackAutomationRegistered()
            };
        },

        getCombatantMomentum(combatant) {
            const state = getMomentum(combatant);

            return state ? { ...state } : null;
        },

        refreshVisuals() {
            if (!checkCompatibility().compatible) {
                return 0;
            }

            if (!visualHooksRegistered()) {
                return 0;
            }

            return refreshCombatTrackers();
        },

        refreshTokenVisuals() {
            if (!checkCompatibility().compatible) {
                return 0;
            }

            if (!tokenHooksRegistered()) {
                return 0;
            }

            return refreshTokenVisuals();
        },

        getTokenDiagnostics() {
            return getTokenHookDiagnostics();
        },

        refreshSheetVisuals() {
    if (!checkCompatibility().compatible) return 0;
    if (!sheetHooksRegistered()) return 0;
    return refreshSheetVisuals();
},

getSheetDiagnostics() {
    return getSheetHookDiagnostics();
},

refreshAllVisuals() {
            if (!checkCompatibility().compatible) {
                return {
                    combatTracker: 0, tokens: 0, sheets: 0
                };
            }

            return {
                combatTracker: visualHooksRegistered()
                    ? refreshCombatTrackers()
                    : 0,

                tokens: tokenHooksRegistered() ? refreshTokenVisuals() : 0, sheets: sheetHooksRegistered() ? refreshSheetVisuals() : 0
            };
        }
    });

    if (!compatibility.compatible) {
        console.warn(
            `${MODULE_TITLE} | Automation suspended`,
            compatibility.issues
        );

        return;
    }

    registerVisualHooks();
    registerTokenHooks();
    registerSheetHooks();
    registerCelebrationPreviewHooks();
    registerChatRenderHooks();
    registerInitiativeAutomation();
    registerAttackAutomation();

    console.info(
        `${MODULE_TITLE} | Architecture Ready`,
        module.api.getDiagnostics()
    );
});