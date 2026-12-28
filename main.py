#!/usr/bin/env python3
"""Optimal 15-puzzle solver.

Reads 16 integers (0-15, 0 = blank) from stdin and prints the minimum
number of single-tile slides needed to reach 1..15, 0, or -1 if the
board is unsolvable.

Method: A* search with an admissible heuristic made of the Manhattan
distance plus a linear-conflict term, so the first time the goal is
popped from the priority queue its path length is optimal.
"""

import heapq
import sys

GOAL = bytes(range(1, 16)) + b"\x00"

# Goal row / column of each tile (tile 0 is unused).
GOAL_ROW = [0] * 16
GOAL_COL = [0] * 16
for _tile in range(1, 16):
    GOAL_ROW[_tile] = (_tile - 1) // 4
    GOAL_COL[_tile] = (_tile - 1) % 4

# MANHATTAN[tile][pos]: Manhattan distance of tile sitting at pos.
MANHATTAN = [[0] * 16 for _ in range(16)]
for _tile in range(1, 16):
    for _pos in range(16):
        MANHATTAN[_tile][_pos] = (
            abs(_pos // 4 - GOAL_ROW[_tile]) + abs(_pos % 4 - GOAL_COL[_tile])
        )

# Blank positions reachable from each blank position.
NEIGHBORS = []
for _pos in range(16):
    _row, _col = _pos // 4, _pos % 4
    _moves = []
    if _row > 0:
        _moves.append(_pos - 4)
    if _row < 3:
        _moves.append(_pos + 4)
    if _col > 0:
        _moves.append(_pos - 1)
    if _col < 3:
        _moves.append(_pos + 1)
    NEIGHBORS.append(tuple(_moves))


def _line_removals(goal_coords):
    """Minimum tiles to remove so the rest are in increasing goal order.

    Equals len - (length of longest increasing subsequence). Each removed
    tile belongs to this line but is in conflict with another tile of the
    line, so it must leave the line and come back: at least two extra
    moves beyond its Manhattan distance. Counting removals (rather than
    conflict pairs) keeps the heuristic admissible.
    """
    n = len(goal_coords)
    if n < 2:
        return 0
    # Longest increasing subsequence, n <= 4 so O(n^2) is fine.
    best = [1] * n
    for i in range(n):
        for j in range(i):
            if goal_coords[j] < goal_coords[i] and best[j] + 1 > best[i]:
                best[i] = best[j] + 1
    return n - max(best)


def linear_conflict(state):
    """Extra moves forced by linear conflicts, summed over rows/columns.

    Row conflicts force extra vertical moves and column conflicts force
    extra horizontal moves, so the two sums can be added without
    double-counting.
    """
    extra = 0
    for row in range(4):
        cols = []
        base = row * 4
        for col in range(4):
            tile = state[base + col]
            if tile and GOAL_ROW[tile] == row:
                cols.append(GOAL_COL[tile])
        extra += _line_removals(cols)
    for col in range(4):
        rows = []
        for row in range(4):
            tile = state[row * 4 + col]
            if tile and GOAL_COL[tile] == col:
                rows.append(GOAL_ROW[tile])
        extra += _line_removals(rows)
    return 2 * extra


def solvable(state, blank):
    """Parity test for the 4x4 puzzle."""
    inversions = 0
    tiles = [t for t in state if t]
    for i in range(len(tiles)):
        ti = tiles[i]
        for j in range(i + 1, len(tiles)):
            if tiles[j] < ti:
                inversions += 1
    blank_row_from_bottom = 4 - blank // 4
    return (inversions % 2 == 0) == (blank_row_from_bottom % 2 == 1)


def solve(state):
    if state == GOAL:
        return 0
    blank = state.index(0)
    if not solvable(state, blank):
        return -1

    start_manhattan = sum(MANHATTAN[tile][pos] for pos, tile in enumerate(state))
    start_h = start_manhattan + linear_conflict(state)

    # Heap entries: (f, -g, state, blank, manhattan). Preferring larger g
    # on f ties drives the search toward the goal and expands fewer nodes.
    heap = [(start_h, 0, state, blank, start_manhattan)]
    best_g = {state: 0}

    # Local bindings: this loop is the hot path on hard boards.
    heappop = heapq.heappop
    heappush = heapq.heappush
    neighbors = NEIGHBORS
    manhattan_table = MANHATTAN
    conflict = linear_conflict

    while heap:
        _f, neg_g, current, blank, manhattan = heappop(heap)
        g = -neg_g
        if g != best_g.get(current):
            continue  # stale entry, a cheaper path is already known
        if current == GOAL:
            return g
        next_g = g + 1
        for target in neighbors[blank]:
            tile = current[target]
            # Slide tile into the blank; update Manhattan incrementally.
            next_manhattan = (
                manhattan - manhattan_table[tile][target] + manhattan_table[tile][blank]
            )
            buf = bytearray(current)
            buf[blank] = tile
            buf[target] = 0
            neighbour = bytes(buf)
            known = best_g.get(neighbour)
            if known is not None and known <= next_g:
                continue
            best_g[neighbour] = next_g
            h = next_manhattan + conflict(neighbour)
            heappush(
                heap, (next_g + h, -next_g, neighbour, target, next_manhattan)
            )
    return -1  # unreachable once the parity test passes


def main():
    data = sys.stdin.read().split()
    if len(data) < 16:
        return
    board = bytes(int(x) for x in data[:16])
    print(solve(board))


if __name__ == "__main__":
    main()
