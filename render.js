const { createCanvas } = require('@napi-rs/canvas');
const GIFEncoder = require('gif-encoder-2');
const T = require('./public/tetris-core.js');
const { W, H, COLORS } = T;

const CELL = 24, ROWS = 22, R0 = H - ROWS, PX = 12, PY = 12;
const BW = W * CELL, PANX = PX + BW + 16, PANW = 190;
const WIDTH = PANX + PANW + 12, HEIGHT = PY * 2 + ROWS * CELL;
const LABEL = { DL: '<<', L: '<', R: '>', DR: '>>', SD: 'SD', CW: 'CW', CCW: 'CCW', '180': '180', HD: 'HD', G: '↓' };

function cell(ctx, col, row, color, a = 1) {
  if (row < R0) return;
  const x = PX + col * CELL, y = PY + (row - R0) * CELL;
  ctx.globalAlpha = a; ctx.fillStyle = color; ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 1, y + 1, CELL - 2, 4);
  ctx.globalAlpha = 1;
}
function rrect(ctx, x, y, w, h, fill, text, tc) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = tc; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

function drawFrame(ctx, f) {
  const t = f.t, total = f.ops;
  ctx.fillStyle = '#12121a'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#1b1b27'; ctx.fillRect(PX, PY + 2 * CELL, BW, (ROWS - 2) * CELL);
  ctx.strokeStyle = '#272736'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= W; i++) { ctx.moveTo(PX + i * CELL + .5, PY + 2 * CELL); ctx.lineTo(PX + i * CELL + .5, PY + ROWS * CELL); }
  for (let i = 2; i <= ROWS; i++) { ctx.moveTo(PX, PY + i * CELL + .5); ctx.lineTo(PX + BW, PY + i * CELL + .5); }
  ctx.stroke();
  for (let r = R0; r < H; r++) for (let c = 0; c < W; c++) if (f.board[r][c]) cell(ctx, c, r, COLORS[f.board[r][c]]);
  if (f.piece) {
    const gy = T.drop(f.board, t, f.piece);
    for (const [a, c] of T.shape(t, f.piece.r)) cell(ctx, f.piece.x + c, gy + a, COLORS[t], .25);
    for (const [a, c] of T.shape(t, f.piece.r)) cell(ctx, f.piece.x + c, f.piece.y + a, COLORS[t]);
  }
  if (f.flash) for (const r of f.flash) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(PX, PY + (r - R0) * CELL, BW, CELL); }
  ctx.strokeStyle = '#555'; ctx.strokeRect(PX - .5, PY + 2 * CELL - .5, BW + 1, (ROWS - 2) * CELL + 1);

  // 右パネル: キー表示
  ctx.font = 'bold 14px sans-serif';
  const kw = 44, kh = 36, g = 4;
  const rows = [['DL', 'L', 'R', 'DR'], ['CCW', '180', 'CW', 'SD']];
  rows.forEach((row, ri) => row.forEach((k, ci) => {
    const on = f.active === k;
    rrect(ctx, PANX + ci * (kw + g), PY + ri * (kh + g), kw, kh, on ? '#ffd400' : '#2c2c3d', LABEL[k], on ? '#111' : '#aab');
  }));
  const on = f.active === 'HD', onG = f.active === 'G';
  rrect(ctx, PANX, PY + 2 * (kh + g), PANW - kw - g, kh, on ? '#ffd400' : '#2c2c3d', 'HARD DROP', on ? '#111' : '#aab');
  rrect(ctx, PANX + PANW - kw, PY + 2 * (kh + g), kw, kh, onG ? '#ffd400' : '#2c2c3d', '↓', onG ? '#111' : '#aab');

  // 手順履歴
  const all = [...total, 'HD'];
  let x = PANX, y = PY + 3 * (kh + g) + 14;
  ctx.font = 'bold 12px sans-serif';
  all.forEach((k, i) => {
    const w = 14 + LABEL[k].length * 8;
    if (x + w > PANX + PANW) { x = PANX; y += 26; }
    const cur = i === f.idx, done = i < f.idx;
    rrect(ctx, x, y, w, 22, cur ? '#ffd400' : done ? '#3a3a52' : '#1f1f2c', LABEL[k], cur ? '#111' : done ? '#ccd' : '#667');
    x += w + 4;
  });
  ctx.textAlign = 'left'; ctx.fillStyle = '#9aa'; ctx.font = '13px sans-serif';
  ctx.fillText(`${t} piece ${f.no}/${f.n}   op ${Math.max(0, f.idx + 1)}/${all.length}`, PANX, HEIGHT - 134);
  ctx.fillStyle = '#ffd400'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('Total ATK ' + (f.total || 0), PANX, HEIGHT - 112);
  if (f.label) {
    ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#fff';
    const words = f.label.split(' '); let line = '', ly = HEIGHT - 90;
    for (const w of words) { if (ctx.measureText(line + w).width > PANW) { ctx.fillText(line, PANX, ly); ly += 22; line = ''; } line += w + ' '; }
    ctx.fillText(line, PANX, ly);
  }
}

function buildGif(steps, opts, onProgress) {
  const canvas = createCanvas(WIDTH, HEIGHT), ctx = canvas.getContext('2d');
  const enc = new GIFEncoder(WIDTH, HEIGHT, 'neuquant', false);
  enc.start(); enc.setRepeat(0); enc.setQuality(15);
  const n = steps.length;
  const list = T.frameList(steps, opts);
  list.forEach((f, idx) => {
    const { t, board, plan, lock, atk, cum } = steps[f.k], { ops, states } = plan;
    const base = { t, ops, no: f.k + 1, n, label: f.lab ? lock.label : '', total: f.lab ? cum : cum - atk };
    let fr;
    if (f.kind === 'spawn') fr = { ...base, board, piece: states[0], active: null, idx: -1 };
    else if (f.kind === 'op') fr = { ...base, board, piece: states[f.i + 1], active: ops[f.i], idx: f.i };
    else {
      const hd = { ...base, piece: null, active: 'HD', idx: ops.length };
      fr = f.kind === 'lock' ? { ...hd, board: lock.pre } : f.kind === 'flash' ? { ...hd, board: lock.pre, flash: lock.cleared } : { ...hd, board: lock.after };
    }
    drawFrame(ctx, fr); enc.setDelay(f.d); enc.addFrame(ctx);
    if (onProgress) onProgress(idx + 1, list.length);
  });
  enc.finish();
  return enc.out.getData();
}
module.exports = { buildGif };
