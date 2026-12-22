package com.kts.thetongyeok;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 웹 더통역이 찾는 다리 두 개를 채운다 (웹 index.html 은 고치지 않는다).
 *   window.KTSNative : startListening(lang) stopListening() isListening() speak(text, lang)
 *                      speakPan(text, lang, pan) isHeadsetOn() version()
 *   window.KTShttp   : get(url, id) post(url, body, id)
 * 웹으로 돌려주는 콜백: __ktsSpeech(type, text) __ktsHttp(id, status, body) __ktsHeadset(on)
 */
class Bridge {
    final Activity act;
    final WebView web;
    final Handler main = new Handler(Looper.getMainLooper());
    final ExecutorService pool = Executors.newFixedThreadPool(3);
    final AudioManager am;

    final Object nativeApi = new NativeApi();
    final Object httpApi = new HttpApi();

    SpeechRecognizer sr;
    boolean wanted = false;        // 웹이 "듣기"를 켜 둔 상태
    boolean pausedForTts = false;  // 통역 음성이 나오는 동안 잠깐 멈춤(자기 목소리를 다시 듣지 않게)
    String curLang = "ko-KR";
    String pendingLang = null;     // 마이크 권한을 묻는 중

    TextToSpeech tts;
    boolean ttsReady = false;
    int uttSeq = 0;
    String[] pendingSpeak = null;  // TTS 준비 전 들어온 문장 {text, lang, pan}

    AudioDeviceCallback devCb;
    Unlock unlock;                 // 좌우 분리 체험·결제

    Bridge(Activity a, WebView w) {
        act = a;
        web = w;
        am = (AudioManager) a.getSystemService(Activity.AUDIO_SERVICE);
        unlock = new Unlock(a, this);
        tts = new TextToSpeech(a.getApplicationContext(), new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (!ttsReady) return;
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { main.post(new Runnable() { public void run() { pauseRecForTts(); } }); }
                    @Override public void onDone(String id) { main.post(new Runnable() { public void run() { resumeRecAfterTts(); } }); }
                    @SuppressWarnings("deprecation")
                    @Override public void onError(String id) { main.post(new Runnable() { public void run() { resumeRecAfterTts(); } }); }
                });
                if (pendingSpeak != null) {
                    final String[] p = pendingSpeak;
                    pendingSpeak = null;
                    main.post(new Runnable() { public void run() { doSpeak(p[0], p[1], Float.parseFloat(p[2])); } });
                }
            }
        });
        if (Build.VERSION.SDK_INT >= 23 && am != null) {
            devCb = new AudioDeviceCallback() {
                @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { notifyHeadset(); }
                @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { notifyHeadset(); }
            };
            am.registerAudioDeviceCallback(devCb, main);
        }
    }

    /* ── 웹으로 보내기 ─────────────────────────────────────────── */
    void js(final String code) {
        main.post(new Runnable() {
            public void run() { try { web.evaluateJavascript(code, null); } catch (Exception e) { /* 화면 닫힘 */ } }
        });
    }

    static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    void speech(String type, String text) {
        js("window.__ktsSpeech&&window.__ktsSpeech(" + q(type) + "," + q(text) + ")");
    }

    void notifyHeadset() {
        js("window.__ktsHeadset&&window.__ktsHeadset(" + (headsetOn() ? "true" : "false") + ")");
    }

    boolean headsetOn() {
        if (am == null) return false;
        if (Build.VERSION.SDK_INT >= 23) {
            for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                int t = d.getType();
                if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                        || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == AudioDeviceInfo.TYPE_USB_HEADSET
                        || t == 26 /* TYPE_BLE_HEADSET (API 31) */) return true;
            }
            return false;
        }
        //noinspection deprecation
        return am.isWiredHeadsetOn() || am.isBluetoothA2dpOn();
    }

    /* ── 웹이 부르는 함수 ──────────────────────────────────────── */
    class NativeApi {
        @JavascriptInterface public String version() { return "1.1"; }
        @JavascriptInterface public boolean isListening() { return wanted; }
        @JavascriptInterface public boolean isHeadsetOn() { return headsetOn(); }

        @JavascriptInterface public void startListening(final String lang) {
            main.post(new Runnable() { public void run() { startRec(lang); } });
        }

        @JavascriptInterface public void stopListening() {
            main.post(new Runnable() { public void run() { stopRec(); } });
        }

        @JavascriptInterface public void speak(final String text, final String lang) {
            main.post(new Runnable() { public void run() { doSpeak(text, lang, 0f); } });
        }

        /** pan: -1 = 왼쪽 귀, 1 = 오른쪽 귀 */
        @JavascriptInterface public void speakPan(final String text, final String lang, final double pan) {
            main.post(new Runnable() { public void run() { doSpeak(text, lang, (float) Math.max(-1, Math.min(1, pan))); } });
        }

        /** 좌우 분리 이용 상태(JSON 문자열) — 웹이 체험·결제 여부를 판단 */
        @JavascriptInterface public String splitAccess() { return unlock.state(); }
        @JavascriptInterface public void startTrial() { unlock.startTrial(); }
        @JavascriptInterface public void buyUnlock() {
            main.post(new Runnable() { public void run() { unlock.buy(); } });
        }

        @JavascriptInterface public void stopSpeaking() {
            main.post(new Runnable() { public void run() { if (tts != null) tts.stop(); resumeRecAfterTts(); } });
        }
    }

    class HttpApi {
        @JavascriptInterface public void get(final String url, final String id) { request("GET", url, null, id); }
        @JavascriptInterface public void post(final String url, final String body, final String id) { request("POST", url, body, id); }
    }

    /* ── 음성인식 ─────────────────────────────────────────────── */
    void startRec(String lang) {
        if (lang != null && lang.length() > 0) curLang = lang;
        if (Build.VERSION.SDK_INT >= 23
                && act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingLang = curLang;
            act.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MainActivity.REQ_MIC);
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(act)) {
            speech("error", "unavailable");
            js("try{setStatus(document.querySelector('#talkStatus'),'<i>이 휴대폰에 음성인식 서비스가 없습니다.</i> Google 앱을 설치하거나 업데이트해 주세요.')}catch(e){}");
            return;
        }
        wanted = true;
        // 통역 음성이 아직 나오는 중이면 끝난 뒤에 듣기 시작(자기 음성을 다시 통역하지 않게)
        pausedForTts = tts != null && ttsReady && tts.isSpeaking();
        if (pausedForTts) destroyRec();
        else launch();
    }

    void onMicPermission(boolean ok) {
        String lang = pendingLang;
        pendingLang = null;
        if (ok && lang != null) startRec(lang);
        else if (!ok) speech("error", "permission");
    }

    void launch() {
        main.removeCallbacks(relaunch);
        destroyRec();
        if (!wanted || pausedForTts) return;
        try {
            sr = SpeechRecognizer.createSpeechRecognizer(act);
            sr.setRecognitionListener(listener);
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, curLang);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, curLang);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
            sr.startListening(i);
        } catch (Exception e) {
            later(800);
        }
    }

    final Runnable relaunch = new Runnable() { public void run() { launch(); } };

    void later(long ms) {
        main.removeCallbacks(relaunch);
        if (wanted && !pausedForTts) main.postDelayed(relaunch, ms);
    }

    void stopRec() {
        wanted = false;
        pausedForTts = false;
        main.removeCallbacks(relaunch);
        destroyRec();
    }

    void destroyRec() {
        if (sr != null) {
            try { sr.cancel(); } catch (Exception e) { /* 무시 */ }
            try { sr.destroy(); } catch (Exception e) { /* 무시 */ }
            sr = null;
        }
    }

    void pauseRecForTts() {
        if (!wanted || pausedForTts) return;
        pausedForTts = true;
        main.removeCallbacks(relaunch);
        destroyRec();
    }

    void resumeRecAfterTts() {
        if (!pausedForTts) return;
        if (tts != null && tts.isSpeaking()) return;   // 아직 다음 문장이 나오는 중
        pausedForTts = false;
        later(250);
    }

    static String first(Bundle b) {
        if (b == null) return "";
        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return (r != null && r.size() > 0 && r.get(0) != null) ? r.get(0).trim() : "";
    }

    final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle p) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float v) { }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int t, Bundle p) { }

        @Override public void onPartialResults(Bundle b) {
            String t = first(b);
            if (t.length() > 0) speech("partial", t);
        }

        @Override public void onResults(Bundle b) {
            String t = first(b);
            if (t.length() > 0) speech("final", t);
            later(250);                                   // 끊김 없이 다시 듣기
        }

        @Override public void onError(int err) {
            if (err == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                wanted = false;
                speech("error", "permission");
                return;
            }
            if (err == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) { later(900); return; }
            if (err == SpeechRecognizer.ERROR_NETWORK || err == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
                    || err == SpeechRecognizer.ERROR_SERVER) {
                speech("error", "network");
                later(1500);
                return;
            }
            later(350);                                   // 말 없음·시간 초과 등: 계속 듣기
        }
    };

    /* ── 음성(TTS) ────────────────────────────────────────────── */
    void doSpeak(String text, String lang, float pan) {
        if (text == null || text.trim().length() == 0) return;
        if (!ttsReady || tts == null) {
            pendingSpeak = new String[]{text, lang == null ? "ko-KR" : lang, String.valueOf(pan)};
            return;
        }
        try {
            Locale loc = Locale.forLanguageTag(lang == null || lang.length() == 0 ? "ko-KR" : lang);
            int r = tts.setLanguage(loc);
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) {
                js("try{var n=document.querySelector('#talkStatus');if(n)setStatus(n,'<i>이 휴대폰에 " + loc.getDisplayLanguage(Locale.KOREAN)
                        + " 음성이 없습니다.</i> 설정 → 텍스트 음성 변환에서 음성 데이터를 받아 주세요.')}catch(e){}");
            }
            Bundle p = new Bundle();
            p.putFloat(TextToSpeech.Engine.KEY_PARAM_PAN, pan);
            p.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "u" + (++uttSeq));
        } catch (Exception e) { /* 무시 */ }
    }

    /* ── 번역 요청(https 만) ──────────────────────────────────── */
    void request(final String method, final String url, final String body, final String id) {
        pool.execute(new Runnable() {
            public void run() {
                int code = 0;
                String text = "";
                HttpURLConnection c = null;
                try {
                    if (url == null || !url.startsWith("https://")) throw new IllegalArgumentException("https only");
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestMethod(method);
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(15000);
                    c.setRequestProperty("Accept", "application/json, text/plain, */*");
                    if (body != null) {
                        c.setDoOutput(true);
                        c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                        OutputStream o = c.getOutputStream();
                        o.write(body.getBytes("UTF-8"));
                        o.close();
                    }
                    code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    if (in != null) {
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        in.close();
                        text = out.toString("UTF-8");
                    }
                } catch (Exception e) {
                    if (code == 0) code = 599;
                    text = String.valueOf(e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
                js("window.__ktsHttp&&window.__ktsHttp(" + q(id) + "," + code + "," + q(text) + ")");
            }
        });
    }

    /* ── 화면 수명 ────────────────────────────────────────────── */
    void onPause() {
        if (wanted) {
            stopRec();
            js("try{if(typeof stopListening==='function')stopListening()}catch(e){}");
        }
        if (tts != null) tts.stop();
    }

    void destroy() {
        stopRec();
        if (unlock != null) unlock.destroy();
        if (tts != null) { try { tts.shutdown(); } catch (Exception e) { /* 무시 */ } tts = null; }
        if (devCb != null && am != null && Build.VERSION.SDK_INT >= 23) am.unregisterAudioDeviceCallback(devCb);
        pool.shutdownNow();
    }
}
