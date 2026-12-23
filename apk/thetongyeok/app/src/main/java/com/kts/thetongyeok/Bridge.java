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
    MicFeed feed;                  // 내장 마이크 고정용(마이크 달린 유선·USB 이어폰을 꽂았을 때만)
    int feedFails = 0;
    boolean noFeed = false;        // 이 폰의 음성인식은 앱이 넘기는 소리를 받지 않음 → 예전 방식(알림음이 남)
    int feedBad = 0;
    MicFeed next = null;           // 다음 마디 소리 — 결과를 기다리고 다시 켜는 동안의 말을 놓치지 않게 미리 받아 둔다
    boolean srIdle = false;        // 음성인식이 한 마디를 끝내고 쉬는 중 → 부수지 않고 다시 쓴다(부수면 1초쯤 못 듣는다)
    boolean srOffline = false;
    int offTry = 0;                // 인터넷이 잠깐 끊긴 것인지 다시 확인한 횟수
    String segs = "";              // 이번 마디에서 음성인식이 먼저 끝낸 앞부분(뒤의 글자가 앞을 지우고 새로 시작한다)
    boolean cutNow = false;        // 말이 이어지는데 끊은 것 → 화면이 다음 말과 이어 붙인다
    long grewAt = 0;               // 글자가 마지막으로 늘어난 때
    long heardAt = 0;              // 이번 마디의 첫 글자가 나온 때
    int cutMs = 20000;             // 쉬지 않고 이어지는 말은 이만큼에서 끊어 번역(영화는 짧게)
    String heard = "";             // 앱이 소리를 넘기는 동안(feed) 지금까지 알아들은 글자 — 최종 결과가 안 오는 폰이 있다
    boolean earMic = false;        // 내가 말하는 동안: 이어폰 마이크로 듣는다
    boolean btMic = false;         // 블루투스 이어폰의 마이크 길을 열어 둠
    long btMicOff = 0;
    boolean away = false;          // 듣던 중에 화면을 잠깐 떠남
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
    final Packs packs;             // 앱 자체 통역·언어팩
    final Router router;           // 소리 버튼(파일 합성 → 장치 지정 재생)

    Bridge(Activity a, WebView w) {
        act = a;
        web = w;
        am = (AudioManager) a.getSystemService(Activity.AUDIO_SERVICE);
        unlock = new Unlock(a, this);
        router = new Router(this);
        packs = new Packs(this);
        tts = new TextToSpeech(a.getApplicationContext(), new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                ttsReady = status == TextToSpeech.SUCCESS;
                if (!ttsReady) return;
                // 폰의 음성 설정(속도·음높이)이 빠르게 돼 있어도 통역은 늘 보통으로
                tts.setSpeechRate(1.0f);
                tts.setPitch(1.0f);
                js("window.__ktsTtsReady&&window.__ktsTtsReady()");
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { if (Router.mine(id)) return; main.post(new Runnable() { public void run() { pauseRecForTts(); } }); }
                    @Override public void onDone(String id) { if (Router.mine(id)) { routed(id, true); return; } main.post(new Runnable() { public void run() { resumeRecAfterTts(); } }); }
                    @SuppressWarnings("deprecation")
                    @Override public void onError(String id) { if (Router.mine(id)) { routed(id, false); return; } main.post(new Runnable() { public void run() { resumeRecAfterTts(); } }); }
                    @Override public void onError(String id, int code) { android.util.Log.i(Router.TAG, "tts error " + code + " " + id); onError(id); }
                    @Override public void onStop(String id, boolean interrupted) { if (Router.mine(id)) routed(id, false); }
                    void routed(final String id, final boolean ok) { main.post(new Runnable() { public void run() { router.synthDone(id, ok); } }); }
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
                @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { notifyHeadset(); router.devicesChanged(); }
                @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { notifyHeadset(); router.devicesChanged(); }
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

        /** true = 다음 듣기부터 이어폰 마이크로(내가 말할 때), false = 폰 마이크로 */
        @JavascriptInterface public void earMic(final boolean on) {
            main.post(new Runnable() { public void run() { setEarMic(on); } });
        }

        /** 시험판에서만: 음성인식이 마이크를 직접 열게 해 비교한다 */
        @JavascriptInterface public void directMic(final boolean on) {
            if ((act.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0) return;
            main.post(new Runnable() { public void run() { noFeed = on; destroyRec(); later(300); } });
        }

        /** 영화·뉴스: 영어는 앱이 직접 쉬지 않고 알아듣는다(WhisperEar). 다른 언어·대화는 폰의 음성인식 */
        @JavascriptInterface public void ownEar(final boolean on) {
            main.post(new Runnable() { public void run() {
                if (own == on) return;
                own = on;
                if (wanted) { destroyRec(); later(300); }
            } });
        }
        @JavascriptInterface public boolean ownEarOn() { return ownNow(); }

        /** 쉬지 않고 이어지는 말을 몇 ms 에서 끊어 번역할지 */
        @JavascriptInterface public void cutAfter(final int ms) {
            main.post(new Runnable() { public void run() { cutMs = Math.max(4000, ms); } });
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

        /** 소리 버튼을 고름 — mode: split(1ㄱ) caption(1ㄴ) ear(2) ext(3) normal(4) ""(아직 안 고름) */
        @JavascriptInterface public void routeSet(final String mode, final boolean meLeft) {
            main.post(new Runnable() { public void run() { router.core.set(mode == null ? "" : mode, meLeft); } });
        }
        /** in: true = 상대 말 번역, false = 내 말 번역. 어디로 낼지는 앱의 고정표가 정한다 */
        @JavascriptInterface public void routeSpeak(final String text, final String lang, final boolean in) {
            main.post(new Runnable() { public void run() { router.speak(text, lang, in); } });
        }
        @JavascriptInterface public void routeTest(final String mode, final boolean meLeft,
                final String inText, final String inLang, final String outText, final String outLang) {
            main.post(new Runnable() { public void run() { router.test(mode, meLeft, inText, inLang, outText, outLang); } });
        }
        @JavascriptInterface public String routeDevices() { return router.devicesJson(); }
        /** 이 기기는 이어폰("ear") / 외부 스피커("ext") — 기억한다 */
        @JavascriptInterface public void routeKind(final String key, final String kind) {
            main.post(new Runnable() { public void run() { router.setKind(key, kind); } });
        }

        /** 짧은 진동(폰의 터치 진동 설정을 따른다) */
        @JavascriptInterface public void tick() {
            main.post(new Runnable() { public void run() { web.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS); } });
        }

        /* 앱 자체 통역·언어팩(Packs). 언어 코드는 ML Kit 코드, askVoices·hear 는 음성 코드(ko-KR) */
        @JavascriptInterface public boolean isOnline() { return Packs.online(act); }
        @JavascriptInterface public void localTranslate(final String text, final String from, final String to, final String id) {
            main.post(new Runnable() { public void run() { packs.translate(text, from, to, id); } });
        }
        @JavascriptInterface public void packRefresh() { main.post(new Runnable() { public void run() { packs.refresh(null); } }); }
        @JavascriptInterface public void packGet(final String l, final boolean anyNet) {
            main.post(new Runnable() { public void run() { packs.get(l, anyNet); } });
        }
        @JavascriptInterface public void packDelete(final String l) { main.post(new Runnable() { public void run() { packs.del(l); } }); }
        @JavascriptInterface public void askVoices(final String tags) { main.post(new Runnable() { public void run() { packs.askVoices(tags); } }); }
        @JavascriptInterface public void askHear(final String tag) { main.post(new Runnable() { public void run() { packs.askHear(tag); } }); }
        @JavascriptInterface public void hearGet(final String tag) { main.post(new Runnable() { public void run() { packs.getHear(tag); } }); }

        /** 고른 언어 "내 언어|상대 언어" — 앱을 다시 켜도 그대로 */
        @JavascriptInterface public String keptLangs() {
            return act.getSharedPreferences("langs", Activity.MODE_PRIVATE).getString("pair", "");
        }
        @JavascriptInterface public void keepLangs(String my, String their) {
            act.getSharedPreferences("langs", Activity.MODE_PRIVATE).edit().putString("pair", my + "|" + their).commit();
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
        act.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);                        // 듣는 동안(영화 등) 화면이 꺼지지 않게
        // 통역 음성이 아직 나오는 중이면 끝난 뒤에 듣기 시작(자기 음성을 다시 통역하지 않게)
        pausedForTts = voiceOut();
        if (pausedForTts) destroyRec();
        else launch();
    }

    void onMicPermission(boolean ok) {
        String lang = pendingLang;
        pendingLang = null;
        if (ok && lang != null) startRec(lang);
        else if (!ok) speech("error", "permission");
    }

    boolean own = false, ownBad = false;
    WhisperEar wear = null;
    boolean ownNow() { return own && !ownBad && !earMic && curLang.startsWith("en") && WhisperEar.can(); }

    void launchOwn() {
        if (wear != null) return;                         // 이미 듣는 중 — 끊지 않는다
        destroyRec();
        final WhisperEar[] me = new WhisperEar[1];
        try {
            me[0] = new WhisperEar(am, act.getAssets(), new WhisperEar.Out() {
                public void say(final String type, final String text) {
                    main.post(new Runnable() { public void run() { if (wear == me[0]) speech(type, text); } });
                }
                public void bad(final String why) {
                    main.post(new Runnable() { public void run() {
                        if (wear != me[0]) return;
                        android.util.Log.i(Router.TAG, "own ear bad " + why);
                        if (why.equals("model") || ++feedBad >= 3) ownBad = true;    // 폰의 음성인식으로
                        destroyRec();
                        later(400);
                    } });
                }
            });
            wear = me[0];
            wear.start();
        } catch (Exception e) {
            android.util.Log.i(Router.TAG, "own ear " + e);
            wear = null;
            if (++feedBad >= 3) ownBad = true;
            later(600);
        }
    }

    void launch() {
        main.removeCallbacks(relaunch);
        if (!wanted || pausedForTts) { destroyRec(); return; }
        if (ownNow() && System.currentTimeMillis() - btMicOff >= 400) { launchOwn(); return; }
        if (wear != null) destroyRec();
        long gone = System.currentTimeMillis() - btMicOff;
        if (!earMic && gone < 400) { later(400 - gone); return; }      // 이어폰 마이크 길이 닫힌 뒤에 폰 마이크로
        boolean offline = !Packs.online(act);             // 인터넷이 없으면 폰 안의 음성인식으로
        boolean reuse = srIdle && sr != null && !earMic && offline == srOffline;
        MicFeed ready = reuse || keepNext ? next : null;
        if (reuse || keepNext) { next = null; endFeed(); }
        else destroyRec();
        keepNext = false;
        try {
            if (!reuse) sr = offline && Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(act)
                    ? SpeechRecognizer.createOnDeviceSpeechRecognizer(act) : SpeechRecognizer.createSpeechRecognizer(act);
            if (!reuse) sr.setRecognitionListener(listener);
            srOffline = offline;
            srIdle = false;
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, curLang);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, curLang);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            if (offline) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
            if (earMic) { launchEar(i); return; }
            // 앱이 녹음해 넘기면 음성인식이 켜고 끌 때마다 내던 알림음(띠링)이 나지 않는다
            final boolean must = MicFeed.needed(am);
            if (must || (Build.VERSION.SDK_INT >= 33 && !noFeed)) {
                if (Build.VERSION.SDK_INT < 33) { micRefused(); return; }
                boolean fresh = ready == null;
                feed = fresh ? phoneFeed() : ready;
                feed.into(i);
                if (fresh) feed.start();
                feedAt = System.currentTimeMillis();
                main.removeCallbacks(stallCheck);
                main.postDelayed(stallCheck, 2000);
            }
            sr.startListening(i);
            main.removeCallbacks(micCheck);
            main.postDelayed(micCheck, 700);
        } catch (Exception e) {
            android.util.Log.i(Router.TAG, "launch " + e);
            if (++feedBad >= 3 && !MicFeed.needed(am)) noFeed = true;
            later(800);
        }
    }

    MicFeed phoneFeed() throws Exception {
        return new MicFeed(am, false, new MicFeed.Bad() {
            public void onBad() { main.post(new Runnable() { public void run() { if (MicFeed.needed(am)) micRefused(); else feedTrouble("mic"); } }); }
            public void onReady() { }
        });
    }

    /** 넘기는 방식이 거듭 안 되면 예전 방식으로 */
    void feedTrouble(String why) {
        if (++feedBad >= 3) noFeed = true;
        android.util.Log.i(Router.TAG, "feed trouble " + why + " " + feedBad);
        destroyRec();
        later(400);
    }

    /* ── 이어폰 마이크(내가 말할 때만) ── */
    void setEarMic(boolean on) {
        earMic = on && am != null;
        if (!earMic) { closeBtMic(); return; }
        openBtMic();                                      // 여는 데 시간이 걸리므로 누르자마자
    }

    /** 블루투스는 통화용 마이크 길을 열어야 마이크를 쓸 수 있다. 말이 끝나면 바로 닫아 듣는 음질을 되돌린다 */
    void openBtMic() {
        if (btMic || Build.VERSION.SDK_INT < 33) return;
        AudioDeviceInfo m = MicFeed.earMic(am);
        if (m != null && m.getType() != AudioDeviceInfo.TYPE_BLUETOOTH_SCO && m.getType() != 26) return;   // 유선·USB
        try {
            for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || d.getType() == 26 /* BLE_HEADSET */) {
                    btMic = am.setCommunicationDevice(d);
                    android.util.Log.i(Router.TAG, "bt mic open type=" + d.getType() + " " + btMic);
                    if (btMic) return;
                }
        } catch (Exception e) { android.util.Log.w(Router.TAG, "bt mic", e); }
    }

    void closeBtMic() {
        if (!btMic) return;
        btMic = false;
        btMicOff = System.currentTimeMillis();
        try { am.clearCommunicationDevice(); } catch (Exception e) { /* 무시 */ }
    }

    void launchEar(final Intent i) {
        if (Build.VERSION.SDK_INT < 33) { earFailed(); return; }
        openBtMic();
        final MicFeed[] me = new MicFeed[1];
        try {
            me[0] = new MicFeed(am, true, new MicFeed.Bad() {
                public void onBad() { main.post(new Runnable() { public void run() { if (feed == me[0]) earFailed(); } }); }
                public void onReady() { main.post(new Runnable() { public void run() {
                    if (feed != me[0] || sr == null) return;
                    try { sr.startListening(i); } catch (Exception e) { earFailed(); }
                } }); }
            });
        } catch (Exception e) { earFailed(); return; }
        feed = me[0];
        feed.into(i);
        feed.start();
    }

    /** 이어폰 마이크를 쓸 수 없음 — 화면에 알리고 이번 말은 폰 마이크로 */
    void earFailed() {
        android.util.Log.i(Router.TAG, "ear mic failed");
        setEarMic(false);
        js("window.__ktsEarMicFail&&window.__ktsEarMicFail()");
        destroyRec();
        later(50);
    }

    /** 폰 내장 마이크로 들을 수 없음 — 다른 마이크로 몰래 듣지 않고 멈춘다 */
    void micRefused() {
        if (!wanted) return;
        stopRec();
        js("window.__ktsMicRefused&&window.__ktsMicRefused()");
    }

    /** 지금 녹음 중인 마이크가 폰 내장인지 확인 */
    final Runnable micCheck = new Runnable() { public void run() {
        if (sr == null || am == null) return;
        try {
            for (android.media.AudioRecordingConfiguration c : am.getActiveRecordingConfigurations()) {
                AudioDeviceInfo d = c.getAudioDevice();
                if (d == null) continue;
                android.util.Log.i(Router.TAG, "mic type=" + d.getType());
                if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO && System.currentTimeMillis() - btMicOff < 4000) { later(300); return; }   // 막 닫는 중
                if (MicFeed.plugged(d.getType()) || d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO) { micRefused(); return; }
            }
        } catch (Exception e) { /* 확인할 수 없는 폰 */ }
    } };

    /** 직접 넘기는 소리는 앱이 문장 끝을 정해 준다: 글자가 1.3초 동안 안 늘면 끝 */
    final Runnable feedEnd = new Runnable() { public void run() {
        final MicFeed f = feed;
        if (f == null) return;
        long at = System.currentTimeMillis();
        // 글자가 늦게 올 뿐 아직 말하는 중이면 끊지 않는다(시끄러운 곳을 생각해 3초까지만)
        if (f.talking() && at - grewAt < 3000 && at - heardAt < cutMs) { main.postDelayed(feedEnd, 200); return; }
        if (!earMic && next == null) try { next = phoneFeed(); next.start(); } catch (Exception e) { next = null; }
        cutNow = f.talking();
        // 다음 녹음이 시작된 뒤에 이번 소리 길을 닫는다
        main.postDelayed(new Runnable() { public void run() { f.finish(); } }, next != null ? 120 : 0);
        main.postDelayed(feedGiveUp, 1300);
    } };
    /** 소리를 다 보냈는데 최종 결과가 없음 */
    final Runnable feedGiveUp = new Runnable() { public void run() { if (feed != null && !settle("", "timeout")) later(50); } };

    /** 한 마디 확정. 최종 글자가 비었으면 들은 글자로. 넘길 것이 없으면 false */
    boolean settle(String t, String from) {
        if (t.length() == 0) t = heard;
        t = whole(t);
        boolean cut = !earMic && (cutNow || (feed != null && feed.talking()));
        android.util.Log.i(Router.TAG, "heard end=" + from + " len=" + t.length() + (cut ? " cut" : ""));
        heard = segs = "";
        cutNow = false;
        main.removeCallbacks(feedEnd);
        main.removeCallbacks(feedGiveUp);
        if (t.length() == 0) { miss(); return false; }
        feedBad = 0;
        speech(cut ? "cut" : "final", t);
        later(srIdle ? 0 : 250);
        return true;
    }

    int stalls = 0;                // 잇달아 막힌 횟수
    /** 말소리는 들어오는데 글자가 하나도 안 나옴 → 새로 켜고 그 소리를 다시 들려준다 */
    final Runnable stallCheck = new Runnable() { public void run() {
        if (feed == null || earMic || !wanted) return;
        if (heard.length() > 0 || segs.length() > 0) { stalls = 0; return; }       // 글자가 나오고 있음
        if (feed.loudMs < 3000 || System.currentTimeMillis() - feedAt < 5000) { main.postDelayed(this, 500); return; }
        byte[] again = stalls % 2 == 0 ? feed.recent() : null;                     // 같은 소리는 한 번만 다시
        stalls++;
        android.util.Log.i(Router.TAG, "stall " + stalls + (again != null ? " replay" : ""));
        if (again == null) miss();
        destroyRec();
        try { next = phoneFeed(); next.head = again; next.start(); } catch (Exception e) { next = null; }
        keepNext = next != null;
        later(400);                                       // 부순 음성인식이 정리될 시간
    } };
    long feedAt = 0;
    boolean keepNext = false;

    /** 앞부분까지 합친 글자 */
    String whole(String t) {
        if (segs.length() == 0 || t.startsWith(segs.substring(0, Math.min(10, segs.length())))) return t;
        return (segs + " " + t).trim();
    }

    /** 말소리는 있었는데 한 글자도 못 알아들음 */
    void miss() {
        if (feed != null && !earMic && feed.loudMs > 2500) speech("miss", "");
    }

    final Runnable relaunch = new Runnable() { public void run() { launch(); } };

    void later(long ms) {
        main.removeCallbacks(relaunch);
        if (wanted && !pausedForTts) main.postDelayed(relaunch, ms);
    }

    void stopRec() {
        wanted = false;
        act.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        pausedForTts = false;
        main.removeCallbacks(relaunch);
        destroyRec();
    }

    /** 이번 마디의 소리 길만 정리 */
    void endFeed() {
        main.removeCallbacks(micCheck);
        main.removeCallbacks(feedEnd);
        main.removeCallbacks(feedGiveUp);
        main.removeCallbacks(stallCheck);
        heard = segs = "";
        cutNow = false;
        if (feed != null) { feed.close(); feed = null; }
    }

    void destroyRec() {
        endFeed();
        if (wear != null) { wear.close(); wear = null; }
        srIdle = keepNext = false;
        if (next != null) { next.close(); next = null; }
        if (sr != null) {
            try { sr.cancel(); } catch (Exception e) { /* 무시 */ }
            try { sr.destroy(); } catch (Exception e) { /* 무시 */ }
            sr = null;
        }
    }

    /** 듣기를 멈춰야 하는 소리가 스피커로 나오는 중인가 (파일만 만드는 중이거나 이어폰으로만 나갈 때는 아님) */
    boolean voiceOut() {
        return router.speakerBusy() || (tts != null && ttsReady && !router.synthesizing() && tts.isSpeaking());
    }

    void pauseRecForTts() {
        if (!wanted || pausedForTts) return;
        pausedForTts = true;
        main.removeCallbacks(relaunch);
        destroyRec();
    }

    void resumeRecAfterTts() {
        if (!pausedForTts) return;
        if (voiceOut()) return;   // 아직 다음 문장이 나오는 중
        pausedForTts = false;
        later(250);
    }

    static String first(Bundle b) {
        if (b == null) return "";
        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return (r != null && r.size() > 0 && r.get(0) != null) ? r.get(0).trim() : "";
    }

    final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle p) { speech("ready", ""); }   // 이제 말해도 됨
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float v) { }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int t, Bundle p) { }

        @Override public void onPartialResults(Bundle b) {
            String t = first(b);
            if (t.length() > 0) {
                if (feed != null && heard.length() >= 8 && t.length() < heard.length() * 0.6
                        && !t.regionMatches(true, 0, heard, 0, Math.min(6, t.length()))) segs = whole(heard);
                speech("partial", feed != null ? whole(t) : t);
                feedFails = 0;
                offTry = 0;
                if (feed != null && !t.equals(heard)) {   // 같은 글자를 되풀이해 보내는 것은 말이 늘어난 것이 아니다
                    long at = System.currentTimeMillis();
                    if (heard.length() == 0) heardAt = at;
                    heard = t;
                    grewAt = at;
                    main.removeCallbacks(feedEnd);
                    main.postDelayed(feedEnd, Math.max(0, Math.min(1300, heardAt + cutMs - at)));
                }
            }
        }

        @Override public void onResults(Bundle b) {
            String t = first(b);
            srIdle = feed != null && !earMic;
            if (feed != null) { if (!settle(t, "results")) later(srIdle ? 0 : 250); return; }
            if (t.length() > 0) speech("final", t);
            later(250);                                   // 끊김 없이 다시 듣기
        }

        /** 이어 듣기 방식으로 도는 폰: 한 마디씩 이리로 온다 */
        @Override public void onSegmentResults(Bundle b) {
            String t = first(b);
            if (feed != null && t.length() > 0) settle(t, "segment");
        }

        @Override public void onEndOfSegmentedSession() {
            if (feed != null && !settle("", "session")) later(250);
        }

        @Override public void onError(int err) {
            if (feed != null) {
                android.util.Log.i(Router.TAG, "feed error " + err);
                // 말 없음: 음성인식은 멀쩡하니 그대로 다시 쓴다
                srIdle = !earMic && (err == SpeechRecognizer.ERROR_NO_MATCH || err == SpeechRecognizer.ERROR_SPEECH_TIMEOUT);
                if (heard.length() > 0 && settle("", "error")) return;
                if (srIdle) { miss(); later(0); return; }
            }
            if (err == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                wanted = false;
                speech("error", "permission");
                return;
            }
            if (feed != null && (err == SpeechRecognizer.ERROR_AUDIO || err == SpeechRecognizer.ERROR_CLIENT) && ++feedFails >= 3) {
                feedFails = 0;
                if (earMic) { earFailed(); return; }
                if (!MicFeed.needed(am)) { noFeed = true; later(400); return; }
                micRefused();                             // 이 폰의 음성인식이 앱이 넘기는 소리를 받지 않음
                return;
            }
            if (err == 12 /* ERROR_LANGUAGE_NOT_SUPPORTED (31) */ || err == 13 /* ERROR_LANGUAGE_UNAVAILABLE (31) */) {
                if (srOffline && ++offTry <= 3) { later(1500); return; }   // 와이파이가 바뀌는 순간일 수 있다
                offTry = 0;
                stopRec();                                // 다시 켜도 안 되는 언어 — 이유를 알리고 멈춘다
                speech("error", "lang");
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
        setEarMic(false);
        if (wanted) {
            stopRec();
            away = true;                                  // 폰을 접고 펴는 동안에도 잠깐 떠난 것으로 온다
            main.postDelayed(leave, 4000);
        }
        router.stopAll();
        if (tts != null) tts.stop();
    }

    /** 정말 떠남 — 화면의 버튼도 꺼진 것으로 */
    final Runnable leave = new Runnable() { public void run() {
        away = false;
        js("try{if(state.wantMovie)window.stopMovie();else stopListening()}catch(e){}");
    } };

    void onResume() {
        if (!away) return;
        away = false;
        main.removeCallbacks(leave);
        startRec(curLang);
    }

    void destroy() {
        main.removeCallbacks(leave);
        stopRec();
        router.destroy();
        packs.destroy();
        if (unlock != null) unlock.destroy();
        if (tts != null) { try { tts.shutdown(); } catch (Exception e) { /* 무시 */ } tts = null; }
        if (devCb != null && am != null && Build.VERSION.SDK_INT >= 23) am.unregisterAudioDeviceCallback(devCb);
        pool.shutdownNow();
    }
}
