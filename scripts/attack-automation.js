import { checkCompatibility } from "./compatibility.js";
import { isEnabled } from "./settings.js";
import { getMomentum, clearMomentum } from "./momentum-state.js";
import { resolveCombatant } from "./combatant-utils.js";

let registered = false;
let configurationHook = null;
let consumptionHook = null;

const pending = new Map();
const processing = new Map();
const processed = new Set();

const stats = {
  configured: 0,
  applied: 0,
  cancelledOpposition: 0,
  consumed: 0,
  duplicates: 0,
  stale: 0,
  rejected: 0,
  ignored: 0,
  errors: 0
};

function available() {
  return checkCompatibility().compatible && isEnabled();
}

function authority() {
  return game.user?.isGM === true &&
    game.users.activeGM?.id === game.user.id;
}

function sameState(state, marker) {
  return state &&
    state.combatId === marker.combatId &&
    state.combatantId === marker.combatantId &&
    state.assignedAt === marker.assignedAt &&
    state.mode === marker.mode;
}

function configureAttack(rolls, config, dialog, message) {
  try {
    if (!available()) return;

    const combat = game.combat;
    const actor = config?.subject?.actor;
    const roll = rolls?.[0];

    if (!combat?.started || !actor || !roll || roll._evaluated) return;

    const matches = combat.combatants.filter(
      c => c.actor?.uuid === actor.uuid
    );

    if (matches.length !== 1) return;

    const combatant = matches[0];
    const state = getMomentum(combatant);

    if (!state) return;

    if (!actor.isOwner && !game.user.isGM) return;

    if (!game.users.activeGM || message?.create === false) {
      ui.notifications.warn(
        "Initiative Momentum requires an active GM and a chat-posted attack."
      );
      return;
    }

    const key = `${combat.id}:${combatant.id}`;
    const previous = pending.get(key);

    if (
      previous?.assignedAt === state.assignedAt &&
      Date.now() - previous.time < 30000
    ) {
      stats.duplicates++;
      ui.notifications.warn(
        "Initiative Momentum is awaiting confirmation of the previous attack."
      );
      return;
    }

    const options = roll.options;

    if (!options || typeof roll.configureModifiers !== "function") return;

    stats.configured++;

    const advantage =
      options.advantageMode === 1 ||
      options.advantage === true ||
      state.mode === "advantage";

    const disadvantage =
      options.advantageMode === -1 ||
      options.disadvantage === true ||
      state.mode === "disadvantage";

    const finalMode =
      advantage === disadvantage ? 0 : advantage ? 1 : -1;

    options.advantage = advantage;
    options.disadvantage = disadvantage;
    options.advantageMode = finalMode;

    roll.configureModifiers();

    roll.options.imMomentum = {
      version: 1,
      combatId: combat.id,
      combatantId: combatant.id,
      assignedAt: state.assignedAt,
      mode: state.mode,
      finalMode
    };

    pending.set(key, {
      assignedAt: state.assignedAt,
      time: Date.now()
    });

    stats.applied++;

    if (advantage && disadvantage) {
      stats.cancelledOpposition++;
    }
  } catch (error) {
    stats.errors++;
    console.error("Initiative Momentum | Attack configuration", error);
  }
}

async function consumeAttack(message) {
  if (!available() || !authority()) return;

  const roll = message.rolls?.[0];
  const marker = roll?.options?.imMomentum;

  if (!marker) return;

  try {
    if (processed.has(message.id)) {
      stats.duplicates++;
      return;
    }

    if (
      marker.version !== 1 ||
      !Number.isSafeInteger(marker.assignedAt) ||
      !["advantage", "disadvantage"].includes(marker.mode) ||
      ![-1, 0, 1].includes(marker.finalMode) ||
      roll.options.advantageMode !== marker.finalMode ||
      !(roll._evaluated === true || roll.evaluated === true) ||
      !(roll.options.rollType === "attack" || message.type === "attack")
    ) {
      stats.rejected++;
      return;
    }

    const combat = game.combats.get(marker.combatId);
    const combatant = combat?.combatants.get(marker.combatantId);

    if (
      !combat?.started ||
      !combatant ||
      resolveCombatant(combat, message.speaker)?.id !== combatant.id
    ) {
      stats.rejected++;
      return;
    }

    const author = game.users.get(
      message.author?.id ?? message.user?.id ?? message.user
    );

    if (
      !author ||
      !(author.isGM || combatant.actor?.testUserPermission(author, "OWNER"))
    ) {
      stats.rejected++;
      return;
    }

    processed.add(message.id);

    if (processed.size > 1000) {
      processed.delete(processed.values().next().value);
    }

    const key = `${combat.id}:${combatant.id}`;

    const task = (processing.get(key) ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        if (!authority() || !available()) return;

        const current = getMomentum(combatant);

        if (!sameState(current, marker)) {
          stats.stale++;
          return;
        }

        await clearMomentum(combatant);

        pending.delete(key);
        stats.consumed++;
      });

    processing.set(key, task);

    try {
      await task;
    } finally {
      if (processing.get(key) === task) processing.delete(key);
    }

  } catch (error) {
    stats.errors++;
    console.error("Initiative Momentum | Attack consumption", error);
  }
}

export function registerAttackAutomation() {
  // Hooks stay installed when the world setting is disabled.
  // Individual invocations check the current settings and compatibility.
  if (registered) return registered;

  configurationHook = Hooks.on(
    "dnd5e.postAttackRollConfiguration",
    configureAttack
  );

  consumptionHook = Hooks.on(
    "createChatMessage",
    consumeAttack
  );

  registered = true;
  return true;
}

export function attackAutomationRegistered() {
  return registered;
}

export function getAttackAutomationDiagnostics() {
  return {
    registered,
    configurationHook,
    consumptionHook,
    authority: authority(),
    processing: processing.size,
    ...stats
  };
}