package com.kts.thetongyeok;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRouting;
import android.media.AudioTrack;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 소리 버튼(나눠 듣기·이어폰·외부출력·노멀)의 실제 재생.
 * 번역 음성을 파일(wav)로 만든 뒤 AudioTrack.setPreferredDevice 로 나갈 곳을 정하고 getRoutedDevice 로 확인한다.
 * 확인될 때까지는 무음만 보내고, 다른 곳으로 가면 바로 끊고 멈춘다. 통화 모드(SCO)는 켜지 않는다.
 * 어디로 낼지는 RouteCore.plan() 표 하나로만 정한다. play·stop·done 은 모두 메인 스레드에서.
 */
class Router implements RouteCore.Host {
    static final String TAG = "KTSRoute";          // adb logcat -s KTSRoute
    static final String UTT = "r";                 // 파일 합성 문장 번호 앞글자(기존 음성은 "u")
    static final int ROUTE_WAIT_MS = 2000;         // 출력 장치가 자리 잡기를 기다리는 최대 시간

    final Bridge b;
    final Context ctx;
    final AudioManager am;
    final RouteCore core = new RouteCore(this);
    final Map<Integer, Play> plays = new HashMap<>();
    final Set<Integer> synth = new HashSet<>();
    final Map<Integer, Runnable> again = new HashMap<>();   // 음성 만들기에 실패하면 한 번 더
    final File dir;
    int seq = 0;
    final SharedPreferences kinds;                 // 기기 → 이어폰/외부 스피커 (사용자가 한 번 알려 준 것)

    final BroadcastReceiver noisy = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            // 이어폰·외부 스피커가 막 빠진 순간(폰 스피커로 바뀌기 직전) — 그쪽 소리를 바로 끊고 다음 문장도 잡아 둔다
            core.frozen = true;
            for (RouteCore.Item n : core.now) {
                if (n == null || n.sink == RouteCore.SPK) continue;
                Play p = plays.get(n.id);
                if (p != null) p.cut();
            }
            b.main.postDelayed(new Runnable() { public void run() { devicesChanged(); } }, 300);
        }
    };

    Router(Bridge bridge) {
        b = bridge;
        ctx = bridge.act.getApplicationContext();
        am = bridge.am;
        kinds = ctx.getSharedPreferences("route_kind", Context.MODE_PRIVATE);
        dir = new File(ctx.getCacheDir(), "route");
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        ctx.registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }

    /* ── 장치 ─────────────────────────────────────────────────── */
    static boolean isSpk(int t) {
        return t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER || t == 24 /* BUILTIN_SPEAKER_SAFE (30) */;
    }

    static String key(AudioDeviceInfo d) { return d.getType() + "|" + d.getProductName(); }

    /** "ear" | "ext" | "ask"(이어폰인지 스피커인지 알 수 없음) | null(소리 버튼에서 안 쓰는 장치) */
    String kind(AudioDeviceInfo d) {
        String k = kinds.getString(key(d), null);
        switch (d.getType()) {
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:            // 마이크 달린 유선 이어폰
            case 23 /* HEARING_AID (28) */:
            case 26 /* BLE_HEADSET (31) */:
                return k != null ? k : "ear";
            case AudioDeviceInfo.TYPE_LINE_ANALOG:
            case 27 /* BLE_SPEAKER (31) */:
                return k != null ? k : "ext";
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:         // 이어폰도 유선 스피커도 이렇게 잡힌다
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_HEADSET:
                return k != null ? k : "ask";
            default: return null;
        }
    }

    static int rank(int t) {                       // 여러 개면 유선 → USB → 블루투스
        return t == AudioDeviceInfo.TYPE_USB_DEVICE || t == AudioDeviceInfo.TYPE_USB_HEADSET ? 1
                : t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                || t == AudioDeviceInfo.TYPE_LINE_ANALOG ? 0 : 2;
    }

    AudioDeviceInfo find(int sink) {
        AudioDeviceInfo best = null;
        if (am == null) return null;
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            if (sink == RouteCore.SPK) {
                if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) return d;
            } else if ((sink == RouteCore.EAR ? "ear" : "ext").equals(kind(d))
                    && (best == null || rank(d.getType()) < rank(best.getType()))) best = d;
        }
        return best;
    }

    static String label(AudioDeviceInfo d) {
        if (d == null) return "알 수 없음";
        int t = d.getType();
        if (isSpk(t)) return "폰 스피커";
        if (t == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) return "폰 수화부";
        int r = rank(t);
        String how = r == 0 ? "유선" : r == 1 ? "USB" : "블루투스";
        return r == 0 ? how + " 기기" : how + " 기기(" + d.getProductName() + ")";
    }

    /** 화면에 줄 연결 상태 {ear, ext, list:[{key,label,kind}]} */
    String devicesJson() {
        JSONObject o = new JSONObject();
        try {
            JSONArray l = new JSONArray();
            Set<String> seen = new HashSet<>();
            if (am != null) for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                String k = kind(d);
                if (k == null || !seen.add(key(d))) continue;
                l.put(new JSONObject().put("key", key(d)).put("label", label(d)).put("kind", k));
            }
            o.put("ear", has(RouteCore.EAR)).put("ext", has(RouteCore.EXT)).put("list", l);
        } catch (Exception e) { Log.w(TAG, "json", e); }
        return o.toString();
    }

    void setKind(String key, String kind) {
        if (!"ear".equals(kind) && !"ext".equals(kind)) return;
        kinds.edit().putString(key, kind).apply();
        devicesChanged();
    }

    void devicesChanged() {
        core.devices();
        b.js("window.__ktsDevices&&window.__ktsDevices(" + Bridge.q(devicesJson()) + ")");
    }

    /* ── 문장 → 파일 ──────────────────────────────────────────── */
    /** 대화 문장. in = 상대 말 번역, 아니면 내 말 번역 */
    void speak(String text, String lang, boolean in) {
        if (text == null || text.trim().length() == 0) return;
        first(core.add(++seq, in), text, lang);
    }

    /** 소리 시험: 그 버튼의 두 칸을 차례로 */
    void test(String mode, boolean meLeft, String inText, String inLang, String outText, String outLang) {
        core.stopAll();
        first(core.addTest(++seq, mode, meLeft, true), inText, inLang);
        first(core.addTest(++seq, mode, meLeft, false), outText, outLang);
    }

    void first(final RouteCore.Item it, final String text, final String lang) {
        if (it == null) return;                    // 소리 없는 칸 · 멈춘 상태 · 연결 안 됨
        again.put(it.id, new Runnable() { public void run() { make(it, text, lang, 0); } });
        make(it, text, lang, 0);
    }

    void make(final RouteCore.Item it, final String text, final String lang, final int tries) {
        if (!b.ttsReady || b.tts == null) {        // 음성 엔진이 켜지는 중
            if (tries < 15) b.main.postDelayed(new Runnable() { public void run() { make(it, text, lang, tries + 1); } }, 300);
            else core.synth(it.id, false);
            return;
        }
        synth.add(it.id);
        int r = TextToSpeech.ERROR;
        try {
            Locale loc = Locale.forLanguageTag(lang == null || lang.length() == 0 ? "ko-KR" : lang);
            int l = b.tts.setLanguage(loc);
            if (l != TextToSpeech.LANG_MISSING_DATA && l != TextToSpeech.LANG_NOT_SUPPORTED)
                r = b.tts.synthesizeToFile(text, new Bundle(), file(it.id), UTT + it.id);
        } catch (Exception e) { Log.w(TAG, "synth", e); }
        if (r != TextToSpeech.SUCCESS) synthDone(it.id, false);
    }

    File file(int id) { return new File(dir, id + ".wav"); }

    static boolean mine(String utt) { return utt != null && utt.startsWith(UTT); }

    void synthDone(String utt, boolean ok) {
        try { synthDone(Integer.parseInt(utt.substring(UTT.length())), ok); } catch (NumberFormatException e) { /* 우리 것이 아님 */ }
    }

    void synthDone(int id, boolean ok) {
        if (!synth.remove(id)) return;
        Runnable retry = again.remove(id);
        if (!ok && retry != null && core.waiting(id)) {
            Log.i(TAG, "synth retry " + id);
            b.main.postDelayed(retry, 400);
            return;
        }
        if (!core.synth(id, ok)) file(id).delete();
        if (!core.micHeld) b.resumeRecAfterTts();
    }

    /** 스피커로 소리가 나가는 중 */
    boolean speakerBusy() { return core.micHeld; }

    /** 파일을 만드는 중(소리는 안 나지만 tts.isSpeaking() 은 true) */
    boolean synthesizing() { return !synth.isEmpty(); }

    /* ── RouteCore.Host ───────────────────────────────────────── */
    @Override public boolean has(int sink) { return find(sink) != null; }

    @Override public void play(RouteCore.Item it) {
        Play p = new Play(it, find(it.sink));
        plays.put(it.id, p);
        p.start();
    }

    @Override public void stop(RouteCore.Item it) {
        Play p = plays.remove(it.id);
        if (p != null) p.cut();
    }

    @Override public void discard(RouteCore.Item it) { file(it.id).delete(); }

    @Override public void mic(boolean hold) {
        if (hold) b.pauseRecForTts();
        else b.resumeRecAfterTts();
    }

    static String sinkName(int s) { return s == RouteCore.EAR ? "ear" : s == RouteCore.EXT ? "ext" : "spk"; }

    @Override public void halted(String why, int sink) {
        event("halt", why, sinkName(sink), null, "");
        if ("lost".equals(why) || "nodev".equals(why)) return;   // 화면이 저절로 폰 스피커로 바꾼다
        Toast.makeText(ctx, "소리를 멈췄습니다 — 화면에서 이유를 확인해 주세요", Toast.LENGTH_LONG).show();
    }

    @Override public void skipped(RouteCore.Item it) { event("skip", "synth", sinkName(it.sink), it, ""); }

    @Override public void testFailed(String why, RouteCore.Item it) { event("testfail", why, sinkName(it.sink), it, ""); }

    void event(String type, String why, String sink, RouteCore.Item it, String where) {
        try {
            JSONObject o = new JSONObject().put("type", type).put("why", why).put("sink", sink).put("where", where);
            if (it != null) o.put("in", it.in).put("pan", it.pan).put("test", it.test);
            Log.i(TAG, o.toString());
            b.js("window.__ktsRoute&&window.__ktsRoute(" + Bridge.q(o.toString()) + ")");
        } catch (Exception e) { Log.w(TAG, "event", e); }
    }

    void finished(Play p, int result, String where) {
        if (plays.get(p.it.id) != p) return;       // 이미 끊은 재생
        plays.remove(p.it.id);
        event(result == RouteCore.OK ? "played" : "ended", String.valueOf(result), sinkName(p.it.sink), p.it, where);
        core.done(p.it, result);
    }

    void stopAll() { core.stopAll(); }

    void destroy() {
        stopAll();
        try { ctx.unregisterReceiver(noisy); } catch (Exception e) { /* 무시 */ }
    }

    /** 실제로 나가는 곳 전부. 새 안드로이드는 여러 곳을 한 번에 알려 준다(getRoutedDevices) */
    @SuppressWarnings("unchecked")
    static List<AudioDeviceInfo> routed(AudioRouting t) {
        if (Build.VERSION.SDK_INT >= 36) {
            try { return (List<AudioDeviceInfo>) AudioRouting.class.getMethod("getRoutedDevices").invoke(t); }
            catch (Exception e) { /* 아래 방식으로 */ }
        }
        AudioDeviceInfo d = t.getRoutedDevice();
        return d == null ? Collections.<AudioDeviceInfo>emptyList() : Collections.singletonList(d);
    }

    /* ── 재생 한 건 ───────────────────────────────────────────── */
    class Play extends Thread implements AudioRouting.OnRoutingChangedListener {
        final RouteCore.Item it;
        final AudioDeviceInfo target;
        volatile boolean cut = false, open = false, strayed = false;
        volatile AudioTrack track;
        volatile String where = "";

        Play(RouteCore.Item it, AudioDeviceInfo target) {
            super("kts-route-" + it.id);
            this.it = it;
            this.target = target;
        }

        /** 즉시 무음 + 중단 (어느 스레드에서나) */
        void cut() { cut = true; hush(); }

        void hush() {
            AudioTrack t = track;
            if (t == null) return;
            try { t.setVolume(0f); t.pause(); t.flush(); } catch (Exception e) { /* 이미 닫힘 */ }
        }

        /** 1 = 정한 곳으로만 나감, 0 = 아직 모름, -1 = 다른 곳으로 나감 */
        int check(AudioRouting t) {
            List<AudioDeviceInfo> l = routed(t);
            if (l == null || l.isEmpty()) return 0;
            StringBuilder names = new StringBuilder();
            boolean ok = true;
            for (AudioDeviceInfo d : l) {
                names.append(names.length() > 0 ? " + " : "").append(label(d));
                if (!(it.sink == RouteCore.SPK ? isSpk(d.getType()) : d.getId() == target.getId())) ok = false;
            }
            where = names.toString();
            return ok ? 1 : -1;
        }

        @Override public void onRoutingChanged(AudioRouting r) {
            if (open && check(r) < 0) { strayed = true; hush(); }
        }

        @Override public void run() {
            int res = RouteCore.BROKEN;
            AudioTrack t = null;
            try {
                Wav w = Wav.read(file(it.id));
                byte[] pcm = w.stereo(it.pan);     // 한쪽 귀만 낼 때 반대쪽은 완전한 무음
                int ch = AudioFormat.CHANNEL_OUT_STEREO, frame = 4, step = w.rate / 50 * frame;          // 20ms
                int min = AudioTrack.getMinBufferSize(w.rate, ch, AudioFormat.ENCODING_PCM_16BIT);
                t = new AudioTrack.Builder()
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .setAudioFormat(new AudioFormat.Builder().setSampleRate(w.rate).setChannelMask(ch)
                                .setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
                        .setBufferSizeInBytes(Math.max(min, step * 5))
                        .setTransferMode(AudioTrack.MODE_STREAM).build();
                t.setVolume(0f);
                boolean set = target != null && t.setPreferredDevice(target);
                t.addOnRoutingChangedListener((AudioRouting.OnRoutingChangedListener) this, b.main);
                track = t;
                long frames = 0;
                if (!set) res = RouteCore.MISROUTED;
                else {
                    t.play();
                    // 1) 무음만 보내며 실제 출력 장치 확인
                    byte[] zero = new byte[step];
                    long until = System.currentTimeMillis() + ROUTE_WAIT_MS;
                    int good = 0;
                    while (!cut && good < 3 && System.currentTimeMillis() < until) {
                        int n = t.write(zero, 0, step);
                        if (n < 0) throw new IllegalStateException("write " + n);
                        frames += n / frame;
                        good = check(t) > 0 ? good + 1 : 0;
                        if (n == 0) Thread.sleep(10);
                    }
                    if (cut) res = RouteCore.STOPPED;
                    else if (good < 3) res = RouteCore.MISROUTED;
                    else {
                        // 2) 맞는 곳이면 소리를 켠다. 도중에 다른 곳으로 바뀌면 바로 끊는다
                        open = true;
                        t.setVolume(1f);
                        int pos = 0;
                        while (!cut && !strayed && pos < pcm.length) {
                            int n = t.write(pcm, pos, Math.min(step, pcm.length - pos));
                            if (n < 0) throw new IllegalStateException("write " + n);
                            pos += n;
                            frames += n / frame;
                            if (check(t) < 0) { strayed = true; hush(); }
                            if (n == 0) Thread.sleep(10);
                        }
                        // 3) 남은 소리가 다 나올 때까지
                        if (!cut && !strayed) {
                            t.stop();
                            // 재생 위치는 출력이 바뀌면 0부터 다시 세서 끝까지 안 차는 폰이 있다.
                            // write 가 막혀 가며 보냈으므로 남은 소리는 길어야 버퍼 하나 + 장치 지연
                            long left = t.getBufferSizeInFrames() * 1000L / w.rate + (it.sink == RouteCore.SPK ? 200 : 450);
                            long end = System.currentTimeMillis() + Math.min(3000, left);
                            while (!cut && !strayed && System.currentTimeMillis() < end
                                    && (t.getPlaybackHeadPosition() & 0xFFFFFFFFL) < frames) Thread.sleep(20);
                        }
                        res = strayed ? RouteCore.MISROUTED : cut ? RouteCore.STOPPED : RouteCore.OK;
                    }
                }
            } catch (Exception e) {
                Log.w(TAG, "play", e);
                res = cut ? RouteCore.STOPPED : strayed ? RouteCore.MISROUTED : RouteCore.BROKEN;
            } finally {
                open = false;
                track = null;
                if (t != null) {
                    try { t.setVolume(0f); t.removeOnRoutingChangedListener((AudioRouting.OnRoutingChangedListener) this); } catch (Exception e) { /* 무시 */ }
                    t.release();
                }
            }
            final int r = res;
            b.main.post(new Runnable() { public void run() { finished(Play.this, r, where); } });
        }
    }

    /** TTS 가 만든 wav(16비트 PCM) 읽기 */
    static class Wav {
        int rate, channels;
        byte[] data;

        /** 스테레오 16비트로. pan: -1 왼쪽만, 1 오른쪽만, 0 양쪽 */
        byte[] stereo(int pan) {
            ByteBuffer in = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
            int n = data.length / (2 * channels);
            ByteBuffer out = ByteBuffer.allocate(n * 4).order(ByteOrder.LITTLE_ENDIAN);
            for (int i = 0; i < n; i++) {
                int v = in.getShort();
                if (channels == 2) v = (v + in.getShort()) / 2;
                out.putShort((short) (pan > 0 ? 0 : v)).putShort((short) (pan < 0 ? 0 : v));
            }
            return out.array();
        }

        static Wav read(File f) throws Exception {
            byte[] a = new byte[(int) f.length()];
            InputStream in = new FileInputStream(f);
            try {
                int o = 0, n;
                while (o < a.length && (n = in.read(a, o, a.length - o)) > 0) o += n;
            } finally { in.close(); }
            return parse(a);
        }

        static Wav parse(byte[] a) throws Exception {
            ByteBuffer z = ByteBuffer.wrap(a).order(ByteOrder.LITTLE_ENDIAN);
            if (a.length < 12 || a[0] != 'R' || a[1] != 'I' || a[2] != 'F' || a[3] != 'F') throw new Exception("not wav");
            Wav w = new Wav();
            int p = 12;
            while (p + 8 <= a.length) {
                String id = new String(a, p, 4, "US-ASCII");
                long len = z.getInt(p + 4) & 0xFFFFFFFFL;
                p += 8;
                if (id.equals("fmt ")) {
                    w.channels = z.getShort(p + 2);
                    w.rate = z.getInt(p + 4);
                    if (z.getShort(p + 14) != 16 || w.channels < 1 || w.channels > 2) throw new Exception("pcm16 only");
                } else if (id.equals("data")) {
                    int n = (int) Math.min(len == 0 ? a.length : len, a.length - p);   // 길이를 안 적는 엔진 대비
                    if (w.rate == 0) throw new Exception("no fmt");
                    n -= n % (2 * w.channels);
                    w.data = java.util.Arrays.copyOfRange(a, p, p + n);
                    if (n == 0) throw new Exception("empty");
                    return w;
                }
                p = (int) Math.min(a.length, p + len + (len & 1));
            }
            throw new Exception("no data");
        }
    }
}
