package com.kts.thetongyeok;

import android.annotation.TargetApi;
import android.content.res.AssetManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.util.Log;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * 영화·뉴스 듣기(영어): 앱이 직접 알아듣는다(whisper.cpp). 폰의 음성인식처럼 마디마다 껐다 켜지 않으므로
 * 녹음은 한 번도 끊기지 않고, 알아듣기는 다른 스레드가 따로 한다. 소리는 메모리에만 두고 저장하지 않는다.
 */
@TargetApi(28)
class WhisperEar {
    interface Out { void say(String type, String text); void bad(String why); }

    static final int R = 16000, F = 640;                        // 한 칸 40ms
    static final int SOFT = 8 * R, HARD = 14 * R, KEEP = 60 * R;
    static native long load(AssetManager am, String path);
    static native byte[] hear(long h, float[] pcm, int n, int threads);
    static native void halt(boolean on);

    private static Boolean can = null;
    private static long model = 0;
    private static final Object LOCK = new Object();             // 모델은 한 번에 한 곳에서만 쓴다

    /** 이 폰에서 돌릴 수 있나 */
    static synchronized boolean can() {
        if (can != null) return can;
        can = false;
        if (Build.VERSION.SDK_INT < 28 || !Build.SUPPORTED_ABIS[0].equals("arm64-v8a")) return false;
        String f = "";
        try (BufferedReader r = new BufferedReader(new FileReader("/proc/cpuinfo"))) {
            for (String l; (l = r.readLine()) != null; ) if (l.startsWith("Features")) { f = l + " "; break; }
        } catch (Exception e) { /* 아래에서 걸러진다 */ }
        if (!f.contains(" asimddp ") || !f.contains(" asimdhp ")) return false;
        try { System.loadLibrary(f.contains(" i8mm ") ? "ktswh8" : "ktswh"); can = true; }
        catch (Throwable e) { Log.w(Router.TAG, "whisper lib", e); }
        return can;
    }

    final Out out;
    final MicFeed mic;
    final AssetManager assets;
    volatile boolean stop = false;
    private float[] buf = new float[KEEP];
    private double[] vol = new double[KEEP / F];
    private int n = 0;                                           // buf 에 든 소리(F 의 배수)
    private boolean lost = false;
    private double floor = 400;
    private long lastRun = 0, took = 1000;

    WhisperEar(AudioManager am, AssetManager assets, final Out out) throws Exception {
        this.out = out;
        this.assets = assets;
        mic = new MicFeed(am, false, new MicFeed.Bad() {
            public void onBad() { if (!stop) out.bad("mic"); }
            public void onReady() { }
        });
    }

    void start() {
        halt(false);
        mic.start();
        new Thread("kts-ear-in") { public void run() { take(); } }.start();
        new Thread("kts-ear") { public void run() { work(); } }.start();
    }

    void close() {
        stop = true;
        halt(true);
        mic.close();
    }

    /** 듣기만 한다. 알아듣기가 늦어도 기다리지 않는다 */
    private void take() {
        byte[] b = new byte[F * 2];
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(mic.read)) {
            while (!stop) {
                int k = 0;
                while (k < b.length) { int r = in.read(b, k, b.length - k); if (r < 0) return; k += r; }
                double s = 0;
                synchronized (this) {
                    if (n + F > KEEP) { drop(KEEP / 2); lost = true; }
                    for (int i = 0; i < F; i++) {
                        int v = (b[2 * i + 1] << 8) | (b[2 * i] & 0xff);
                        buf[n + i] = v / 32768f;
                        s += (double) v * v;
                    }
                    double r = Math.sqrt(s / F);
                    floor = r < floor ? floor * 0.8 + r * 0.2 : floor * 1.005 + 0.2;
                    vol[n / F] = r > floor * 2.5 + 60 ? r : -r;  // + 는 말소리만 한 소리
                    n += F;
                }
            }
        } catch (Exception e) { /* 닫힘 */ }
    }

    private void drop(int k) {
        k = Math.min(n, k / F * F);
        System.arraycopy(buf, k, buf, 0, n - k);
        System.arraycopy(vol, k / F, vol, 0, (n - k) / F);
        n -= k;
    }

    private void work() {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_FOREGROUND);
        synchronized (LOCK) {
            if (stop) return;
            if (model == 0) {
                long t = System.currentTimeMillis();
                model = load(assets, "whisper/base.en-q8.bin");
                Log.i(Router.TAG, "whisper load " + (System.currentTimeMillis() - t) + "ms ok=" + (model != 0));
            }
            if (model == 0) { out.bad("model"); return; }
            out.say("ready", "");
            while (!stop) {
                try { if (!step()) Thread.sleep(120); } catch (InterruptedException e) { return; }
            }
        }
    }

    /** 한 번 알아듣는다. 할 일이 없으면 false */
    private boolean step() {
        float[] pcm;
        int len, loud = 0, first = -1, last = -1;
        boolean end, miss;
        synchronized (this) {
            int c = n / F;
            for (int i = 0; i < c; i++) if (vol[i] > 0) { loud++; if (first < 0) first = i; last = i; }
            miss = lost;
            lost = false;
            if (loud < 5) {                                      // 말소리가 없다
                if (c > 50 && (last < 0 || c - last > 25)) drop(n - 10 * F);
                if (!miss) return false;
            }
            if (first > 10) { drop((first - 8) * F); last -= first - 8; }
            len = Math.min(n, 25 * R / F * F);
            end = len == n && n / F - last > 15;                 // 0.6초 조용함 = 말이 끝남
            pcm = java.util.Arrays.copyOf(buf, Math.max(len, R * 5 / 4));    // 너무 짧으면 뒤를 조용하게 채운다
        }
        if (miss) out.say("miss", "");
        if (loud < 5) return false;
        long now = System.currentTimeMillis();
        // 말하는 중이면 1.4초마다(느린 폰은 더 드물게) 들은 데까지 보여 준다
        if (!end && len < SOFT && (len < R * 3 / 2 || now - lastRun < Math.max(1400, took * 2))) return false;
        if (!end && len >= SOFT && now - lastRun < Math.max(700, took / 2)) return false;
        byte[] raw = hear(model, pcm, pcm.length, 4);
        lastRun = System.currentTimeMillis();
        took = lastRun - now;
        if (stop) return false;
        if (raw == null) { synchronized (this) { drop(len); } out.say("miss", ""); return true; }
        String[] seg = new String(raw, StandardCharsets.UTF_8).split("\n");
        StringBuilder all = new StringBuilder(), done = new StringBuilder();
        long doneAt = 0;
        for (int i = 0; i < seg.length; i++) {
            int t = seg[i].indexOf('\t');
            if (t < 0) continue;
            String s = clean(seg[i].substring(t + 1));
            if (s.length() == 0) continue;
            all.append(all.length() > 0 ? " " : "").append(s);
            long at = Long.parseLong(seg[i].substring(0, t));
            if (s.matches(".*[.?!][\"']?$") && !s.endsWith("...") && at * 16 < len - R) { done.setLength(0); done.append(all); doneAt = at; }
        }
        String text = all.toString();
        Log.i(Router.TAG, "whisper " + len / 16 + "ms took=" + took + (end ? " end" : "") + " len=" + text.length());
        if (end) {
            synchronized (this) { drop(len); }
            if (text.length() > 0 && !(loud < 20 && ghost(text))) out.say("final", text);
            return true;
        }
        if (len >= SOFT && done.length() > 0) {                  // 끝난 문장까지만 넘기고 나머지 소리는 이어서 듣는다
            synchronized (this) { drop((int) (doneAt * 16)); }
            out.say("final", done.toString());
            return true;
        }
        if (len >= HARD) {                                       // 문장이 너무 길다 → 뒤쪽 4초 가운데 가장 조용한 곳에서
            int at = quiet(len);
            byte[] r2 = hear(model, java.util.Arrays.copyOf(pcm, at), at, 4);
            synchronized (this) { drop(at); }
            StringBuilder s = new StringBuilder();
            if (r2 != null) for (String l : new String(r2, StandardCharsets.UTF_8).split("\n")) {
                int t = l.indexOf('\t');
                if (t >= 0) s.append(s.length() > 0 ? " " : "").append(clean(l.substring(t + 1)));
            }
            if (!stop && s.length() > 0) out.say("cut", s.toString().replaceAll("[\\s.…-]+$", ""));
            return true;
        }
        if (text.length() > 0) out.say("partial", text);
        return true;
    }

    private synchronized int quiet(int len) {
        int c = len / F, best = c - 13;
        double low = Double.MAX_VALUE;
        for (int i = c - 100; i < c - 13; i++) {
            double s = 0;
            for (int k = -2; k <= 2; k++) s += Math.abs(vol[i + k]);
            if (s < low) { low = s; best = i; }
        }
        return best * F;
    }

    /** [음악] (박수) 같은 소리 설명을 뺀다 */
    static String clean(String s) {
        return s.replaceAll("\\[[^\\]]*\\]|\\([^)]*\\)|♪", " ").replaceAll("\\s+", " ").trim();
    }

    /** 짧은 잡음에서 Whisper 가 지어내곤 하는 말 */
    static boolean ghost(String s) {
        return s.toLowerCase().replaceAll("[^a-z ]", "").trim().matches("you|thank you|thanks for watching|thank you for watching|bye|so|okay");
    }
}
