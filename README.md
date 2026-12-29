# Last-Line Deduper — fastest Node 22 dedup

[![make.fun · u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/ksjjkk/last-line-deduper/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/ksjjkk/last-line-deduper/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Entry for the make.fun bounty
[Last-Line Deduper: fastest Node 22 dedup](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
($2, 1 winner, least CPU time wins).

## Task

Keep exactly one copy of each distinct line of a text file — the copy at the
line's **last** occurrence — in the order of those last occurrences. Lines are
compared byte-exactly (no trimming, no case-folding, no Unicode
normalization); a line ends at LF only. Input ends with a single trailing LF
and so must the output.

## Program

`main.ts` (Node.js 22, built-ins only, no other process) reads the single
`/input/<id>.in` file and writes `/output/<id>.out`.

It walks the raw bytes backwards from the end of the file, so a line is met
first at its last occurrence: first sighting keeps it, later (earlier)
copies are dropped. A 32-bit polynomial hash (multiplier 131) picks a bucket
in a typed-array hash table; candidates are compared with full byte equality
(`Buffer.compare`), so hash collisions can never merge two different lines.
No decoding to string happens, so a BOM is just bytes, U+2028/U+2029/U+0085/
VT/FF never split a line, and lines like `constructor` or `__proto__` are
safe. Kept lines are compacted in place and written with a single write.

## Validation

All 6 public examples in the kit pass byte-for-byte (`cmp` against the
reference outputs), including the 4.1 MB / 739,500-line practice file
(~0.5 s wall on this machine). Additional tests against an independent
Python reference cover duplicates at various distances, near-identical
lines (trailing blanks, case, leading zero, accent composition),
`constructor` / `__proto__`, U+2028 / U+2029 / BOM lines, a single-line
file, and a 200k-line file with many duplicates.

## License

MIT — see [LICENSE](LICENSE).
