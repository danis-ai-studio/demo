/* Примерка цвета на своём фото: волосы находит модель MediaPipe прямо в браузере, перекраска считается здесь же. Фото никуда не отправляется. */
import {FilesetResolver, ImageSegmenter} from '../lib/mediapipe/vision_bundle.mjs';
const BASE = new URL('../lib/mediapipe/', import.meta.url).href;
const LANG = (document.documentElement.lang || 'ru').slice(0, 2);
const T = {
  ru: {load: 'Загружаю модель распознавания волос (один раз)…', work: 'Ищу волосы на фото…', none: 'Волосы на фото не нашлись. Попробуйте портрет, где волосы хорошо видны.', err: 'Не получилось обработать фото. Попробуйте другое.', ok: 'Готово: меняйте оттенок.'},
  en: {load: 'Loading the hair recognition model (once)…', work: 'Looking for hair in the photo…', none: 'No hair found in the photo. Try a portrait where the hair is clearly visible.', err: 'Could not process the photo. Please try another one.', ok: 'Done: change the shade.'},
  tt: {load: 'Чәчне танучы модель йөкләнә (бер тапкыр)…', work: 'Фотода чәч эзләнә…', none: 'Фотода чәч табылмады. Чәч яхшы күренгән портрет сайлап карагыз.', err: 'Фотоны эшкәртеп булмады. Башкасын сайлап карагыз.', ok: 'Әзер: төсмерне үзгәртегез.'},
}[LANG] || {};
const $ = s => document.querySelector(s);
const input = $('#ph'), canvas = $('#photoC'), note = $('#phNote'), head = $('#hair2');
let segP = null, photo = null;

function say(t) { if (note) note.textContent = t || ''; }
function seg() {
  return segP || (segP = (async () => {
    const fs = await FilesetResolver.forVisionTasks(BASE + 'wasm');
    return ImageSegmenter.createFromOptions(fs, {baseOptions: {modelAssetPath: BASE + 'hair_segmenter.tflite', delegate: 'CPU'}, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false});
  })());
}
function show() {
  const photoMode = !$('#panePhoto').hidden && !!photo;
  canvas.style.display = photoMode ? 'block' : 'none';
  head.style.display = photoMode ? 'none' : '';
}
async function load(file) {
  try {
    say(T.load);
    const bmp = await createImageBitmap(file, {imageOrientation: 'from-image'});
    const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const src = document.createElement('canvas'); src.width = w; src.height = h;
    const sx = src.getContext('2d', {willReadFrequently: true}); sx.drawImage(bmp, 0, 0, w, h);
    const s = await seg(); say(T.work);
    const res = s.segment(src), raw = res.categoryMask.getAsUint8Array(), mask = new Uint8Array(raw); res.close();
    // мягкий край: размываем маску на 2 пикселя
    const mc = document.createElement('canvas'); mc.width = w; mc.height = h;
    const mx = mc.getContext('2d', {willReadFrequently: true}), mi = mx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) mi.data[i * 4 + 3] = mask[i] === 1 ? 255 : 0;
    mx.putImageData(mi, 0, 0);
    const bc = document.createElement('canvas'); bc.width = w; bc.height = h;
    const bx = bc.getContext('2d', {willReadFrequently: true}); bx.filter = 'blur(2px)'; bx.drawImage(mc, 0, 0);
    const bd = bx.getImageData(0, 0, w, h).data, alpha = new Float32Array(w * h);
    let y0 = h, y1 = 0, n = 0, sum = 0; const base = sx.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, a = bd[i * 4 + 3] / 255; alpha[i] = a;
      if (a > .5) { n++; if (y < y0) y0 = y; if (y > y1) y1 = y; const o = i * 4; sum += .299 * base.data[o] + .587 * base.data[o + 1] + .114 * base.data[o + 2]; }
    }
    if (n < w * h * .004) { photo = null; show(); say(T.none); return; }
    photo = {w, h, base, alpha, y0, y1: Math.max(y1, y0 + 1), ref: sum / n};
    canvas.width = w; canvas.height = h; show(); say(T.ok); update(window.__lastP);
  } catch (e) { console.warn(e); photo = null; show(); say(T.err); }
}
function update(p) {
  if (!photo || !p) return;
  const {w, h, base, alpha, y0, y1, ref} = photo, lut = HairHead.lut(p), out = new ImageData(w, h), s = base.data, o = out.data, span = y1 - y0;
  for (let y = 0; y < h; y++) {
    const u = Math.max(0, Math.min(255, Math.round(255 * (y - y0) / span))) * 3;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, j = i * 4, a = alpha[i];
      if (a < .02) { o[j] = s[j]; o[j + 1] = s[j + 1]; o[j + 2] = s[j + 2]; o[j + 3] = 255; continue; }
      const lo = .299 * s[j] + .587 * s[j + 1] + .114 * s[j + 2], f = Math.max(.4, Math.min(1.9, Math.pow((lo + 10) / (ref + 10), .8))), k = .92 * a;
      o[j] = s[j] + (lut[u] * f - s[j]) * k; o[j + 1] = s[j + 1] + (lut[u + 1] * f - s[j + 1]) * k; o[j + 2] = s[j + 2] + (lut[u + 2] * f - s[j + 2]) * k; o[j + 3] = 255;
    }
  }
  canvas.getContext('2d').putImageData(out, 0, 0);
}
window.TryOn = {update, loaded: () => !!photo};
input.addEventListener('change', () => { if (input.files[0]) load(input.files[0]); });
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => setTimeout(show, 0)));
