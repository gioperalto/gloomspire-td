# Gloomspire TD

A gothic auto-battler for Spawn. Build a monster court on a 5×8 courtyard and defend the Elder Heart in Solo, 1v1 or 2v2. In Goblin Mode, mine underground and bank treasure for account XP. Another miner might cross your path. Only what’s still in your sack can be stolen.

## Development

The first playable target is the Vampire Court. Source checkpoints belong in `game/`, with the rules separated from Spawn's WebGPU renderer. Run `node --test` from that directory with Node 24. Use `spawn preview --check` in an authorized Spawn game clone to check the native build.

See [development milestones](docs/milestones.md) for the testing and delivery criteria.
