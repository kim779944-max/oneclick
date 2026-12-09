package com.kts.sender.v2;

import java.util.*;

/**
 * 472 — 자동 순차 발송 엔진(안드로이드 의존성 0 · PC 에서 단위 시험).
 * 큐 · 5~10초 랜덤 간격 · 일일 상한(20~200, 기본 50) · 금지 시간대 21:00~08:00 · 수신거부 · (광고)/080 문구 · 이력 CSV · 마지막 성공 다음부터 이어서.
 * ALLOW_REAL=false 인 빌드는 어떤 설정으로도 실제 발송하지 않는다(DRY_RUN 고정 · 이번 회차 대표님 승인 전).
 */
public class Engine {
    public static final boolean ALLOW_REAL = false;
    public interface Clock { long now(); int hourKst(long t); String dayKst(long t); }
    public interface Sender { String send(String phone, String body); }   /* "ok" | "fail:사유" */

    public static class Item { public String phone, name, text; public Item(String p, String n, String t){ phone=p; name=n; text=t; } }
    public static class Rec { public String phone, at, result, reason; Rec(String p, String a, String r, String why){ phone=p; at=a; result=r; reason=why; } }

    public final List<Item> queue = new ArrayList<>();
    public final List<Rec> log = new ArrayList<>();
    public final Set<String> optout = new HashSet<>();
    public int next = 0, cap = 50, sentToday = 0; public String today = "";
    public String state = "idle";            /* idle | running | paused | stopped | capped | quiet | done */
    public String optoutLine = "무료수신거부 080-000-0000";
    public boolean dryRun = true;
    public long nextAt = 0;
    final Clock clock; final Random rnd; final Sender real;

    public Engine(Clock c, Random r, Sender realSender){ clock = c; rnd = r; real = realSender; }

    public static String digits(String s){ return s == null ? "" : s.replaceAll("[^0-9]", ""); }
    public static boolean isMobile(String d){ return d.matches("01[016789][0-9]{7,8}"); }
    public void setCap(int n){ cap = Math.max(20, Math.min(200, n)); }

    public String bodyOf(Item it){
        String t = (it.text == null ? "" : it.text).replace("{상호}", it.name == null ? "" : it.name).trim();
        if (!t.startsWith("(광고)")) t = "(광고) " + t;
        if (optoutLine != null && optoutLine.length() > 0 && !t.contains(optoutLine)) t = t + "\n" + optoutLine;
        return t;
    }
    /** 다음 간격(ms): 5 + random*5 초 */
    public long gap(){ return 5000L + (long)(rnd.nextDouble() * 5000L); }
    public static boolean quiet(int h){ return h >= 21 || h < 8; }
    /** 금지 시간대가 끝날 때까지 남은 분(대략) */
    public static int quietLeftMin(int h, int m){ if (!quiet(h)) return 0; int toEight = ((h >= 21 ? 24 - h + 8 : 8 - h) * 60) - m; return Math.max(0, toEight); }

    public void start(){ if (next >= queue.size()) { state = "done"; return; } state = "running"; nextAt = clock.now(); }
    public void pause(){ if ("running".equals(state)) state = "paused"; }
    public void resume(){ if ("paused".equals(state) || "capped".equals(state) || "quiet".equals(state) || "stopped".equals(state)) { state = "running"; nextAt = clock.now(); } }
    public void stop(){ state = "stopped"; }

    /** 서비스가 주기적으로 부른다. 보낸(또는 건너뛴) 건이 있으면 true */
    public boolean tick(){
        if (!"running".equals(state)) return false;
        long t = clock.now();
        if (t < nextAt) return false;
        String d = clock.dayKst(t); if (!d.equals(today)) { today = d; sentToday = 0; }
        if (quiet(clock.hourKst(t))) { state = "quiet"; return false; }
        if (sentToday >= cap) { state = "capped"; return false; }
        if (next >= queue.size()) { state = "done"; return false; }
        Item it = queue.get(next);
        String dg = digits(it.phone), at = String.valueOf(t), res, why = "";
        if (optout.contains(dg)) { res = "skip"; why = "수신거부"; }
        else if (!isMobile(dg)) { res = "skip"; why = "휴대폰 아님"; }
        else {
            String body = bodyOf(it);
            if (dryRun || !ALLOW_REAL || real == null) { res = "dry"; why = "미발송 모드(" + body.length() + "자)"; sentToday++; }
            else { String r = real.send(dg, body); if ("ok".equals(r)) { res = "ok"; sentToday++; } else { res = "fail"; why = r.replaceFirst("^fail:", ""); } }
        }
        log.add(new Rec(dg, at, res, why));
        next++;
        nextAt = t + gap();
        if (next >= queue.size()) state = "done";
        return true;
    }

    public String csv(){
        StringBuilder b = new StringBuilder("\uFEFF번호,시각(ms),결과,사유\n");
        for (Rec r : log) b.append(r.phone).append(',').append(r.at).append(',').append(r.result).append(',').append(r.reason.replace(",", " ")).append('\n');
        return b.toString();
    }
}
