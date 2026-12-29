/**
 * Initiative Momentum
 * Settings Registration Service
 */

import {
    MODULE_ID,
    MODULE_TITLE,
    SETTINGS
} from "./constants.js";

export function registerSettings() {

    game.settings.register(
        MODULE_ID,
        SETTINGS.ENABLED,
        {
            name: "IM.Settings.Enabled.Name",
            hint: "IM.Settings.Enabled.Hint",
            scope: "world",
            config: true,
            type: Boolean,
            default: true
        }
    );

    game.settings.register(
        MODULE_ID,
        SETTINGS.NOTIFICATIONS,
        {
            name: "IM.Settings.Notifications.Name",
            hint: "IM.Settings.Notifications.Hint",
            scope: "world",
            config: true,
            type: Boolean,
            default: true
        }
    );

    game.settings.register(
        MODULE_ID,
        SETTINGS.DEBUG,
        {
            name: "IM.Settings.Debug.Name",
            hint: "IM.Settings.Debug.Hint",
            scope: "world",
            config: true,
            type: Boolean,
            default: false
        }
    );

    console.info(
        `${MODULE_TITLE} | Settings Registered`
    );
}

export function isEnabled() {
    return game.settings.get(
        MODULE_ID,
        SETTINGS.ENABLED
    );
}

export function notificationsEnabled() {
    return game.settings.get(
        MODULE_ID,
        SETTINGS.NOTIFICATIONS
    );
}

export function debugEnabled() {
    return game.settings.get(
        MODULE_ID,
        SETTINGS.DEBUG
    );
}

export function debugLog(...args) {
    if (!debugEnabled()) return;

    console.debug(
        `${MODULE_TITLE} |`,
        ...args
    );
}