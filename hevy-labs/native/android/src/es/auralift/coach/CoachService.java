package es.auralift.coach;

import android.app.*;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.*;
import android.os.*;
import android.speech.tts.*;
import java.util.*;
import org.json.*;

/** One explicitly started session. The service and all state are local to the device. */
public final class CoachService extends Service {
    static CoachService current;
    static final String START="START", PRIMARY="PRIMARY", PAUSE="PAUSE", EXTEND="EXTEND", STOP="STOP", DISCONNECT="DISCONNECT";
    static final String CHANNEL="aura_coach";
    static final UUID HR=UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb");
    static final UUID MEASURE=UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb");
    static final UUID CCCD=UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    final Handler handler=new Handler(Looper.getMainLooper());
    CoachEngine engine;
    String source="Sin sensor", voiceStatus="Preparando voz local";
    boolean simulated, voiceEnabled, finished;
    private PowerManager.WakeLock wake;
    private BluetoothGatt gatt;
    private TextToSpeech tts;
    private boolean voiceReady;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private String utteranceId;
    private long lastSim, lastNotification;
    private final Runnable tick=new Runnable(){public void run(){
        if(engine==null||finished)return;
        long t=now();
        if(simulated&&t-lastSim>=1000){lastSim=t;long elapsed=engine.elapsed(t);
            int b=engine.phase()==CoachEngine.Phase.WORKING?(int)Math.min(140,90+elapsed*3):
              engine.phase()==CoachEngine.Phase.REST?(int)Math.max(86,138-elapsed):85;engine.sample(b,t);}
        speak(engine.tick(t));
        if(t-lastNotification>=1000){lastNotification=t;notifyStatus();}
        handler.postDelayed(this,250);
    }};
    static long now(){return SystemClock.elapsedRealtime();}
    @Override public android.os.IBinder onBind(Intent intent){return null;}
    @Override public void onCreate(){super.onCreate();current=this;
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"Entrenamiento de audio",NotificationManager.IMPORTANCE_LOW));
        audio=getSystemService(AudioManager.class);
        tts=new TextToSpeech(this,status->handler.post(()->{
            if(tts==null||status!=TextToSpeech.SUCCESS){voiceStatus="Voz no disponible";return;}
            Voice selected=tts.getVoices()==null?null:tts.getVoices().stream().filter(v->!v.isNetworkConnectionRequired()&&v.getLocale().getLanguage().equals("es")).findFirst().orElse(null);
            if(selected==null||tts.setVoice(selected)!=TextToSpeech.SUCCESS){voiceStatus="Instala una voz española sin conexión";return;}
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                public void onStart(String s){}
                public void onDone(String s){handler.post(()->finishUtterance(s));}
                public void onError(String s){handler.post(()->finishUtterance(s));}
            });
            voiceReady=true;voiceStatus="Voz local disponible";if(voiceEnabled&&!finished)speak("Entrenador de audio preparado.");
        }));
    }
    static List<CoachEngine.Set> parsePlan(String json)throws JSONException{
        if(json==null||json.isBlank())return CoachEngine.demo();
        if(json.length()>262144)throw new JSONException("Plan demasiado largo");
        JSONArray exercises=new JSONObject(json).getJSONArray("exercises");
        if(exercises.length()==0||exercises.length()>40)throw new JSONException("Ejercicios no válidos");
        List<CoachEngine.Set> result=new ArrayList<>();
        for(int i=0;i<exercises.length();i++){
            JSONObject e=exercises.getJSONObject(i);
            String title=e.getString("title");int sets=e.getInt("sets"),rest=e.optInt("restSeconds",90);
            if(sets<1||sets>20||rest<1||rest>3600)throw new JSONException("Series o descansos no válidos");
            JSONArray targets=e.optJSONArray("targets");
            for(int j=0;j<sets;j++){
                JSONObject target=targets!=null&&targets.length()==sets?targets.optJSONObject(j):e;
                if(target==null)throw new JSONException("Objetivo no válido");
                result.add(new CoachEngine.Set(title,j+1,sets,target.optInt("reps",0),target.optDouble("weight",0),rest));
            }
        }
        return result;
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null){stopSelf();return START_NOT_STICKY;}
        String action=intent.getAction();
        if(START.equals(action)){
            if(engine!=null)return START_NOT_STICKY;
            try{engine=new CoachEngine(parsePlan(intent.getStringExtra("plan")),now());}catch(Exception e){stopSelf();return START_NOT_STICKY;}
            finished=false;simulated=intent.getBooleanExtra("demo",false);voiceEnabled=intent.getBooleanExtra("voice",true);
            String address=intent.getStringExtra("device");
            boolean ble=address!=null&&checkSelfPermission(android.Manifest.permission.BLUETOOTH_CONNECT)==android.content.pm.PackageManager.PERMISSION_GRANTED;
            source=simulated?"SIMULADO":ble?"Conectando BLE":"Sin sensor";
            engine.sensor(simulated||ble);
            int fgs=ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK|(ble?ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE:0);
            startForeground(1,notification(),fgs);
            wake=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"AuraLift:coachSession");
            wake.acquire(3*60*60*1000L); // explicit session; bounded even if Android fails to stop the service
            if(ble)connect(address);
            if(voiceEnabled&&voiceReady)speak("Entrenador de audio preparado.");
            handler.removeCallbacks(tick);handler.post(tick);
        }else if(engine!=null&&!finished){
            long t=now();
            if(PRIMARY.equals(action)){speak(engine.phase()==CoachEngine.Phase.WORKING?engine.finish(t):engine.start(t));if(engine.phase()==CoachEngine.Phase.COMPLETE)complete();}
            else if(PAUSE.equals(action))speak(engine.phase()==CoachEngine.Phase.PAUSED?engine.resume(t):engine.pause(t));
            else if(EXTEND.equals(action))speak(engine.extend(t));
            else if(DISCONNECT.equals(action)){simulated=false;engine.sensor(false);closeGatt();source="Sin sensor";}
            else if(STOP.equals(action)){stopSelf();return START_NOT_STICKY;}
            if(!finished)notifyStatus();
        }else if(STOP.equals(action))stopSelf();
        return START_NOT_STICKY;
    }
    void mute(boolean enabled){voiceEnabled=enabled;if(!enabled&&tts!=null){tts.stop();releaseFocus();}}
    private void speak(String text){
        if(text==null||!voiceEnabled||!voiceReady||tts==null)return;
        tts.stop();releaseFocus();
        AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
        focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener(change->{if(change==AudioManager.AUDIOFOCUS_LOSS&&tts!=null)tts.stop();}).build();
        if(audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED){utteranceId=UUID.randomUUID().toString();if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,null,utteranceId)!=TextToSpeech.SUCCESS)releaseFocus();}
        else {voiceStatus="Audio ocupado; mensaje en pantalla";releaseFocus();}
    }
    private void finishUtterance(String id){if(id.equals(utteranceId))releaseFocus();}
    private void releaseFocus(){utteranceId=null;if(focus!=null){audio.abandonAudioFocusRequest(focus);focus=null;}}
    private void connect(String address){
        try{
            BluetoothAdapter adapter=getSystemService(BluetoothManager.class).getAdapter();
            if(adapter==null||!adapter.isEnabled())throw new IllegalStateException();
            gatt=adapter.getRemoteDevice(address).connectGatt(this,false,new BluetoothGattCallback(){
                @Override public void onConnectionStateChange(BluetoothGatt b,int status,int state){handler.post(()->{
                    if(b!=gatt||finished)return;
                    if(status==BluetoothGatt.GATT_SUCCESS&&state==BluetoothProfile.STATE_CONNECTED){try{if(!b.discoverServices())lost();}catch(SecurityException ex){lost();}}
                    else if(state==BluetoothProfile.STATE_DISCONNECTED||status!=BluetoothGatt.GATT_SUCCESS)lost();
                });}
                @Override public void onServicesDiscovered(BluetoothGatt b,int status){handler.post(()->{
                    if(b!=gatt||finished)return;
                    try{
                        BluetoothGattService svc=b.getService(HR);BluetoothGattCharacteristic c=svc==null?null:svc.getCharacteristic(MEASURE);
                        BluetoothGattDescriptor d=c==null?null:c.getDescriptor(CCCD);
                        if(status!=BluetoothGatt.GATT_SUCCESS||d==null||!b.setCharacteristicNotification(c,true)) {lost();return;}
                        boolean started;
                        if(Build.VERSION.SDK_INT>=33)started=b.writeDescriptor(d,BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)==BluetoothStatusCodes.SUCCESS;
                        else {d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);started=b.writeDescriptor(d);}
                        if(!started)lost();
                    }catch(SecurityException ex){lost();}
                });}
                @Override public void onDescriptorWrite(BluetoothGatt b,BluetoothGattDescriptor d,int status){handler.post(()->{if(b!=gatt)return;if(status==BluetoothGatt.GATT_SUCCESS&&CCCD.equals(d.getUuid()))source="BLE conectado";else lost();});}
                @Override public void onCharacteristicChanged(BluetoothGatt b,BluetoothGattCharacteristic c,byte[] value){if(MEASURE.equals(c.getUuid()))readSample(b,value.clone());}
                @Override public void onCharacteristicChanged(BluetoothGatt b,BluetoothGattCharacteristic c){if(Build.VERSION.SDK_INT<33&&MEASURE.equals(c.getUuid())&&c.getValue()!=null)readSample(b,c.getValue().clone());}
            },BluetoothDevice.TRANSPORT_LE);
            handler.postDelayed(()->{if(gatt!=null&&source.equals("Conectando BLE"))lost();},20000);
        }catch(Exception e){lost();}
    }
    private void readSample(BluetoothGatt b,byte[] value){handler.post(()->{if(b!=gatt||finished||engine==null)return;int bpm=CoachEngine.parseHeartRate(value);if(bpm>0)engine.sample(bpm,now());});}
    private void lost(){if(engine!=null)engine.sensor(false);source="Señal perdida · temporizador manual";closeGatt();}
    private void closeGatt(){BluetoothGatt old=gatt;gatt=null;if(old!=null)try{old.disconnect();old.close();}catch(SecurityException ignored){}}
    private PendingIntent command(String action,int request){return PendingIntent.getService(this,request,new Intent(this,CoachService.class).setAction(action),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);}
    private Notification notification(){
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        String phase=engine==null?"Preparación":engine.phase().name();
        String action=engine!=null&&engine.phase()==CoachEngine.Phase.WORKING?"Terminar serie":"Empezar / siguiente";
        return new Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("Aura Lift Coach")
          .setContentText(phase+" · "+(engine==null?"":engine.current().exercise())).setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE)
          .setContentIntent(open).addAction(new Notification.Action.Builder(null,action,command(PRIMARY,1)).build())
          .addAction(new Notification.Action.Builder(null,"Pausa / reanudar",command(PAUSE,2)).build())
          .addAction(new Notification.Action.Builder(null,"Finalizar",command(STOP,3)).build()).build();
    }
    private void notifyStatus(){getSystemService(NotificationManager.class).notify(1,notification());}
    private void releaseWake(){if(wake!=null&&wake.isHeld())wake.release();wake=null;}
    private void complete(){finished=true;handler.removeCallbacks(tick);closeGatt();releaseWake();stopForeground(STOP_FOREGROUND_REMOVE);handler.postDelayed(this::stopSelf,12000);}
    @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);closeGatt();releaseWake();if(engine!=null)engine.sensor(false);
        if(tts!=null){tts.stop();tts.shutdown();tts=null;}releaseFocus();current=null;super.onDestroy();}
}
