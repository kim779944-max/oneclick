package com.kts.sender;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.*;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.KeyEvent;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** KTS 문자발송기 (461) — 웹 /sender/ 를 WebView 로 띄우고, 문자앱 열기(사진·번호·문구)만 앱이 맡는다. 직접 발송(SEND_SMS) 없음. */
public class MainActivity extends Activity {

    private static final String HOME = "https://autooneclick.com/sender/?app=1&v=20261209";
    private static final int REQ_FILE = 1001;
    private WebView web;
    private ValueCallback<Uri[]> fileCb;
    private SharedPreferences pref;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        pref = getSharedPreferences("kts_sender", MODE_PRIVATE);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage(명단·문구·기록) 유지에 필수
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setUserAgentString(s.getUserAgentString() + " KTS_SENDER_APP/1.0");

        web.addJavascriptInterface(new Bridge(), "KTSApp");

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String h = u.getHost() == null ? "" : u.getHost();
                if (h.endsWith("autooneclick.com")) return false;      // 내부는 WebView
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;                                            // 밖(sms:, tel:, 다른 사이트)은 기본 앱
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, offlineHtml(), "text/html", "UTF-8", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(p.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCb = null; return false; }
                return true;
            }
        });

        web.setDownloadListener((url, ua, cd, mime, len) -> Toast
                .makeText(this, "이 링크는 앱에서 저장되지 않습니다. [결과 엑셀(CSV) 저장]을 눌러 주세요.", Toast.LENGTH_LONG).show());

        if (b != null) web.restoreState(b);
        else web.loadUrl(HOME);
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE && fileCb != null) {
            fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
        }
    }

    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && web.canGoBack()) { web.goBack(); return true; }
        return super.onKeyDown(code, e);
    }

    private String offlineHtml() {
        return "<html><head><meta name='viewport' content='width=device-width'></head><body style='background:#0b1526;color:#e9effb;font-family:sans-serif;"
             + "text-align:center;padding:70px 20px'><h3>인터넷이 없습니다</h3>"
             + "<p style='color:#b9c7db'>명단·문구·기록은 폰에 그대로 있습니다.<br>연결되면 다시 열어 주세요.</p>"
             + "<p><a href='" + HOME + "' style='color:#ff6b00;font-weight:700'>다시 열기</a></p></body></html>";
    }

    /* ================= 브리지 (window.KTSApp) ================= */
    public class Bridge {
        @JavascriptInterface public String version() { return "1.0"; }

        @JavascriptInterface public String deviceInfo() {
            return Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE;
        }

        @JavascriptInterface public String messagingApp() { return pref.getString("app", ""); }

        @JavascriptInterface public void rememberApp(String pkg) {
            pref.edit().putString("app", pkg == null ? "" : pkg).apply();
        }

        @JavascriptInterface public void markNoAddress(String pkg) {
            if (pkg != null && !pkg.isEmpty()) pref.edit().putBoolean("noAddr:" + pkg, true).apply();
            else pref.edit().putBoolean("noAddr:*", true).apply();
        }

        @JavascriptInterface public void copy(final String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("number", text));
            });
        }

        @JavascriptInterface public void reload() { runOnUiThread(() -> web.reload()); }

        @JavascriptInterface public String send(final String phone, final String body,
                                                final String imageDataUrl, final String pkg) {
            final String[] out = { "error:unknown" };
            final CountDownLatch latch = new CountDownLatch(1);
            runOnUiThread(() -> {
                try { out[0] = doSend(phone, body, imageDataUrl, pkg); }
                catch (ActivityNotFoundException e) { out[0] = "no_app"; }
                catch (Exception e) { out[0] = "error:" + e.getClass().getSimpleName(); }
                latch.countDown();
            });
            try { latch.await(5, TimeUnit.SECONDS); } catch (InterruptedException ignored) {}
            return out[0];
        }

        @JavascriptInterface public String saveFile(String name, String dataUrl) {
            try {
                byte[] bytes = decodeDataUrl(dataUrl);
                return Storage.save(MainActivity.this, name, bytes);
            } catch (Exception e) { return "error:" + e.getMessage(); }
        }
    }

    /* ================= 문자앱 열기 — 경로 A(사진+번호) / A-2(사진, 번호 없이) / B(글자만) ================= */
    private String doSend(String phone, String body, String imageDataUrl, String pkg) {
        String num = phone == null ? "" : phone.replaceAll("[^0-9+]", "");
        boolean withPhoto = imageDataUrl != null && imageDataUrl.startsWith("data:image");

        if (!num.isEmpty()) {   // 어떤 경로든 번호가 빈 경우를 대비해 미리 복사
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("number", num));
        }

        Intent i;
        if (withPhoto) {
            byte[] bytes;
            try { bytes = decodeDataUrl(imageDataUrl); } catch (Exception e) { return "error:decode"; }
            if (bytes.length > 1024 * 1024) return "too_big";
            Uri stream = writeTemp(bytes);
            boolean noAddr = pref.getBoolean("noAddr:" + (pkg == null || pkg.isEmpty() ? "*" : pkg), false);
            i = new Intent(Intent.ACTION_SEND);
            i.setType("image/jpeg");
            i.putExtra(Intent.EXTRA_STREAM, stream);
            i.putExtra(Intent.EXTRA_TEXT, body);
            i.putExtra("sms_body", body);
            if (!noAddr) {
                i.putExtra("address", num);
                i.putExtra("addresses", new String[]{ num });
            }
            i.setClipData(ClipData.newRawUri("photo", stream));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            grantToTargets(i, stream);
        } else {
            i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + num));
            i.putExtra("sms_body", body);
            i.putExtra(Intent.EXTRA_TEXT, body);
        }

        if (pkg != null && !pkg.isEmpty()) {   // 기억해 둔 문자앱이 있으면 그 앱으로 바로
            Intent direct = new Intent(i);
            direct.setPackage(pkg);
            if (direct.resolveActivity(getPackageManager()) != null) { startActivity(direct); return "opened"; }
        }
        if (i.resolveActivity(getPackageManager()) == null) return "no_app";
        startActivity(Intent.createChooser(i, withPhoto ? "사진과 함께 보낼 문자앱" : "문자앱"));
        return "opened";
    }

    /** 선택창을 거치지 않고 특정 앱으로 갈 때도 사진 읽기 권한이 남도록 대상마다 허용 */
    private void grantToTargets(Intent intent, Uri uri) {
        List<ResolveInfo> list = getPackageManager().queryIntentActivities(intent, 0);
        for (ResolveInfo ri : list) grantUriPermission(ri.activityInfo.packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }

    private Uri writeTemp(byte[] bytes) {
        try {
            File dir = new File(getCacheDir(), "share");
            if (!dir.exists()) dir.mkdirs();
            File[] old = dir.listFiles();   // 지난 사진은 지운다(앱 캐시 안 임시 파일만)
            if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
            File f = new File(dir, "kts_" + System.currentTimeMillis() + ".jpg");
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(bytes); }
            return ShareProvider.uriFor(f.getName());
        } catch (IOException e) { throw new RuntimeException(e); }
    }

    static byte[] decodeDataUrl(String dataUrl) {
        int comma = dataUrl.indexOf(',');
        String head = comma >= 0 ? dataUrl.substring(0, comma) : "";
        String data = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
        if (head.contains(";base64")) return Base64.decode(data, Base64.DEFAULT);
        try { return java.net.URLDecoder.decode(data, "UTF-8").getBytes("UTF-8"); }
        catch (UnsupportedEncodingException e) { return data.getBytes(); }
    }
}
