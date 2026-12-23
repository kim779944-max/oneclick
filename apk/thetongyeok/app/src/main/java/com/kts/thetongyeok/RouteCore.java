package com.kts.thetongyeok;

import java.util.ArrayList;
import java.util.List;

/**
 * 소리 버튼의 송출 고정표와 순서 판단(안드로이드 기능을 쓰지 않는 순수 로직, 한 스레드에서만 부른다).
 *
 *  버튼              상대 말 번역(in)      내 말 번역(out)
 *  split   1ㄱ      이어폰 내 쪽 귀       이어폰 상대 쪽 귀
 *  caption 1ㄴ      소리 없음(큰 자막)    폰 스피커
 *  ear     2        이어폰 양쪽           폰 스피커
 *  ext     3        외부 스피커           폰 스피커
 *  normal  4        폰 스피커             폰 스피커
 *
 *  정한 곳으로 못 내면 다른 곳으로 내지 않고 멈춘다(halt). 다시 내려면 사용자가 버튼을 눌러야 한다(set).
 */
class RouteCore {
    static final int NONE = 0, EAR = 1, EXT = 2, SPK = 3;
    static final int OK = 0, MISROUTED = 1, STOPPED = 2, BROKEN = 3;

    static class Item {
        final int id, sink, pan;                   // pan: -1 왼쪽 귀, 0 양쪽, 1 오른쪽 귀
        final boolean in, test;
        int lane;
        boolean ready;
        Item(int id, boolean in, boolean test, int[] plan) {
            this.id = id; this.in = in; this.test = test; sink = plan[0]; pan = plan[1];
        }
    }

    interface Host {
        boolean has(int sink);                     // 그 장치가 지금 연결돼 있나
        void play(Item it);                        // 끝나면 done() 을 부른다
        void stop(Item it);                        // 즉시 소리를 끊는다
        void discard(Item it);                     // 소리 파일 지우기
        void mic(boolean hold);                    // true = 듣기 멈춤
        void halted(String why, int sink);         // 멈춤: lost | nodev | route
        void testFailed(String why, Item it);
        void skipped(Item it);                     // 음성을 못 만든 문장 — 그 문장만 소리 없이 넘어간다
    }

    final Host host;
    final List<List<Item>> q = new ArrayList<>();
    final Item[] now = new Item[2];
    String mode = "";                              // "" = 아직 안 고름(소리 없음)
    boolean meLeft = true, halted = false, armed = false, micHeld = false, frozen = false;

    RouteCore(Host h) { host = h; q.add(new ArrayList<Item>()); q.add(new ArrayList<Item>()); }

    /** 고정표. {나갈 곳, 귀} */
    static int[] plan(String mode, boolean meLeft, boolean in) {
        switch (mode) {
            case "split": return new int[]{EAR, in == meLeft ? -1 : 1};
            case "caption": return new int[]{in ? NONE : SPK, 0};
            case "ear": return new int[]{in ? EAR : SPK, 0};
            case "ext": return new int[]{in ? EXT : SPK, 0};
            case "normal": return new int[]{SPK, 0};
            default: return new int[]{NONE, 0};
        }
    }

    static int need(String mode) {
        return "split".equals(mode) || "ear".equals(mode) ? EAR : "ext".equals(mode) ? EXT : NONE;
    }

    /** 사용자가 버튼을 고름(같은 버튼을 다시 눌러도 멈춤이 풀린다) */
    void set(String m, boolean left) {
        stopAll();
        mode = m; meLeft = left; halted = false; frozen = false;
        armed = need(m) != NONE && host.has(need(m));
    }

    /** null = 내지 않음(소리 없는 칸이거나 멈춘 상태) */
    Item add(int id, boolean in) {
        int[] p = plan(mode, meLeft, in);
        if (halted || p[0] == NONE) return null;
        if (!host.has(p[0])) { halt(armed ? "lost" : "nodev", p[0]); return null; }
        Item it = new Item(id, in, false, p);
        it.lane = "split".equals(mode) && !in && !testing() ? 1 : 0;   // 동시에 내도 되는 것은 1ㄱ 뿐
        q.get(it.lane).add(it);
        return it;
    }

    /** 소리 시험: 고른 버튼은 그대로 두고 그 버튼의 두 칸을 차례로 낸다 */
    Item addTest(int id, String m, boolean left, boolean in) {
        Item it = new Item(id, in, true, plan(m, left, in));
        if (it.sink == NONE) return null;
        if (!host.has(it.sink)) { host.testFailed("nodev", it); return null; }
        q.get(0).add(it);
        return it;
    }

    boolean testing() {
        if (now[0] != null && now[0].test) return true;
        for (Item i : q.get(0)) if (i.test) return true;
        return false;
    }

    boolean waiting(int id) {                      // 아직 버려지지 않은 문장인가
        for (List<Item> l : q) for (Item it : l) if (it.id == id) return true;
        return false;
    }

    boolean synth(int id, boolean ok) {            // false = 그 사이 버려진 문장
        for (List<Item> l : q) for (Item it : l) {
            if (it.id != id) continue;
            if (ok) { it.ready = true; pump(); }
            else {
                l.remove(it);
                host.discard(it);
                if (it.test) fail("synth", it);
                else { host.skipped(it); pump(); }     // 엉뚱한 곳으로 샌 것이 아니므로 전체를 멈추지 않는다
            }
            return true;
        }
        return false;
    }

    void pump() {
        if (!frozen) for (int k = 0; k < 2; k++) {
            List<Item> l = q.get(k);
            if (now[k] != null || l.isEmpty() || !l.get(0).ready) continue;   // 먼저 나온 것부터
            Item it = l.get(0);
            if (!host.has(it.sink)) { l.remove(0); host.discard(it); fail(it.test ? "nodev" : "lost", it); return; }
            l.remove(0);
            now[k] = it;
            if (loud(it)) holdMic(true);
            host.play(it);
        }
        holdMic(loud(now[0]) || loud(now[1]));
    }

    static boolean loud(Item i) { return i != null && (i.sink == SPK || i.sink == EXT); }

    void done(Item it, int result) {
        if (now[it.lane] != it) return;            // 이미 정리된 재생
        now[it.lane] = null;
        host.discard(it);
        if (result == MISROUTED) { fail(host.has(it.sink) ? "route" : it.test ? "nodev" : "lost", it); return; }
        if (result == BROKEN) { fail("route", it); return; }
        pump();
    }

    void fail(String why, Item it) {
        if (it.test) {                             // 시험 실패는 시험만 멈춘다
            List<Item> l = q.get(0);
            for (int i = l.size() - 1; i >= 0; i--) if (l.get(i).test) host.discard(l.remove(i));
            host.testFailed(why, it);
            pump();
        } else halt(why, it.sink);
    }

    void halt(String why, int sink) {
        if (halted) return;
        halted = true;
        armed = false;
        stopAll();
        host.halted(why, sink);
    }

    /** 이어폰·외부 스피커가 붙거나 떨어짐 */
    void devices() {
        frozen = false;
        int n = need(mode);
        if (n != NONE && !halted) {
            if (host.has(n)) armed = true;
            else if (armed) { halt("lost", n); return; }
        }
        for (Item i : now) if (i != null && !host.has(i.sink)) { host.stop(i); done(i, MISROUTED); }
        pump();
    }

    void stopAll() {
        for (int k = 0; k < 2; k++) {
            List<Item> l = q.get(k);
            while (!l.isEmpty()) host.discard(l.remove(0));
            Item n = now[k];
            now[k] = null;
            if (n != null) { host.stop(n); host.discard(n); }
        }
        holdMic(false);
    }

    void holdMic(boolean on) { if (micHeld != on) { micHeld = on; host.mic(on); } }
}
