import com.kts.sender.v2.Engine;
import java.util.*;
/** 472 PC 단위 시험 — 가짜 시계로 50건 큐: 간격 5~10초 · 일시정지/이어서/중단 · 상한 · 금지 시간대 · 수신거부 · 실제 발송 0 */
public class EngineTest {
    static long T = 0; static int H = 10;
    static int fail = 0; static void ok(boolean c, String m){ System.out.println((c ? "PASS " : "FAIL ") + m); if (!c) fail++; }
    public static void main(String[] a){
        Engine.Clock clk = new Engine.Clock(){ public long now(){ return T; } public int hourKst(long t){ return H; } public String dayKst(long t){ return "20261210"; } };
        final int[] realCalls = {0};
        Engine e = new Engine(clk, new Random(7), (p, b) -> { realCalls[0]++; return "ok"; });
        e.dryRun = false;   /* 일부러 꺼도 ALLOW_REAL=false 라 실제 발송 0 이어야 */
        for (int i = 0; i < 50; i++) e.queue.add(new Engine.Item(String.format("010-1234-%04d", i), "상호" + i, "{상호} 대표님 안녕하세요"));
        e.queue.set(3, new Engine.Item("031-123-4567", "유선", "x"));
        e.optout.add("01012340005");
        e.start();
        List<Long> sentAt = new ArrayList<>();
        for (int s = 0; s < 2000 && !"done".equals(e.state); s++){
            if (e.tick()) sentAt.add(T);
            if (e.next == 20 && "running".equals(e.state)) { e.pause(); long p = T; for (int k = 0; k < 40; k++){ T += 500; e.tick(); } ok(e.next == 20, "일시정지 중 진행 없음(20 유지)"); e.resume(); }
            T += 500;
        }
        long mn = Long.MAX_VALUE, mx = 0; for (int i = 1; i < sentAt.size(); i++){ long d = sentAt.get(i) - sentAt.get(i - 1); if (i == 20) continue;   /* 일시정지 구간 */ mn = Math.min(mn, d); mx = Math.max(mx, d); }
        ok(e.next == 50 && "done".equals(e.state), "50건 처리 끝 next=" + e.next + " state=" + e.state);
        ok(mn >= 5000 && mx <= 10500, "간격 " + mn + "~" + mx + "ms (5~10초, 0.5초 틱)");
        ok(realCalls[0] == 0, "실제 발송 호출 0 (ALLOW_REAL=false)");
        long skips = e.log.stream().filter(r -> r.result.equals("skip")).count();
        ok(skips == 2, "건너뜀 2(유선 1·수신거부 1) = " + skips);
        ok(e.bodyOf(e.queue.get(0)).startsWith("(광고) 상호0 대표님") && e.bodyOf(e.queue.get(0)).endsWith("080-000-0000"), "문구: (광고) 앞 · 080 끝 · {상호} 치환");
        ok(e.csv().split("\n").length == 51, "CSV 50줄 + 머리줄");
        Engine c = new Engine(clk, new Random(1), null); c.setCap(20); for (int i = 0; i < 30; i++) c.queue.add(new Engine.Item("0101111" + String.format("%04d", i), "", "a")); c.start();
        for (int s = 0; s < 2000; s++){ c.tick(); T += 500; } ok("capped".equals(c.state) && c.next == 20, "상한 20에서 자동 정지 next=" + c.next);
        c.setCap(500); ok(c.cap == 200, "상한 최대 200 클램프");
        Engine q = new Engine(clk, new Random(1), null); q.queue.add(new Engine.Item("01011112222", "", "a")); H = 22; q.start(); q.tick(); ok("quiet".equals(q.state) && q.next == 0, "22시 금지 시간대 차단");
        ok(Engine.quietLeftMin(22, 30) == 570, "22:30 → 남은 570분");
        H = 10; Engine s2 = new Engine(clk, new Random(1), null); for (int i = 0; i < 5; i++) s2.queue.add(new Engine.Item("0102222000" + i, "", "a")); s2.start(); for (int k = 0; k < 30; k++){ s2.tick(); T += 500; } s2.stop(); int n = s2.next; for (int k = 0; k < 40; k++){ s2.tick(); T += 500; } ok(s2.next == n && "stopped".equals(s2.state), "중단 뒤 진행 없음 next=" + n);
        s2.resume(); for (int k = 0; k < 100; k++){ s2.tick(); T += 500; } ok(s2.next == 5, "이어서 = 마지막 다음 번호부터 끝까지");
        System.out.println(fail == 0 ? "ALL PASS" : ("FAIL " + fail)); System.exit(fail);
    }
}
