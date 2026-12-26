/* 통화 녹취록 — 말을 글로 바꾸는 일꾼. 소리는 이 기기 밖으로 나가지 않는다(두뇌 파일만 한 번 내려받는다).
   Whisper (OpenAI, MIT) · transformers.js 4.3.2 (Apache-2.0) */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false;
let asr = null, cur = '';
const MODEL = { fast: 'onnx-community/whisper-base', good: 'onnx-community/whisper-small' };
async function gpu() { try { const a = self.navigator.gpu && await self.navigator.gpu.requestAdapter(); return a ? (a.features.has('shader-f16') ? 'f16' : 'f32') : ''; } catch (e) { return ''; } }
async function load(kind, noGpu) {
  const g = noGpu ? '' : await gpu(), id = kind + (g ? 'g' : 'c');
  if (asr && cur === id) return g;
  if (asr) { try { await asr.dispose(); } catch (e) { } asr = null; }
  const files = {};
  const opt = { progress_callback: (p) => { if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; let a = 0, b = 0; for (const k in files) { a += files[k][0]; b += files[k][1]; } postMessage({ type: 'load', got: a, all: b }); } } };
  if (g) { opt.device = 'webgpu'; opt.dtype = { encoder_model: g === 'f16' ? 'fp16' : 'fp32', decoder_model_merged: 'q4' }; }
  else { opt.device = 'wasm'; opt.dtype = 'q8'; }
  try { asr = await pipeline('automatic-speech-recognition', MODEL[kind], opt); cur = id; return g; }
  catch (e) { if (!g) throw e; return load(kind, true); }
}
onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'load') { const g = await load(m.kind, m.noGpu); postMessage({ type: 'ready', gpu: g }); }
    if (m.type === 'run') {
      /* 침묵 뒤의 말을 빠뜨리고 일찍 끝내는 일이 있다 → 끝난 자리부터 남은 소리를 다시 듣는다(끝까지) */
      const SR = 16000, all = m.pcm, total = all.length / SR, segs = []; let at = 0;
      for (let k = 0; k < 8 && total - at > 0.6; k++) {
        const r = await asr(at ? all.slice(Math.round(at * SR)) : all, { language: 'korean', task: 'transcribe', return_timestamps: true, max_new_tokens: 440 });
        const c = (r.chunks && r.chunks.length ? r.chunks : [{ timestamp: [0, null], text: r.text }]).filter((x) => x.text && x.text.trim());
        if (!c.length) { if (total - at > 3) segs.push({ t: m.at + at, x: '(여기는 알아들은 말이 없습니다)', miss: 1 }); break; }
        for (const x of c) segs.push({ t: m.at + at + ((x.timestamp && x.timestamp[0]) || 0), x: x.text });
        const end = c[c.length - 1].timestamp && c[c.length - 1].timestamp[1];
        if (end == null || end < 0.5 || total - at - end < 1.2) break;
        at += end;
      }
      postMessage({ type: 'part', n: m.n, segs });
    }
  } catch (e) { postMessage({ type: 'error', during: m.type, n: m.n, message: String((e && e.message) || e).slice(0, 300) }); }
};
