# Gloomspire TD

A gothic auto-battler for Spawn. Build a monster court on a six-by-ten courtyard, hire goblin miners, and defend the Elder Heart against a human crusade. In Reflex mode, curses come back to fight you.

## Development

The first playable target is the Vampire Court. Source checkpoints belong in `game/`, with the rules separated from Spawn's WebGPU renderer. Run `node --test` from that directory with Node 24. Use `spawn preview --check` in an authorized Spawn game clone to check the native build.

See [development milestones](docs/milestones.md) for the testing and delivery criteria.
