# Sliding 15-Puzzle Blitz — Fastest Optimal Solver

[![make.fun · u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012) [![rank](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/Chi1111111/makefun-sliding-puzzle-1229/rank.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012) [![reward](https://make.fun/badge/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/Chi1111111/makefun-sliding-puzzle-1229/reward.svg)](https://make.fun/bounty/u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-sliding-15-puzzle-blitz-fastest-solver-15911012)

A make.fun entry that reads a 4x4 sliding puzzle (tiles 1-15, blank 0) from stdin and prints the minimum number of single-tile slides needed to reach the solved board.

## Algorithm

A* search with an admissible heuristic: Manhattan distance plus linear conflicts (tiles reversed within their goal row or column each add two forced moves). States are packed into a BigInt key (4 bits per tile) for the best-g visited map, and the open list is a binary heap ordered by f, breaking ties toward deeper nodes. Because the heuristic never overestimates, the first goal reached is optimal. A parity check (inversions plus the blank's row from the bottom) rejects unsolvable boards immediately with `-1` instead of searching forever.

## Run

```sh
printf '2 3 7 4\n1 5 0 8\n9 6 10 12\n13 14 11 15\n' | node main.ts
# 9
```

No dependencies; Node 22 or newer runs `main.ts` directly. An already-solved board prints `0`, and a board one slide from solved prints `1`.
