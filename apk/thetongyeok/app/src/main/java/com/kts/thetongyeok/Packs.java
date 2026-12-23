package com.kts.thetongyeok;

import android.annotation.TargetApi;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.util.Log;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 앱 자체 통역(구글 ML Kit 기기 내 번역)과 언어팩. 글자는 폰 밖으로 나가지 않는다.
 * 언어팩은 사용자가 누를 때만 받는다(언어당 약 30MB). 영어는 앱에 들어 있어 받지 않는다.
 * askVoices 의 음성 확인을 빼고는 모두 메인 스레드에서 부른다.
 * 웹으로: __ktsPacks(json) __ktsLocal(id, ok, 글) __ktsVoices(json) __ktsHear(json)
 */
class Packs {
    static final int SLOW_MS = 5 * 60 * 1000;

    final Bridge b;
    final RemoteModelManager models = RemoteModelManager.getInstance();
    final Set<String> have = new HashSet<>();
    final Map<String, String> state = new HashMap<>();      // 코드 → busy | fail 이유
    final LinkedHashMap<String, Translator> open = new LinkedHashMap<>(8, .75f, true);
    boolean loaded = false;

    Packs(Bridge bridge) { b = bridge; }

    /* ── 인터넷 ───────────────────────────────────────────────── */
    static NetworkCapabilities net(Context c) {
        ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
        Network n = cm == null ? null : cm.getActiveNetwork();
        return n == null ? null : cm.getNetworkCapabilities(n);
    }

    static boolean online(Context c) {
        NetworkCapabilities n = net(c);
        return n != null && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    static boolean wifi(Context c) {
        NetworkCapabilities n = net(c);
        return n != null && (n.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || n.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }

    /* ── 언어팩 ───────────────────────────────────────────────── */
    boolean ready(String l) { return TranslateLanguage.ENGLISH.equals(l) || have.contains(l); }

    static TranslateRemoteModel model(String l) { return new TranslateRemoteModel.Builder(l).build(); }

    void refresh(final Runnable then) {
        models.getDownloadedModels(TranslateRemoteModel.class).addOnCompleteListener(t -> {
            if (t.isSuccessful()) {
                have.clear();
                for (TranslateRemoteModel m : t.getResult()) have.add(m.getLanguage());
                loaded = true;
            } else Log.w(Router.TAG, "packs", t.getException());
            tell();
            if (then != null) then.run();
        });
    }

    void tell() {
        try {
            JSONObject o = new JSONObject().put("all", new JSONArray(TranslateLanguage.getAllLanguages()))
                    .put("have", new JSONArray(have)).put("state", new JSONObject(state));
            b.js("window.__ktsPacks&&window.__ktsPacks(" + Bridge.q(o.toString()) + ")");
        } catch (Exception e) { Log.w(Router.TAG, "packs json", e); }
    }

    void set(String l, String s) {
        if (s == null) state.remove(l); else state.put(l, s);
        tell();
    }

    /** anyNet = 와이파이가 아니어도 받기(사용자가 고름) */
    void get(final String l, boolean anyNet) {
        if (!TranslateLanguage.getAllLanguages().contains(l) || ready(l) || "busy".equals(state.get(l))) { tell(); return; }
        // 조건이 안 맞으면 ML Kit 는 끝없이 기다리므로 먼저 확인해서 이유를 알려 준다
        if (!online(b.act)) { set(l, "nonet"); return; }
        if (!anyNet && !wifi(b.act)) { set(l, "nowifi"); return; }
        set(l, "busy");
        DownloadConditions.Builder c = new DownloadConditions.Builder();
        if (!anyNet) c.requireWifi();
        final Runnable slow = () -> { if ("busy".equals(state.get(l))) set(l, "slow"); };
        b.main.postDelayed(slow, SLOW_MS);
        models.download(model(l), c.build()).addOnCompleteListener(t -> {
            b.main.removeCallbacks(slow);
            if (t.isSuccessful()) { have.add(l); set(l, null); }
            else { Log.w(Router.TAG, "pack " + l, t.getException()); set(l, "fail"); }
        });
    }

    void del(final String l) {
        for (String k : open.keySet().toArray(new String[0]))
            if (k.startsWith(l + "|") || k.endsWith("|" + l)) open.remove(k).close();
        models.deleteDownloadedModel(model(l)).addOnCompleteListener(t -> refresh(null));
    }

    /* ── 번역 ─────────────────────────────────────────────────── */
    void answer(String id, boolean ok, String text) {
        b.js("window.__ktsLocal&&window.__ktsLocal(" + Bridge.q(id) + "," + ok + "," + Bridge.q(text) + ")");
    }

    void translate(final String text, final String from, final String to, final String id) {
        if (!loaded) { refresh(() -> run(text, from, to, id)); return; }
        run(text, from, to, id);
    }

    void run(String text, String from, String to, final String id) {
        if (!ready(from) || !ready(to)) {
            answer(id, false, "need:" + (ready(from) ? "" : from) + "," + (ready(to) ? "" : to));
            return;
        }
        try {
            String k = from + "|" + to;
            Translator t = open.get(k);
            if (t == null) {
                t = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build());
                open.put(k, t);
                if (open.size() > 4) open.remove(open.keySet().iterator().next()).close();   // 가장 오래 안 쓴 것
            }
            t.translate(text).addOnSuccessListener(r -> answer(id, true, r))
                    .addOnFailureListener(e -> { Log.w(Router.TAG, "local", e); answer(id, false, "error"); });
        } catch (Exception e) {
            Log.w(Router.TAG, "local", e);
            answer(id, false, "error");
        }
    }

    /* ── 언어별 음성·음성인식 ─────────────────────────────────── */
    /** tags: 확인할 언어 코드 배열(JSON). 결과: 코드 → 1 됨, 0 음성 데이터 필요, -1 없음 */
    void askVoices(final String tags) {
        final TextToSpeech tts = b.tts;
        if (!b.ttsReady || tts == null) return;            // 준비되면 onInit 이 웹에 다시 묻게 한다
        b.pool.execute(() -> {
            try {
                JSONArray a = new JSONArray(tags);
                JSONObject o = new JSONObject();
                for (int i = 0; i < a.length(); i++) {
                    int r = tts.isLanguageAvailable(Locale.forLanguageTag(a.getString(i)));
                    o.put(a.getString(i), r >= TextToSpeech.LANG_AVAILABLE ? 1 : r == TextToSpeech.LANG_MISSING_DATA ? 0 : -1);
                }
                b.js("window.__ktsVoices&&window.__ktsVoices(" + Bridge.q(o.toString()) + ")");
            } catch (Exception e) { Log.w(Router.TAG, "voices", e); }
        });
    }

    static Intent hearIntent(String tag) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag);
    }

    /** 이 폰의 음성인식이 아는 언어(Android 13+). 알 수 없는 폰은 아무것도 알리지 않는다 */
    void askHear(String tag) {
        if (Build.VERSION.SDK_INT < 33 || !SpeechRecognizer.isRecognitionAvailable(b.act)) return;
        try { Hear.ask(b, tag); } catch (Exception e) { Log.w(Router.TAG, "hear", e); }
    }

    /** 인터넷 없이 듣기용 음성인식 데이터 받기(폰의 음성인식 서비스가 받는다) */
    void getHear(String tag) {
        if (Build.VERSION.SDK_INT < 33) return;
        try { Hear.download(b, tag); } catch (Exception e) { Log.w(Router.TAG, "hear get", e); }
    }

    @TargetApi(33)
    static class Hear {
        static void ask(final Bridge b, String tag) {
            final SpeechRecognizer s = SpeechRecognizer.createSpeechRecognizer(b.act);
            s.checkRecognitionSupport(hearIntent(tag), b.act.getMainExecutor(), new RecognitionSupportCallback() {
                @Override public void onSupportResult(RecognitionSupport r) {
                    try {
                        JSONObject o = new JSONObject().put("online", arr(r.getOnlineLanguages()))
                                .put("installed", arr(r.getInstalledOnDeviceLanguages()))
                                .put("pending", arr(r.getPendingOnDeviceLanguages()))
                                .put("supported", arr(r.getSupportedOnDeviceLanguages()));
                        b.js("window.__ktsHear&&window.__ktsHear(" + Bridge.q(o.toString()) + ")");
                    } catch (Exception e) { Log.w(Router.TAG, "hear json", e); }
                    s.destroy();
                }
                @Override public void onError(int error) { Log.i(Router.TAG, "hear support error " + error); s.destroy(); }
            });
        }

        static JSONArray arr(List<String> l) { return new JSONArray(l); }

        static void download(final Bridge b, String tag) {
            final SpeechRecognizer s = SpeechRecognizer.createSpeechRecognizer(b.act);
            s.triggerModelDownload(hearIntent(tag));
            b.main.postDelayed(s::destroy, 5000);
        }
    }

    void destroy() {
        for (Translator t : open.values()) t.close();
        open.clear();
    }
}
