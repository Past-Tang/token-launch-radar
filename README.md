# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Past-Tang/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Past-Tang/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

EPOCH v3 Token Launch Radar: empirically calibrated two-stage pre-token valuation refit live in the browser (`dashboard/model.js`) with verified `board.json` checksum, dual held-out evidence courts with placebo controls (Stage 1 Huber IRLS log-TVL + L2-shrunk sector: walk-forward ×2.15 median miss vs ×4.00 flat, empirical LOO range coverage 47%/78% on P25-P75/P10-P90; Stage 2 6-term monotone survival hazard: 10-fold CV AUC 0.825 / Brier 0.171 vs 0.247 base), 200 seeded Huber bootstrap rank ranges, 758-protocol accounting, and 8-step chain-costed farm plans with 4% T-bill carry across all 198 pre-token DeFi protocols.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=bv1rt5p8&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
