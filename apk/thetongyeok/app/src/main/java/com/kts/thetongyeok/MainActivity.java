package com.kts.thetongyeok;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * 더통역 앱 — 웹 더통역(thetongyeok/index.html)을 앱 안에 담아 띄우고,
 * 웹 쪽에 이미 있는 다리(window.KTSNative / window.KTShttp)를 기기 기능으로 채운다.
 *  - 음성인식: 안드로이드 SpeechRecognizer (휴대폰 마이크 → 블루투스 이어폰 스테레오 유지)
 *  - 음성: 안드로이드 TextToSpeech, 좌우 분리는 KEY_PARAM_PAN 으로 한쪽 귀에만
 *  - 번역 요청: 앱이 직접 보냄(웹 CORS 제한 없음)
 */
public class MainActivity extends Activity {
    static final int REQ_MIC = 7;
    static final String START_URL = "file:///android_asset/www/index.html";

    WebView web;
    Bridge bridge;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        final FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0A1128"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0A1128"));
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // Android 15+ 는 화면 끝까지 그려지므로 상태줄·내비게이션 바만큼 안쪽으로 띄운다
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                int l, t, r, b;
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets i = in.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                    l = i.left; t = i.top; r = i.right; b = i.bottom;
                } else {
                    l = in.getSystemWindowInsetLeft(); t = in.getSystemWindowInsetTop();
                    r = in.getSystemWindowInsetRight(); b = in.getSystemWindowInsetBottom();
                }
                v.setPadding(l, t, r, b);
                return in;
            }
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);          // 앱 안 파일(android_asset)만 읽는다
        s.setAllowContentAccess(false);
        s.setTextZoom(100);

        bridge = new Bridge(this, web);
        web.addJavascriptInterface(bridge.nativeApi, "KTSNative");
        web.addJavascriptInterface(bridge.httpApi, "KTShttp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return openOutside(req.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                for (String f : new String[]{"app-langs.js", "app-inject.js", "app-main.js"}) {
                    String js = readAsset(f);
                    if (js != null) view.evaluateJavascript(js, null);
                }
                bridge.notifyHeadset();
            }
        });

        if (saved != null) web.restoreState(saved);
        else web.loadUrl(START_URL);
    }

    /** 앱 안 화면이 아닌 주소(외부 링크)는 휴대폰 브라우저로 연다 */
    boolean openOutside(Uri u) {
        if (u == null) return true;
        String s = u.toString();
        if (s.startsWith("file:///android_asset/")) return false;
        String sc = u.getScheme();
        if ("https".equals(sc) || "http".equals(sc) || "mailto".equals(sc) || "tel".equals(sc)) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* 열 앱 없음 */ }
        }
        return true;
    }

    String readAsset(String name) {
        InputStream in = null;
        try {
            in = getAssets().open(name);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return null;
        } finally {
            if (in != null) try { in.close(); } catch (Exception e) { /* 무시 */ }
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code != REQ_MIC) return;
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        bridge.onMicPermission(ok);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        super.onPause();
        bridge.onPause();      // 화면을 떠나면 마이크를 끈다(배터리·개인정보)
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bridge != null) bridge.onResume();   // 폰을 접거나 펴고 돌아오면 이어서 듣는다
    }

    @Override
    protected void onDestroy() {
        bridge.destroy();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
