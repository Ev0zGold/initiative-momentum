# Initiative Momentum

Public alpha, v0.1.0-alpha.3 — Matthew Figuerado

Initiative Momentum is a homebrew house rule. Natural 20 - Combat Ready: the first attack has advantage. Natural 1 - Caught Off Guard: the first attack has disadvantage. I created this module to automate that process for ease of play and quality of life.

- Natural 20 on initiative: advantage on the first attack roll of combat.
- Natural 1 on initiative: disadvantage on the first attack roll of combat.
- Other natural results: no momentum.

Momentum is applied even when the user selects Normal on the attack dialog. Advantage and disadvantage cancel when both apply. Combat must have started before the automatic attack rule is used.

## Compatibility and setup

- Baseline live-tested versions: Foundry VTT 14.368 and dnd5e 6.0.5.
- Enable the module for the world and leave Initiative Momentum enabled in the world settings.
- Keep an active GM online and use native, chat-posted attacks.
- Use public initiative rolls for visible, token-backed combatants. Begin Combat before attacking.
- Do not use alongside Shattered Realms Automation (legacy conflicting module).

The UI includes combat tracker, token and character sheet indicators and animated natural-roll notifications. Client settings allow animation intensity, pause and continuous settled animation preferences.

## Alpha limitations

- Private, blind, hidden and tokenless initiative rolls are not automated in this candidate, to avoid exposing secret outcomes via shared combatant state. The GM must adjudicate these manually. A qualifying new private initiative clears older shared momentum rather than storing the private result.
- Use public chat-posted attacks. Secret/self rolls and attacks without chat messages have not been certified.
- Actors with multiple combatant entries can be ambiguous; the service fails closed instead of guessing.
- Rapid or simultaneous attacks across clients, unusual attack workflows, combat resets, and third-party automation compatibility are not certified.
- Only the versions listed above have been runtime-tested. Custom sheets and other versions are unverified.
- Alpha.2 passed native Foundry regression testing for startup registration, initiative privacy, attack modification and momentum consumption. Simultaneous attacks and additional multiplayer edge cases remain under testing.

For upgrades from an earlier alpha, end any existing combat before switching builds. Do not enable the legacy module at the same time.

## License

MIT. See LICENSE. This license applies to the module's original code; Foundry VTT, D&D5e system assets and third-party intellectual property remain subject to their respective terms.
