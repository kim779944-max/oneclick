package com.kts.sender.v2;

import android.app.*;
import android.content.*;
import android.os.*;
import android.telephony.SmsManager;
import org.json.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** 472 — 화면이 꺼져도 도는 Foreground Service. 큐 상태는 prefs 에 저장 → 앱을 다시 켜도 마지막 성공 다음부터. */
public class SendService extends Service {
    public static final String CH = "kts_send";
    public static Engine E; static Context APP;
    Handler h; PowerManager.WakeLock wl;

    static Engine.Clock KST = new Engine.Clock() {
        public long now(){ return System.currentTimeMillis(); }
        public int hourKst(long t){ Calendar c = Calendar.getInstance(TimeZone.getTimeZone("Asia/Seoul")); c.setTimeInMillis(t); return c.get(Calendar.HOUR_OF_DAY); }
        public String dayKst(long t){ SimpleDateFormat f = new SimpleDateFormat("yyyyMMdd", Locale.KOREA); f.setTimeZone(TimeZone.getTimeZone("Asia/Seoul")); return f.format(new Date(t)); }
    };
    public static synchronized Engine engine(Context c){
        if (E == null){
            APP = c.getApplicationContext();
            E = new Engine(KST, new Random(), new Engine.Sender(){ public String send(String p, String body){
                try { SmsManager sm = SmsManager.getDefault(); ArrayList<String> parts = sm.divideMessage(body); sm.sendMultipartTextMessage(p, null, parts, null, null); return "ok"; }
                catch (Exception e){ return "fail:" + e.getClass().getSimpleName(); } } });
            load(E);
        }
        return E;
    }
    static SharedPreferences sp(){ return APP.getSharedPreferences("kts_send_v2", 0); }
    public static void save(Engine e){
        try {
            JSONObject o = new JSONObject(); JSONArray q = new JSONArray(), lg = new JSONArray(), oo = new JSONArray();
            for (Engine.Item it : e.queue) q.put(new JSONArray().put(it.phone).put(it.name).put(it.text));
            for (Engine.Rec r : e.log) lg.put(new JSONArray().put(r.phone).put(r.at).put(r.result).put(r.reason));
            for (String s : e.optout) oo.put(s);
            o.put("q", q).put("log", lg).put("oo", oo).put("next", e.next).put("cap", e.cap).put("sent", e.sentToday).put("today", e.today)
             .put("state", e.state).put("line", e.optoutLine);
            sp().edit().putString("s", o.toString()).apply();
        } catch (Exception ignored) {}
    }
    static void load(Engine e){
        try {
            String s = sp().getString("s", null); if (s == null) return; JSONObject o = new JSONObject(s);
            JSONArray q = o.getJSONArray("q"), lg = o.getJSONArray("log"), oo = o.getJSONArray("oo");
            for (int i = 0; i < q.length(); i++){ JSONArray a = q.getJSONArray(i); e.queue.add(new Engine.Item(a.getString(0), a.getString(1), a.getString(2))); }
            for (int i = 0; i < lg.length(); i++){ JSONArray a = lg.getJSONArray(i); e.log.add(new Engine.Rec(a.getString(0), a.getString(1), a.getString(2), a.getString(3))); }
            for (int i = 0; i < oo.length(); i++) e.optout.add(oo.getString(i));
            e.next = o.getInt("next"); e.cap = o.getInt("cap"); e.sentToday = o.getInt("sent"); e.today = o.getString("today"); e.optoutLine = o.getString("line");
            String st = o.getString("state"); e.state = "running".equals(st) ? "paused" : st;   /* 재시작 후엔 [이어서]를 눌러야 다시 */
        } catch (Exception ignored) {}
    }

    @Override public void onCreate(){
        super.onCreate(); engine(this); h = new Handler(Looper.getMainLooper());
        if (Build.VERSION.SDK_INT >= 26){ NotificationManager nm = getSystemService(NotificationManager.class); nm.createNotificationChannel(new NotificationChannel(CH, "문자 보내는 중", NotificationManager.IMPORTANCE_LOW)); }
        wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "kts:send"); wl.setReferenceCounted(false);
    }
    Notification note(){
        Engine e = E; String t = ("done".equals(e.state) ? "끝 " : "quiet".equals(e.state) ? "금지 시간대(21~08시) 대기 " : "capped".equals(e.state) ? "오늘 상한 도달 " : "paused".equals(e.state) ? "일시정지 " : "보내는 중 ") + e.next + "/" + e.queue.size() + (Engine.ALLOW_REAL && !e.dryRun ? "" : " · 미발송 모드");
        PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.stat_notify_chat).setContentTitle("KTS 문자발송기").setContentText(t).setOngoing(true).setContentIntent(pi).build();
    }
    final Runnable loop = new Runnable(){ public void run(){
        Engine e = E;
        if (e.tick()) save(e);
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE); nm.notify(7, note());
        if ("running".equals(e.state)) h.postDelayed(this, 500);
        else { save(e); if (wl.isHeld()) wl.release(); stopForeground(false); stopSelf(); }
    }};
    @Override public int onStartCommand(Intent i, int f, int id){
        startForeground(7, note());
        if (!wl.isHeld()) wl.acquire(6 * 3600 * 1000L);
        h.removeCallbacks(loop); h.post(loop);
        return START_STICKY;
    }
    @Override public void onDestroy(){ h.removeCallbacks(loop); if (wl != null && wl.isHeld()) wl.release(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i){ return null; }
}
