package com.kts.sender.v2;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;
import org.json.*;

/** 472 — 화면은 assets/index.html(딥네이비·오렌지), 엔진·서비스는 Java. 브리지 window.KTS2 */
public class MainActivity extends Activity {
    WebView w;
    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        w = new WebView(this); setContentView(w);
        w.getSettings().setJavaScriptEnabled(true); w.getSettings().setDomStorageEnabled(true);
        w.addJavascriptInterface(new Bridge(), "KTS2");
        w.loadUrl("file:///android_asset/index.html");
    }
    void svc(){ Intent i = new Intent(this, SendService.class); if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i); }
    class Bridge {
        @JavascriptInterface public String status(){
            Engine e = SendService.engine(MainActivity.this);
            try { java.util.Calendar c = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Seoul"));
                return new JSONObject().put("state", e.state).put("next", e.next).put("total", e.queue.size()).put("sent", e.sentToday).put("cap", e.cap)
                    .put("dry", e.dryRun || !Engine.ALLOW_REAL).put("allowReal", Engine.ALLOW_REAL).put("optout", e.optout.size()).put("line", e.optoutLine)
                    .put("quietLeft", Engine.quietLeftMin(c.get(java.util.Calendar.HOUR_OF_DAY), c.get(java.util.Calendar.MINUTE))).put("logN", e.log.size()).toString(); }
            catch (Exception x){ return "{}"; }
        }
        @JavascriptInterface public String setQueue(String json){
            Engine e = SendService.engine(MainActivity.this);
            try { JSONArray a = new JSONArray(json); e.queue.clear(); e.log.clear(); e.next = 0; e.state = "idle";
                for (int i = 0; i < a.length(); i++){ JSONObject o = a.getJSONObject(i); e.queue.add(new Engine.Item(o.optString("phone"), o.optString("name"), o.optString("text"))); }
                SendService.save(e); return "ok:" + e.queue.size(); } catch (Exception x){ return "error:" + x.getMessage(); }
        }
        @JavascriptInterface public void settings(int cap, String line, String optoutCsv){
            Engine e = SendService.engine(MainActivity.this); e.setCap(cap); e.optoutLine = line == null ? "" : line.trim();
            e.optout.clear(); for (String s : (optoutCsv == null ? "" : optoutCsv).split("[,\\s]+")) { String d = Engine.digits(s); if (d.length() >= 9) e.optout.add(d); }
            SendService.save(e);
        }
        @JavascriptInterface public String preview(String text, String name){ return SendService.engine(MainActivity.this).bodyOf(new Engine.Item("", name, text)); }
        @JavascriptInterface public void start(){ SendService.engine(MainActivity.this).start(); SendService.save(SendService.E); svc(); }
        @JavascriptInterface public void pause(){ SendService.engine(MainActivity.this).pause(); SendService.save(SendService.E); }
        @JavascriptInterface public void resume(){ SendService.engine(MainActivity.this).resume(); SendService.save(SendService.E); svc(); }
        @JavascriptInterface public void stop(){ SendService.engine(MainActivity.this).stop(); SendService.save(SendService.E); }
        @JavascriptInterface public String exportCsv(){
            try { String nm = "KTS문자발송_이력_" + new java.text.SimpleDateFormat("yyyyMMdd_HHmm", java.util.Locale.KOREA).format(new java.util.Date()) + ".csv";
                return Storage.save(MainActivity.this, nm, SendService.engine(MainActivity.this).csv().getBytes("UTF-8")); } catch (Exception x){ return "error:" + x.getMessage(); }
        }
        @JavascriptInterface public void askPerms(){ if (Build.VERSION.SDK_INT >= 23) requestPermissions(Build.VERSION.SDK_INT >= 33 ? new String[]{"android.permission.SEND_SMS", "android.permission.POST_NOTIFICATIONS"} : new String[]{"android.permission.SEND_SMS"}, 1); }
        @JavascriptInterface public void battery(){ try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception ignored) {} }
        @JavascriptInterface public void notif(){ try { Intent i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS"); i.putExtra("android.provider.extra.APP_PACKAGE", getPackageName()); startActivity(i); } catch (Exception ignored) {} }
    }
}
