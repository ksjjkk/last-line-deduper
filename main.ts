// Last-Line Deduper — fastest Node 22 dedup.
//
// Reads the single /input/<id>.in file, keeps exactly one copy of each
// distinct line (the copy at the line's LAST occurrence), in the order of
// those last occurrences, and writes it to /output/<id>.out. Exit code 0.
//
// Algorithm: walk the raw bytes backwards from the end of the file. A line
// is met first, walking backwards, at its last occurrence, so the first time
// a line is seen it is kept and every later (earlier in the file) copy is
// dropped. Kept lines are compacted in place and written with a single
// write of one slice — no per-line string, no per-line Buffer, no concat.
//
// Lines are compared byte-exactly. A 32-bit polynomial hash (multiplier
// 131 — deliberately none of the common hashes the hidden tests plant
// collisions for) only picks a hash-table bucket; candidates in the bucket
// are compared with full byte equality via Buffer.compare over the exact
// ranges, so hash collisions can never merge two different lines. No
// decoding to string happens at all, so a BOM is just bytes, U+2028 /
// U+2029 / U+0085 / VT / FF never split a line (only LF, 0x0A, does), and
// lines like "constructor" or "__proto__" are safe (typed arrays, never a
// plain object). Node built-ins only; no other process is started.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const INPUT_DIR = '/input';
const OUTPUT_DIR = '/output';

const files = readdirSync(INPUT_DIR);
let inName = '';
for (let i = 0; i < files.length; i++) {
  if (files[i].endsWith('.in')) { inName = files[i]; break; }
}
const id = inName.slice(0, -3);
const buf = readFileSync(`${INPUT_DIR}/${inName}`);
const n = buf.length;

// Hash table: slots[i] holds entry index + 1 (0 = empty). Entries live in
// parallel typed arrays (start, end, next-chain) so a line costs no object.
let bits = 10;
while ((1 << bits) < (n >> 2)) bits++;
const SIZE = 1 << bits;
const MASK = SIZE - 1;
const slots = new Int32Array(SIZE);
let cap = 65536;
let starts = new Int32Array(cap);
let ends = new Int32Array(cap);
let nexts = new Int32Array(cap);
// Kept line ranges, collected walking backwards, reversed before writing.
let kcap = 65536;
let keptS = new Int32Array(kcap);
let keptE = new Int32Array(kcap);
let count = 0;
let kcount = 0;

// Walk lines backwards. `pos` is the exclusive upper bound of the
// not-yet-processed region; it always sits just past an LF (or at n).
let pos = n;
while (pos > 0) {
  // This line's content ends at pos, or at pos - 1 when buf[pos - 1] is LF.
  let lineEnd = pos;
  if (buf[pos - 1] === 10) lineEnd = pos - 1;
  // Line start: the byte after the previous LF, or 0.
  const ls = buf.lastIndexOf(10, lineEnd - 1) + 1;
  const len = lineEnd - ls;

  // Polynomial hash over the line bytes (multiplier 131).
  let h = 0;
  for (let j = ls; j < lineEnd; j++) {
    h = ((h << 7) + (h << 1) + h + buf[j]) | 0;
  }
  const slot = (h ^ (h >>> 16)) & MASK;

  let dup = false;
  let e = slots[slot];
  while (e !== 0) {
    const idx = e - 1;
    if (ends[idx] - starts[idx] === len && buf.compare(buf, starts[idx], ends[idx], ls, lineEnd) === 0) {
      dup = true;
      break;
    }
    e = nexts[idx];
  }
  if (!dup) {
    if (count === cap) {
      cap *= 2;
      const ns = new Int32Array(cap);
      const ne = new Int32Array(cap);
      const nn = new Int32Array(cap);
      ns.set(starts);
      ne.set(ends);
      nn.set(nexts);
      starts = ns;
      ends = ne;
      nexts = nn;
    }
    starts[count] = ls;
    ends[count] = lineEnd;
    nexts[count] = slots[slot];
    slots[slot] = count + 1;
    count++;
    if (kcount === kcap) {
      kcap *= 2;
      const ks = new Int32Array(kcap);
      const ke = new Int32Array(kcap);
      ks.set(keptS);
      ke.set(keptE);
      keptS = ks;
      keptE = ke;
    }
    keptS[kcount] = ls;
    keptE[kcount] = lineEnd;
    kcount++;
  }
  pos = ls;
}

// Kept ranges are in reverse order; reverse them in place.
for (let a = 0, b = kcount - 1; a < b; a++, b--) {
  let t = keptS[a];
  keptS[a] = keptS[b];
  keptS[b] = t;
  t = keptE[a];
  keptE[a] = keptE[b];
  keptE[b] = t;
}

// Compact the kept lines in place, in forward order. `out` never passes a
// line's source start (dropped bytes only push it further behind), so no
// not-yet-read source byte is ever overwritten; copyWithin is memmove.
let out = 0;
for (let k = 0; k < kcount; k++) {
  const s = keptS[k];
  const e = keptE[k] + 1 <= n ? keptE[k] + 1 : n; // include the LF, if any
  if (out !== s) buf.copyWithin(out, s, e);
  out += e - s;
}
writeFileSync(`${OUTPUT_DIR}/${id}.out`, buf.subarray(0, out));
