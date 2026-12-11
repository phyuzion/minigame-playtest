# 🎵 Rhythm Game

A browser-based rhythm game built with vanilla HTML5 Canvas + Web Audio API — no dependencies, no build tools.

![Game Preview](https://img.shields.io/badge/status-playable-brightgreen) ![License](https://img.shields.io/badge/license-MIT-blue)

## 🎮 Demo

**▶ Play online:** [https://dybinh2k5.github.io/Rhythm-Game/](https://dybinh2k5.github.io/Rhythm-Game/)

Or open `index.html` directly in any modern browser. No server required.

## 🕹️ How to Play

Press the keys in sync with the falling notes:

| Key | Lane | Color |
|-----|------|-------|
| `D` | 1 | 🔴 Red |
| `F` | 2 | 🟢 Green |
| `J` | 3 | 🔵 Blue |
| `K` | 4 | 🟡 Yellow |

- `P` or `Esc` — Pause / Resume

## 🎵 Songs

| Song | BPM | Difficulty |
|------|-----|------------|
| 🎸 Rock Beat | 120 | ★★☆☆☆ Easy |
| 🎹 Piano Flow | 140 | ★★★☆☆ Medium |
| 🥁 Drum Frenzy | 180 | ★★★★★ Hard |

## 🏆 Scoring

| Judgment | Timing Window | Points |
|----------|--------------|--------|
| PERFECT | ≤ 50ms | 300 |
| GREAT | ≤ 100ms | 200 |
| GOOD | ≤ 150ms | 100 |
| MISS | > 150ms | 0 |

Score is multiplied by a combo bonus: `score × (1 + combo/10 × 0.1)`

### Grades
| Grade | Accuracy |
|-------|----------|
| S | ≥ 95% |
| A | ≥ 85% |
| B | ≥ 70% |
| C | ≥ 50% |
| D | < 50% |

## 🛠️ Tech Stack

- **HTML5 Canvas** — rendering notes, particles, hit zones
- **Web Audio API** — procedurally generated background music & sound effects (no audio files needed)
- **Vanilla JavaScript** — zero dependencies

## 📁 Project Structure

```
rhythm-game/
├── index.html   # Game screens & layout
├── style.css    # Dark theme UI, animations
├── game.js      # All game logic
│   ├── AudioEngine     — Web Audio sync & sound generation
│   ├── Renderer        — Canvas drawing, particles, effects
│   ├── Game            — State machine, input, scoring
│   └── generateBeatmap — Procedural note generation from BPM
└── README.md
```

## 🚀 Getting Started

```bash
git clone https://github.com/DYBInh2k5/Rhythm-Game.git
cd rhythm-game
# Open index.html in your browser
```

Or with a local server:

```bash
npx serve .
# or
python -m http.server 8080
```

## 📖 What You Learn

- **Audio sync** — Using `AudioContext.currentTime` for millisecond-accurate timing
- **Game loop** — `requestAnimationFrame` with delta time
- **Timing windows** — Judgment system based on input latency
- **Particle systems** — Simple physics (velocity + gravity)
- **Procedural generation** — Beatmaps generated from BPM patterns

## 📄 License

MIT — free to use, modify, and distribute.
