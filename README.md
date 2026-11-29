[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Dikac17/ember-clash-arena/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Dikac17/ember-clash-arena/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# EMBER CLASH — Two-Player Arena Fighter

An original two-player fighting game on a neon rooftop dojo at dusk. **Ember**, the crimson fire brawler, faces **Tempest**, the deep-blue storm striker, in a best-of-3, 60-second rounds. Each fighter has three attacks with distinct reach and recovery — a quick jab, a long roundhouse kick, and a ranged special (fireball / storm bolt) — plus blocking, jumping and crouching. Hits land with hit-stop, sparks, screen shake, damage numbers and a slow-motion K.O.

## Controls

| | Player 1 — Ember | Player 2 — Tempest |
|---|---|---|
| Move | A / D | Arrow Left / Right |
| Jump | W | Arrow Up |
| Crouch | S | Arrow Down |
| Jab (fast, short) | F | `,` or Numpad 1 |
| Roundhouse (long, slow) | G | `.` or Numpad 2 |
| Special projectile | H | `/` or Numpad 3 |

Hold away from your opponent to block. First to win 2 rounds takes the match — press R (or click) for a rematch. Menus work with mouse or keyboard.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
npx serve game
# or
python3 -m http.server --directory game
# then open http://localhost:8000
```

To build the make.fun hand-in directory (writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

No network is used by the game: all code, art and sound are local (WebAudio synth for effects and music), and it runs fully offline.

<sub>Entered on [make.fun](https://make.fun/?ref=1xzg4p72&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
