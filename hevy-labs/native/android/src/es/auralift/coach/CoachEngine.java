package es.auralift.coach;

import java.util.ArrayList;
import java.util.List;

/** Pure monotonic-clock coach. No Android dependency, no persisted or transmitted health data. */
public final class CoachEngine {
    public enum Phase { READY, WORKING, REST, PAUSED, COMPLETE }
    public record Set(String exercise, int ordinal, int total, int reps, double kg, int restSeconds) {
        public Set {
            if (exercise == null || exercise.isBlank() || exercise.length() > 120 || ordinal < 1 ||
                total < ordinal || total > 20 || reps < 0 || !Double.isFinite(kg) || kg < 0 ||
                restSeconds < 1 || restSeconds > 3600) throw new IllegalArgumentException("Invalid set");
        }
    }
    private record Sample(long at, int bpm) {}
    private final List<Set> plan;
    private final List<Sample> samples = new ArrayList<>();
    private Phase phase = Phase.READY, previous;
    private int index;
    private long phaseAt, restEnd, pausedAt, lastTime;
    private boolean motivationSent, restAnnounced, restWarning, sensorEnabled;
    private String cue = "Pulsa comenzar cuando estés preparado.";
    public CoachEngine(List<Set> plan, long now) {
        if (plan.isEmpty() || plan.size() > 800) throw new IllegalArgumentException("Invalid routine");
        this.plan = List.copyOf(plan);
        phaseAt = lastTime = now;
    }
    public static List<Set> demo() {
        return List.of(new Set("Press banca",1,3,8,75,90),new Set("Press banca",2,3,8,75,90),
          new Set("Press banca",3,3,8,75,90),new Set("Remo polea",1,2,10,55,75),new Set("Remo polea",2,2,10,55,75));
    }
    private long time(long now){ lastTime=Math.max(lastTime,now);return lastTime; }
    public Phase phase(){return phase;}
    public Set current(){return plan.get(index);}
    public int index(){return index;}
    public int count(){return plan.size();}
    public String cue(){return cue;}
    public long remaining(long now){long t=time(now); if(phase==Phase.PAUSED&&previous==Phase.REST)t=pausedAt;else if(phase!=Phase.REST)return 0;return Math.max(0,(restEnd-t+999)/1000);}
    public boolean resting(){return phase==Phase.REST||phase==Phase.PAUSED&&previous==Phase.REST;}
    public long elapsed(long now){long t=time(now); if(phase==Phase.PAUSED)t=pausedAt;return Math.max(0,(t-phaseAt)/1000);}
    public void sensor(boolean enabled){sensorEnabled=enabled;samples.clear();}
    public boolean sample(int bpm,long at){
        if(!sensorEnabled||bpm<25||bpm>250||at<lastTime-10000||!samples.isEmpty()&&at<=samples.get(samples.size()-1).at)return false;
        long t=time(at); samples.add(new Sample(t,bpm)); samples.removeIf(s->t-s.at>20000);
        if(samples.size()>200)samples.remove(0);return true;
    }
    public int bpm(long now){long t=time(now);if(samples.isEmpty()||t-samples.get(samples.size()-1).at>10000)return 0;return samples.get(samples.size()-1).bpm;}
    private String trend(long now){
        long t=time(now); if(bpm(t)==0)return "unknown";
        List<Sample> recent=samples.stream().filter(s->t-s.at<=15000).collect(java.util.stream.Collectors.toList());
        if(recent.size()<4||recent.get(recent.size()-1).at-recent.get(0).at<8000)return "unknown";
        int n=Math.max(2,recent.size()/2);double delta=median(recent.subList(recent.size()-n,recent.size()))-median(recent.subList(0,n));
        return delta>=3?"rising":delta<=-3?"falling":"stable";
    }
    private static double median(List<Sample> list){int[] a=list.stream().mapToInt(Sample::bpm).sorted().toArray();return (a[(a.length-1)/2]+a[a.length/2])/2.0;}
    private String emit(String msg){cue=msg;return msg;}
    public String start(long now){long t=time(now);if(phase==Phase.REST){if(t<restEnd)return null;index++;phase=Phase.READY;}
        if(phase!=Phase.READY)return null;phase=Phase.WORKING;phaseAt=t;samples.clear();motivationSent=false;
        Set s=current();return emit("Serie "+s.ordinal+" de "+s.total+". "+s.exercise+(s.reps>0?", "+s.reps+" repeticiones":"")+(s.kg>0?", "+s.kg+" kilos":"")+". Empieza cuando estés preparado.");
    }
    public String finish(long now){long t=time(now);if(phase!=Phase.WORKING)return null;phaseAt=t;
        if(index+1==plan.size()){phase=Phase.COMPLETE;samples.clear();return emit("Entrenamiento de audio terminado. Guarda tu sesión en Hevy.");}
        phase=Phase.REST;restEnd=t+current().restSeconds*1000L;restAnnounced=false;restWarning=false;return emit("Serie terminada. Descanso previsto: "+current().restSeconds+" segundos.");
    }
    public String tick(long now){long t=time(now);String tr=trend(t);
        if(phase==Phase.WORKING&&!motivationSent&&t-phaseAt>=8000&&t-phaseAt<=25000&&tr.equals("rising")){
            motivationSent=true;return emit("Vamos, mantén la técnica y termina las repeticiones previstas si te encuentras bien.");}
        if(phase==Phase.REST&&!restWarning&&restEnd-t>0&&restEnd-t<=10000){restWarning=true;return emit("Quedan "+remaining(t)+" segundos de descanso previsto.");}
        if(phase==Phase.REST&&!restAnnounced&&t>=restEnd){restAnnounced=true;
            return emit(tr.equals("rising")||tr.equals("stable")?"Ha terminado el descanso previsto. El pulso no muestra una bajada clara. Puedes descansar más y continuar cuando te encuentres preparado.":"Ha terminado el descanso previsto. Continúa cuando te encuentres preparado.");}
        return null;
    }
    public String extend(long now){long t=time(now);if(phase!=Phase.REST)return null;restEnd=Math.max(restEnd,t)+15000;restAnnounced=false;restWarning=false;return emit("Descanso ampliado 15 segundos.");}
    public String pause(long now){long t=time(now);if(phase==Phase.PAUSED||phase==Phase.COMPLETE)return null;previous=phase;phase=Phase.PAUSED;pausedAt=t;samples.clear();return emit("Entrenador en pausa.");}
    public String resume(long now){long t=time(now);if(phase!=Phase.PAUSED)return null;phase=previous;long delay=t-pausedAt;phaseAt+=delay;if(phase==Phase.REST)restEnd+=delay;samples.clear();return emit("Entrenador reanudado.");}
    public static int parseHeartRate(byte[] b){if(b==null||b.length<2)return 0;boolean wide=(b[0]&1)!=0;if(wide&&b.length<3)return 0;int x=(b[1]&255)+(wide?(b[2]&255)*256:0);return x>=25&&x<=250?x:0;}
}
