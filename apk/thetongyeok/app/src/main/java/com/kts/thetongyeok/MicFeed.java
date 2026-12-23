package com.kts.thetongyeok;

import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.ParcelFileDescriptor;
import android.speech.RecognizerIntent;
import android.util.Log;

import java.io.OutputStream;

/**
 * 폰 내장 마이크 고정. 마이크 달린 유선·USB 이어폰을 꽂으면 음성인식이 그쪽 마이크를 쓰므로,
 * 앱이 내장 마이크로 직접 녹음해 음성인식에 넘긴다(Android 13+). 소리는 저장하지 않는다.
 * [내가 말하기] 동안에는 거꾸로 이어폰 마이크로 녹음해 넘긴다(ear). 블루투스는 Bridge 가 마이크 길을 먼저 연다.
 */
@TargetApi(33)
class MicFeed extends Thread {
    static final int RATE = 16000;
    interface Bad {
        void onBad();                              // 정한 마이크로 녹음되지 않음
        void onReady();                            // 이어폰 마이크 소리가 들어오기 시작함(ear 일 때만)
    }
    static final int EAR_WAIT_MS = 3000;

    final AudioRecord rec;
    final ParcelFileDescriptor read, write;
    final Bad bad;
    final AudioManager am;
    final boolean ear;
    volatile boolean stop = false;
    volatile long loudAt = 0;                      // 마지막으로 말소리만 한 소리가 들어온 때
    byte[] head = null;                            // 막힌 음성인식에 다시 들려줄 앞 소리(메모리에만 둔다)
    final byte[] ring = new byte[RATE * 2 * 6];    // 최근 6초
    long rung = 0;
    volatile int loudMs = 0;                       // 말소리만 한 소리가 들어온 시간
    double peak = 0;
    int count = 0;
    double floor = 400;                            // 주변 소음 크기(따라가며 잰다)

    /** 꽂힌 기기의 마이크가 폰 마이크를 밀어낼 수 있는 상태인가 */
    static boolean needed(AudioManager am) {
        if (am == null) return false;
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS)) if (plugged(d.getType())) return true;
        return false;
    }

    static boolean plugged(int t) {
        return t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_USB_DEVICE
                || t == AudioDeviceInfo.TYPE_USB_HEADSET || t == 26 /* BLE_HEADSET */;
    }

    /** 이어폰 마이크(유선·USB·블루투스) */
    static boolean earType(int t) { return plugged(t) || t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO; }

    static AudioDeviceInfo earMic(AudioManager am) {
        AudioDeviceInfo bt = null;
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
            if (!earType(d.getType())) continue;
            if (d.getType() != AudioDeviceInfo.TYPE_BLUETOOTH_SCO && d.getType() != 26) return d;    // 유선·USB 먼저
            bt = d;
        }
        return bt;
    }

    @SuppressLint("MissingPermission")             // 부르기 전에 확인함(Bridge.startRec)
    MicFeed(AudioManager am, boolean ear, Bad bad) throws Exception {
        super("kts-mic");
        this.am = am;
        this.ear = ear;
        this.bad = bad;
        AudioDeviceInfo mic = null;
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS))
            if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_MIC) { mic = d; break; }
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE,
                AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE * 2 * 2));     // 2초: 앞 소리를 넘기는 동안 새 소리를 잃지 않게
        if (rec.getState() != AudioRecord.STATE_INITIALIZED || (!ear && (mic == null || !rec.setPreferredDevice(mic)))) {
            rec.release();
            throw new Exception("no builtin mic");
        }
        ParcelFileDescriptor[] p = ParcelFileDescriptor.createPipe();
        read = p[0];
        write = p[1];
    }

    void into(Intent i) {
        i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, read);
        i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1);
        i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT);
        i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, RATE);
    }

    /** 문장 끝 — 소리 길을 닫아야 음성인식이 결과를 낸다 */
    void finish() { stop = true; }

    /** 완전히 정리 */
    void close() {
        stop = true;
        try { read.close(); } catch (Exception e) { /* 무시 */ }
    }

    @Override public void run() {
        OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(write);
        boolean wrong = false;
        try {
            rec.startRecording();
            byte[] buf = new byte[1280];           // 40ms
            if (ear && !waitEar(buf)) { wrong = true; return; }
            if (head != null) { keep(head, head.length); out.write(head); head = null; }
            while (!stop) {
                int n = rec.read(buf, 0, buf.length);
                if (n < 0) { wrong = true; break; }
                AudioDeviceInfo d = rec.getRoutedDevice();
                if (d != null && (ear ? !earType(d.getType()) : d.getType() != AudioDeviceInfo.TYPE_BUILTIN_MIC)) { wrong = true; break; }
                level(buf, n);
                keep(buf, n);
                out.write(buf, 0, n);
            }
        } catch (Exception e) {
            Log.i(Router.TAG, "mic feed closed: " + e.getMessage());   // 음성인식이 먼저 닫음
        } finally {
            try { out.close(); } catch (Exception e) { /* 무시 */ }
            try { rec.stop(); } catch (Exception e) { /* 무시 */ }
            rec.release();
            if (wrong && !stop) bad.onBad();
        }
    }

    /** 아직 말하는 중인가(최근 0.6초 안에 주변 소음보다 뚜렷이 큰 소리) */
    boolean talking() { return System.currentTimeMillis() - loudAt < 600; }

    synchronized void keep(byte[] b, int n) {
        for (int i = 0; i < n; i++) ring[(int) ((rung + i) % ring.length)] = b[i];
        rung += n;
    }

    /** 최근 6초 소리 */
    synchronized byte[] recent() {
        int n = (int) Math.min(rung, ring.length);
        byte[] r = new byte[n];
        for (int i = 0; i < n; i++) r[i] = ring[(int) ((rung - n + i) % ring.length)];
        return r;
    }

    void level(byte[] b, int n) {
        double s = 0;
        for (int i = 0; i + 1 < n; i += 2) { int v = (b[i + 1] << 8) | (b[i] & 0xff); s += (double) v * v; }
        double r = Math.sqrt(s / Math.max(1, n / 2));
        peak = Math.max(peak, r);
        if (++count % 125 == 0) { Log.i(Router.TAG, "level peak=" + (int) peak + " floor=" + (int) floor); peak = 0; }   // 5초마다
        floor = r < floor ? floor * 0.8 + r * 0.2 : floor * 1.005 + 0.2;
        if (r > floor * 2.5 + 60) { loudAt = System.currentTimeMillis(); loudMs += 40; }
    }

    /** 이어폰 마이크에서 실제 소리가 들어올 때까지. 그 전 소리는 버린다 */
    boolean waitEar(byte[] buf) {
        long t0 = System.currentTimeMillis(), good = 0;
        while (!stop && System.currentTimeMillis() - t0 < EAR_WAIT_MS) {
            AudioDeviceInfo d = rec.getRoutedDevice();
            if (d == null || !earType(d.getType())) {
                good = 0;
                AudioDeviceInfo m = earMic(am);
                if (m != null) rec.setPreferredDevice(m);
            } else if (good == 0) good = System.currentTimeMillis();
            int n = rec.read(buf, 0, buf.length);
            if (n < 0) return false;
            boolean sound = false;
            for (int i = 0; i < n && !sound; i++) sound = buf[i] != 0;
            // 조용할 때 완전한 무음을 보내는 이어폰도 있어 1.2초면 열린 것으로 본다
            if (good != 0 && (sound || System.currentTimeMillis() - good > 1200)) {
                Log.i(Router.TAG, "ear mic type=" + d.getType() + " after " + (System.currentTimeMillis() - t0) + "ms sound=" + sound);
                bad.onReady();
                return true;
            }
        }
        return stop;
    }
}
