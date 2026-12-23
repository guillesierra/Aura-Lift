package es.auralift.coach;
public class CoachEngineTest {
    private static int n;
    private static void check(boolean v,String msg){n++;if(!v)throw new AssertionError(msg);}
    public static void main(String[] args) {
        var e=new CoachEngine(CoachEngine.demo(),0);
        check(e.bpm(0)==0,"no sample");
        check(!e.sample(100,0),"consent");
        e.sensor(true);check(e.start(0)!=null,"start");
        for(int i=1;i<=9;i++)e.sample(85+i*3,i*1000L);
        check(e.tick(9000).contains("técnica"),"contextual motivation");
        check(e.tick(10000)==null,"no repeat");
        check(e.finish(12000)!=null&&e.remaining(12000)==90,"rest start");
        check(e.start(50000)==null,"rest cannot shorten");
        e.pause(50000);check(e.remaining(70000)==52,"pause freezes");e.resume(70000);
        check(e.remaining(70000)==52,"resume preserves");
        check(e.bpm(70000)==0,"stale cleared");
        e.extend(70000);check(e.remaining(70000)==67,"extension");
        check(e.tick(127000).contains("Quedan"),"ten seconds warning");
        check(e.tick(130000)==null,"no repeated warning");
        check(e.tick(137000)!=null&&e.phase()==CoachEngine.Phase.REST,"explicit restart");
        check(e.tick(138000)==null,"rest single cue");
        check(e.start(138000)!=null&&e.index()==1,"advance");
        e.sensor(false);check(!e.sample(120,139000)&&e.bpm(139000)==0,"withdraw");
        check(CoachEngine.parseHeartRate(new byte[]{0,99})==99,"8 bit");
        check(CoachEngine.parseHeartRate(new byte[]{1,(byte)200,0})==200,"16 bit");
        check(CoachEngine.parseHeartRate(new byte[]{1,99})==0,"invalid packet");
        check(CoachEngine.parseHeartRate(new byte[]{0,0})==0,"invalid bpm");
        var one=new CoachEngine(java.util.List.of(new CoachEngine.Set("Remo",1,1,8,20,90)),0);
        one.start(0);one.finish(8000);check(one.phase()==CoachEngine.Phase.COMPLETE&&one.start(9000)==null,"complete");
        System.out.println(n+" native engine assertions pass.");
    }
}
