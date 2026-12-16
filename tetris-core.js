// サーバー/ブラウザ共用のテトリスコア (SRS+ / all-spin / BFS最短手順)
(function (root) {
  const W = 10, H = 40, VIS = 20, TOP = H - VIS;
  const BOX = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };
  const BASE = {
    I: [[1,0],[1,1],[1,2],[1,3]], O: [[0,1],[0,2],[1,1],[1,2]],
    T: [[0,1],[1,0],[1,1],[1,2]], S: [[0,1],[0,2],[1,0],[1,1]],
    Z: [[0,0],[0,1],[1,1],[1,2]], J: [[0,0],[1,0],[1,1],[1,2]],
    L: [[0,2],[1,0],[1,1],[1,2]],
  };
  const COLORS = { I:'#41c7a0', O:'#e5c431', T:'#a550c0', S:'#7ac143', Z:'#e5493b', J:'#3d6fd8', L:'#e8832a', G:'#707078' };
  const cache = {};
  function shape(t, r) { // [row,col] の配列
    const k = t + r; if (cache[k]) return cache[k];
    let c = BASE[t];
    if (t !== 'O') { const n = BOX[t]; for (let i = 0; i < r; i++) c = c.map(([a, b]) => [b, n - 1 - a]); }
    return (cache[k] = c);
  }
  const emptyBoard = () => Array.from({ length: H }, () => Array(W).fill(null));
  function collide(b, t, x, y, r) {
    for (const [a, c] of shape(t, r)) {
      const row = y + a, col = x + c;
      if (col < 0 || col >= W || row < 0 || row >= H || b[row][col]) return true;
    }
    return false;
  }
  function drop(b, t, s) { let y = s.y; while (!collide(b, t, s.x, y + 1, s.r)) y++; return y; }

  // キックは y が上向きの表記 (SRS+ / TETR.IO準拠)
  const KJ = {
    '01':[[-1,0],[-1,1],[0,-2],[-1,-2]], '10':[[1,0],[1,-1],[0,2],[1,2]],
    '12':[[1,0],[1,-1],[0,2],[1,2]],     '21':[[-1,0],[-1,1],[0,-2],[-1,-2]],
    '23':[[1,0],[1,1],[0,-2],[1,-2]],    '32':[[-1,0],[-1,-1],[0,2],[-1,2]],
    '30':[[-1,0],[-1,-1],[0,2],[-1,2]],  '03':[[1,0],[1,1],[0,-2],[1,-2]],
  };
  const KI = {
    '01':[[1,0],[-2,0],[-2,-1],[1,2]],  '10':[[-1,0],[2,0],[-1,-2],[2,1]],
    '12':[[-1,0],[2,0],[-1,2],[2,-1]],  '21':[[1,0],[-2,0],[1,-2],[-2,1]],
    '23':[[2,0],[-1,0],[2,1],[-1,-2]],  '32':[[-2,0],[1,0],[-2,-1],[1,2]],
    '30':[[1,0],[-2,0],[1,-2],[-2,1]],  '03':[[-1,0],[2,0],[-1,2],[2,-1]],
  };
  const K180 = {
    '02':[[0,1],[1,1],[-1,1],[1,0],[-1,0]], '20':[[0,-1],[-1,-1],[1,-1],[-1,0],[1,0]],
    '13':[[1,0],[1,2],[1,1],[0,2],[0,1]],   '31':[[-1,0],[-1,2],[-1,1],[0,2],[0,1]],
  };
  // dir: 1=CW 3=CCW 2=180。f: 1=回転で到達 2=最後のキックで到達(ミニ判定用)
  function tryRotate(b, t, s, dir) {
    if (t === 'O') return null;
    const nr = (s.r + dir) % 4, key = '' + s.r + nr;
    const tbl = dir === 2 ? K180 : (t === 'I' ? KI : KJ);
    const list = [[0, 0], ...tbl[key]];
    for (let i = 0; i < list.length; i++) {
      const nx = s.x + list[i][0], ny = s.y - list[i][1];
      if (!collide(b, t, nx, ny, nr)) return { x: nx, y: ny, r: nr, f: i === list.length - 1 ? 2 : 1 };
    }
    return null;
  }
  // ARR0: DL/DR は壁まで一瞬、SD は接地まで一瞬
  function step(b, t, s, m) {
    switch (m) {
      case 'L': case 'R': {
        const dx = m === 'L' ? -1 : 1;
        return collide(b, t, s.x + dx, s.y, s.r) ? null : { x: s.x + dx, y: s.y, r: s.r, f: 0 };
      }
      case 'DL': case 'DR': {
        const dx = m === 'DL' ? -1 : 1; let x = s.x;
        while (!collide(b, t, x + dx, s.y, s.r)) x += dx;
        return x === s.x ? null : { x, y: s.y, r: s.r, f: 0 };
      }
      case 'SD': { const y = drop(b, t, s); return y === s.y ? null : { x: s.x, y, r: s.r, f: 0 }; }
      case 'G': return collide(b, t, s.x, s.y + 1, s.r) ? null : { x: s.x, y: s.y + 1, r: s.r, f: 0 };
      case 'CW': return tryRotate(b, t, s, 1);
      case 'CCW': return tryRotate(b, t, s, 3);
      case '180': return tryRotate(b, t, s, 2);
    }
    return null;
  }
  // all-spin 判定: 'spin' | 'mini' | null
  function spinKind(b, t, s) {
    if (!s.f || t === 'O') return null;
    if (!(collide(b, t, s.x - 1, s.y, s.r) && collide(b, t, s.x + 1, s.y, s.r) && collide(b, t, s.x, s.y - 1, s.r))) return null;
    if (t !== 'T') return 'mini';
    const filled = ([a, c]) => { const row = s.y + a, col = s.x + c; return col < 0 || col >= W || row >= H || (row >= 0 && !!b[row][col]); };
    const n = [[0,0],[0,2],[2,0],[2,2]].filter(filled).length;
    if (n < 3) return null;
    const front = [[[0,0],[0,2]], [[0,2],[2,2]], [[2,0],[2,2]], [[0,0],[2,0]]][s.r];
    return front.every(filled) || s.f === 2 ? 'spin' : 'mini';
  }
  const MOVES = ['DL', 'DR', 'SD', 'L', 'R', 'CW', 'CCW', '180', 'G'];
  // スポーンから目標(x,y,r)までの最短手順をBFSで探索 (最後のHDは含まない)
  function findPath(b, t, tgt) {
    const spawn = { x: 3, y: 19, r: 0, f: 0 };
    if (collide(b, t, spawn.x, spawn.y, spawn.r)) return null;
    const key = s => s.x + ',' + s.y + ',' + s.r + ',' + s.f;
    const seen = new Map([[key(spawn), { s: spawn, p: null, m: null, d: 0 }]]);
    const q = [spawn];
    for (let i = 0; i < q.length; i++) {
      const s = q[i], cur = seen.get(key(s));
      for (const m of MOVES) {
        const n = step(b, t, s, m); if (!n) continue;
        const k = key(n); if (seen.has(k)) continue;
        seen.set(k, { s: n, p: cur, m, d: cur.d + 1 }); q.push(n);
      }
    }
    const tg = Array.isArray(tgt) ? tgt : [tgt];
    const cands = [...seen.values()].filter(e => tg.some(g => g.x === e.s.x && g.y === e.s.y && g.r === e.s.r));
    if (!cands.length) return null;
    const byD = (a, c) => a.d - c.d;
    const spins = cands.filter(e => spinKind(b, t, e.s)).sort(byD);
    const best = (spins.length ? spins : cands.sort(byD))[0];
    const ops = [], states = [];
    for (let e = best; e; e = e.p) { states.unshift(e.s); if (e.m) ops.unshift(e.m); }
    return { ops, states, final: best.s };
  }
  const NAMES = ['', 'Single', 'Double', 'Triple', 'Quad'];
  function lockPiece(b, t, s) {
    const spin = spinKind(b, t, s);
    const pre = b.map(r => r.slice());
    for (const [a, c] of shape(t, s.r)) pre[s.y + a][s.x + c] = t;
    const cleared = [];
    pre.forEach((r, i) => { if (r.every(Boolean)) cleared.push(i); });
    const after = pre.filter((_, i) => !cleared.includes(i));
    while (after.length < H) after.unshift(Array(W).fill(null));
    const pc = after.every(r => r.every(c => !c));
    const parts = [];
    if (spin) parts.push(t + '-Spin' + (spin === 'mini' ? ' Mini' : ''));
    if (cleared.length) parts.push(NAMES[cleared.length]);
    if (pc) parts.push('Perfect Clear');
    return { pre, after, cleared, spin, pc, label: parts.join(' ') };
  }
  // ---- 形の判定 ----
  const norm = cs => { const a = Math.min(...cs.map(c => c[0])), b = Math.min(...cs.map(c => c[1])); return cs.map(([x, y]) => (x - a) + ',' + (y - b)).sort().join(';'); };
  function identify(cells) { // [[row,col]x4] -> 'IJLOSTZ' | null
    if (cells.length !== 4) return null;
    const n = norm(cells);
    for (const t of 'IJLOSTZ') for (let r = 0; r < 4; r++) if (norm(shape(t, r)) === n) return t;
    return null;
  }
  function targetsOf(t, cc) { // 同じマスになる (x,y,r) をすべて返す(S/Z/Iは2通り)
    const set = new Set(cc.map(([a, c]) => a + ',' + c));
    const minR = Math.min(...cc.map(c => c[0])), minC = Math.min(...cc.map(c => c[1])), out = [];
    for (let r = 0; r < (t === 'O' ? 1 : 4); r++) {
      const sh = shape(t, r), a0 = Math.min(...sh.map(c => c[0])), c0 = Math.min(...sh.map(c => c[1]));
      const y = minR - a0, x = minC - c0;
      if (sh.every(([a, c]) => set.has((y + a) + ',' + (x + c)))) out.push({ x, y, r });
    }
    return out;
  }
  // ---- 攻撃力 (all-mini+ / B2B +1 / B2Bサージ / コンボ / PC +5) ----
  function attack(lock, st) {
    const n = lock.cleared.length; lock.atk = 0; lock.b2b = false; lock.combo = 0; lock.surge = 0;
    if (!n) { st.combo = -1; return 0; }
    st.combo++; lock.combo = st.combo;
    let bonus = 0, surge = 0;
    if (n >= 4 || lock.spin) {
      st.b2b++;
      if (st.b2b >= 1) { bonus = 1; lock.b2b = true; }
    } else {
      if (st.b2b >= 4) surge = st.b2b;
      st.b2b = -1;
    }
    lock.surge = surge;
    const tbl = lock.spin === 'spin' ? [0, 2, 4, 6, 8] : [0, 0, 1, 2, 4];
    let a = tbl[Math.min(n, 4)] + bonus + surge;
    if (a >= 4) a += st.combo;
    else if (a > 0) a = Math.floor(a * (1 + 0.25 * st.combo));
    else if (st.combo >= 2) a = Math.floor(Math.log(1 + 1.25 * st.combo));
    if (lock.pc) a += 5;
    const ex = [];
    if (lock.b2b) ex.push('B2B');
    if (surge) ex.push(`Surge(${surge})`);
    if (st.combo >= 1) ex.push(st.combo + ' Combo');
    if (a) ex.push('+' + a);
    lock.label = [lock.label, ...ex].filter(Boolean).join(' ');
    return (lock.atk = a);
  }
  // ---- 全ミノを順に置く ----
  // base: 土台(行番号=行ID)。pieces: [{t, cells:[[行ID,col]x4]}]。消えた行はIDで追跡し、
  // 先のライン消去で盤面が下がっても、後のミノは同じ行IDで正しく置かれる。
  function evalAll(base, pieces) {
    let cur = base.map(r => r.slice()), ids = Array.from({ length: H }, (_, i) => i), counter = 0, total = 0;
    const st = { combo: -1, b2b: -1 }, steps = [];
    for (let k = 0; k < pieces.length; k++) {
      const { t, cells } = pieces[k], no = `${k + 1}番目のミノ(${t})`;
      const rowOf = new Map(ids.map((id, i) => [id, i])), cc = [];
      for (const [id, c] of cells) { const r = rowOf.get(id); if (r === undefined) return { error: `${no}の置き場所が先のライン消去で消えます`, k }; cc.push([r, c]); }
      if (identify(cc) !== t) return { error: `${no}がライン消去でつながらなくなります`, k };
      const tg = targetsOf(t, cc), q = tg[0];
      if (collide(cur, t, q.x, q.y, q.r)) return { error: `${no}が他のブロックと重なります`, k };
      if (!collide(cur, t, q.x, q.y + 1, q.r)) return { error: `${no}が接地していません(順番を確認)`, k };
      const plan = findPath(cur, t, tg);
      if (!plan) return { error: `${no}はスポーン位置から到達できません`, k };
      const lock = lockPiece(cur, t, plan.final), atk = attack(lock, st);
      total += atk; steps.push({ t, board: cur, plan, lock, atk, cum: total });
      const keep = ids.filter((_, i) => !lock.cleared.includes(i));
      for (let j = 0; j < lock.cleared.length; j++) keep.unshift(--counter);
      ids = keep; cur = lock.after;
    }
    const rowOf = new Map(ids.map((id, i) => [id, i]));
    const pieceCells = pieces.map(p => p.cells.map(([id, c]) => { const r = rowOf.get(id); return r === undefined ? null : [r, c]; }).filter(Boolean));
    return { steps, board: cur, ids, pieceCells, total, b2b: Math.max(0, st.b2b) };
  }
  // gif のフレーム構成。o: {mid:途中ミノ, sd:ソフトドロップ, hd:ハードドロップ, sec:1フレーム秒, hold:最後の停止秒}
  function frameList(steps, o) {
    const ms = Math.round(Math.min(3, Math.max(0.05, +o.sec || 0.35)) * 1000);
    const hold = Math.round(Math.min(10, Math.max(0, +o.hold || 0)) * 1000);
    const out = [];
    steps.forEach((s, k) => {
      const ops = s.plan.ops, cl = s.lock.cleared.length > 0, lockIn = !!o.hd || !o.mid;
      if (o.mid) {
        out.push({ k, kind: 'spawn', d: ms });
        ops.forEach((m, i) => { if (m === 'SD' && !o.sd && (i < ops.length - 1 || lockIn || cl)) return; out.push({ k, kind: 'op', i, d: ms }); });
      }
      if (lockIn) out.push({ k, kind: 'lock', lab: 1, d: ms });
      else if (!cl && out.length) out[out.length - 1].lab = 1;
      if (cl) { out.push({ k, kind: 'flash', lab: 1, d: ms }); out.push({ k, kind: 'after', lab: 1, d: ms }); }
    });
    if (out.length) out[out.length - 1].d = Math.max(hold, ms);
    return out;
  }
  // 予想バイト数 (実測からの経験式)
  function estimateBytes(frames, filled) { return Math.round(1500 + frames * (EST_A + filled * EST_B)); }
  const EST_A = 12000, EST_B = 24;
  const api = { frameList, estimateBytes, evalAll, identify, W, H, VIS, TOP, BOX, COLORS, shape, emptyBoard, collide, drop, tryRotate, step, spinKind, findPath, lockPiece };
  if (typeof module !== 'undefined') module.exports = api; else root.Tetris = api;
})(this);
