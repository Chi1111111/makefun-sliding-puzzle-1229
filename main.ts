import { readFileSync } from "node:fs";

// Optimal 15-puzzle solver: A* with Manhattan distance + linear conflicts.
// State is packed into a BigInt (4 bits per tile) for a compact visited map.

// Read the whole board from stdin in one go; whitespace layout is flexible.
const input = readFileSync(0, "utf8").trim();
const tiles = input.length ? input.split(/\s+/).map(Number) : [];

if (tiles.length !== 16) {
  console.log(0);
  process.exit(0);
}

// Goal row/col for each tile value (1..15); tile 0 is the blank.
const goalRow = new Int8Array(16);
const goalCol = new Int8Array(16);
for (let v = 1; v <= 15; v++) {
  goalRow[v] = ((v - 1) / 4) | 0;
  goalCol[v] = (v - 1) % 4;
}

// Manhattan distance of tile v sitting at position p.
const manhattan = new Int8Array(16 * 16);
for (let v = 1; v <= 15; v++) {
  for (let p = 0; p < 16; p++) {
    manhattan[v * 16 + p] =
      Math.abs(((p / 4) | 0) - goalRow[v]) + Math.abs((p % 4) - goalCol[v]);
  }
}

// Longest increasing subsequence length (at most 4 values here).
function lisLength(values: number[]): number {
  let best = 0;
  const dp = new Array<number>(values.length).fill(1);
  for (let i = 0; i < values.length; i++) {
    for (let j = 0; j < i; j++) {
      if (values[j] < values[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
    }
    best = Math.max(best, dp[i]);
  }
  return best;
}

function heuristic(board: Uint8Array): number {
  let h = 0;
  for (let p = 0; p < 16; p++) {
    const v = board[p];
    if (v !== 0) h += manhattan[v * 16 + p];
  }
  // Linear conflicts: tiles in their goal row (or column) but out of order
  // must step aside. The admissible count is tiles minus the longest
  // already-ordered subsequence; each such tile forces two extra moves.
  for (let r = 0; r < 4; r++) {
    const cols: number[] = [];
    for (let c = 0; c < 4; c++) {
      const v = board[r * 4 + c];
      if (v !== 0 && goalRow[v] === r) cols.push(goalCol[v]);
    }
    h += 2 * (cols.length - lisLength(cols));
  }
  for (let c = 0; c < 4; c++) {
    const rows: number[] = [];
    for (let r = 0; r < 4; r++) {
      const v = board[r * 4 + c];
      if (v !== 0 && goalCol[v] === c) rows.push(goalRow[v]);
    }
    h += 2 * (rows.length - lisLength(rows));
  }
  return h;
}

function pack(board: Uint8Array): bigint {
  let key = 0n;
  for (let p = 15; p >= 0; p--) key = (key << 4n) | BigInt(board[p]);
  return key;
}

interface Node {
  f: number;
  g: number;
  board: Uint8Array;
  blank: number;
  key: bigint;
}

// Blank moves available from each position, precomputed once.
const NEIGHBOURS: number[][] = [];
for (let p = 0; p < 16; p++) {
  const row = (p / 4) | 0;
  const col = p % 4;
  const list: number[] = [];
  if (row > 0) list.push(p - 4);
  if (row < 3) list.push(p + 4);
  if (col > 0) list.push(p - 1);
  if (col < 3) list.push(p + 1);
  NEIGHBOURS.push(list);
}

// Binary min-heap ordered by f, breaking ties toward larger g (deeper first).
class Heap {
  private items: Node[] = [];
  get size(): number {
    return this.items.length;
  }
  private less(a: Node, b: Node): boolean {
    return a.f !== b.f ? a.f < b.f : a.g > b.g;
  }
  push(node: Node): void {
    const items = this.items;
    items.push(node);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]];
      i = parent;
    }
  }
  pop(): Node {
    const items = this.items;
    const top = items[0];
    const last = items.pop() as Node;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && this.less(items[left], items[smallest]))
          smallest = left;
        if (right < items.length && this.less(items[right], items[smallest]))
          smallest = right;
        if (smallest === i) break;
        [items[i], items[smallest]] = [items[smallest], items[i]];
        i = smallest;
      }
    }
    return top;
  }
}

const start = Uint8Array.from(tiles);
const startBlank = start.indexOf(0);

// Solvability: on a 4-wide board, inversions + blank row from the bottom
// must be odd. Bail out fast instead of searching forever.
let inversions = 0;
for (let i = 0; i < 16; i++) {
  if (start[i] === 0) continue;
  for (let j = i + 1; j < 16; j++) {
    if (start[j] !== 0 && start[j] < start[i]) inversions++;
  }
}
const blankRowFromBottom = 4 - ((startBlank / 4) | 0);
if ((inversions + blankRowFromBottom) % 2 === 0) {
  console.log(-1);
  process.exit(0);
}

const startH = heuristic(start);

if (startH === 0) {
  console.log(0);
  process.exit(0);
}

const open = new Heap();
const startKey = pack(start);
open.push({ f: startH, g: 0, board: start, blank: startBlank, key: startKey });
const bestG = new Map<bigint, number>();
bestG.set(startKey, 0);

let answer = -1;
while (open.size > 0) {
  const node = open.pop();
  if ((bestG.get(node.key) ?? Infinity) < node.g) continue; // stale entry
  if (node.f === node.g) {
    answer = node.g; // heuristic is 0: goal reached, and A* makes it optimal
    break;
  }
  const blank = node.blank;
  for (const next of NEIGHBOURS[blank]) {
    const child = Uint8Array.from(node.board);
    child[blank] = child[next];
    child[next] = 0;
    const g = node.g + 1;
    const childKey = pack(child);
    if ((bestG.get(childKey) ?? Infinity) <= g) continue;
    bestG.set(childKey, g);
    open.push({
      f: g + heuristic(child),
      g,
      board: child,
      blank: next,
      key: childKey,
    });
  }
}

console.log(answer);
