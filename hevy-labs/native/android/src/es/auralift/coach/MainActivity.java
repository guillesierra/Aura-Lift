package es.auralift.coach;

import android.Manifest;
import android.app.*;
import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int BG=0xff0a1416, PANEL=0xff16292b, TEAL=0xff73e3c9, WHITE=0xfff0f8f6, MUTED=0xffa4bebc;
    private static final int PERM=10, PICK=11, NOTIFY=12;
    private final Handler h=new Handler(Looper.getMainLooper());
    private LinearLayout root,setup,session;
    private TextView status,planLabel,phase,exercise,timer,pulse,cue,source;
    private Button primary,pause,extend,disconnect,stop;
    private CheckBox consent,voice;
    private String plan,device;
    private String planName="Rutina de ejemplo · 5 series";
    private BluetoothLeScanner scanner;
    private ScanCallback scanCallback;
    private final LinkedHashMap<String,String> found=new LinkedHashMap<>();
    private boolean scanning;
    private final Runnable render=new Runnable(){public void run(){update();h.postDelayed(this,250);}};
    @Override public void onCreate(Bundle state){super.onCreate(state);getWindow().setStatusBarColor(BG);getWindow().setNavigationBarColor(BG);
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(20),dp(26),dp(20),dp(30));root.setBackgroundColor(BG);scroll.addView(root);setContentView(scroll);
        root.addView(label("AURA LIFT / HEVY LABS",13,TEAL));root.addView(label("Tu entrenador\nen los auriculares.",30,WHITE));
        root.addView(label("Coach de audio independiente. Guarda tu entrenamiento en Hevy.",15,MUTED));
        status=label("Demo sin cuenta ni datos reales.",14,TEAL);root.addView(status);
        setup=box();root.addView(setup);setup.addView(label("PREPARACIÓN",13,TEAL));planLabel=label(planName,20,WHITE);setup.addView(planLabel);
        setup.addView(button("Importar rutina JSON",()->{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE);try{startActivityForResult(i,PICK);}catch(ActivityNotFoundException e){status.setText("No hay selector de archivos.");}}));
        setup.addView(button("Usar rutina de ejemplo",()->{plan=null;planName="Rutina de ejemplo · 5 series";planLabel.setText(planName);}));
        voice=new CheckBox(this);voice.setTextColor(WHITE);voice.setText("Usar voz local (español)");voice.setChecked(true);setup.addView(voice);
        consent=new CheckBox(this);consent.setTextColor(WHITE);consent.setText("Autorizo usar mi frecuencia cardíaca solo durante esta sesión, sin guardarla ni enviarla.");setup.addView(consent);
        consent.setOnCheckedChangeListener((b,c)->{if(!c){abortScan();device=null;}});
        setup.addView(button("Buscar sensor Bluetooth",()->{if(!consent.isChecked()){status.setText("Autoriza primero el uso local de pulsaciones.");return;}if(!hasBlePermission()){requestPermissions(new String[]{Manifest.permission.BLUETOOTH_SCAN,Manifest.permission.BLUETOOTH_CONNECT},PERM);return;}scan();}));
        setup.addView(button("Comenzar con sensor elegido",()->{if(device==null||!consent.isChecked()){status.setText("Primero selecciona un sensor y autoriza su uso.");return;}begin(false,device);}));
        setup.addView(button("Comenzar sin sensor",()->begin(false,null)));setup.addView(button("Probar demo con pulso ficticio",()->begin(true,null)));
        session=box();root.addView(session);phase=label("PREPARACIÓN",13,TEAL);session.addView(phase);
        exercise=label("Press banca",24,WHITE);session.addView(exercise);
        timer=label("00:00",54,TEAL);session.addView(timer);
        pulse=label("— BPM",34,WHITE);session.addView(pulse);source=label("SIN SENSOR",13,MUTED);session.addView(source);
        cue=label("",19,WHITE);session.addView(cue);
        primary=button("Comenzar serie",()->command(CoachService.PRIMARY));session.addView(primary);
        pause=button("Pausa",()->command(CoachService.PAUSE));session.addView(pause);
        extend=button("+15 segundos",()->command(CoachService.EXTEND));session.addView(extend);
        disconnect=button("Retirar permiso y desconectar sensor",()->{consent.setChecked(false);device=null;command(CoachService.DISCONNECT);});session.addView(disconnect);
        session.addView(button("Activar / silenciar voz",()->{CoachService c=CoachService.current;if(c!=null){c.mute(!c.voiceEnabled);status.setText(c.voiceEnabled?"Voz activada":"Voz silenciada");}}));
        stop=button("Finalizar sesión de audio",()->{stopService(new Intent(this,CoachService.class));status.setText("Sesión finalizada. No se ha registrado nada en Hevy.");});session.addView(stop);
        root.addView(label("El pulso no mide la recuperación muscular ni determina si es seguro seguir. Respeta el descanso planificado. No registra series automáticamente.",13,MUTED));
        update();
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY);
    }
    private int dp(int v){return (int)(getResources().getDisplayMetrics().density*v);}
    private TextView label(String t,int size,int color){TextView v=new TextView(this);v.setText(t);v.setTextSize(size);v.setTextColor(color);v.setPadding(0,dp(7),0,dp(7));if(size>=24)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);return v;}
    private LinearLayout box(){LinearLayout b=new LinearLayout(this);b.setOrientation(LinearLayout.VERTICAL);GradientDrawable g=new GradientDrawable();g.setColor(PANEL);g.setCornerRadius(dp(18));b.setBackground(g);b.setPadding(dp(15),dp(15),dp(15),dp(15));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.setMargins(0,dp(12),0,dp(12));b.setLayoutParams(lp);return b;}
    private Button button(String text,Runnable r){Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setTextColor(WHITE);b.setMinHeight(dp(48));b.setOnClickListener(v->r.run());return b;}
    private boolean hasBlePermission(){return checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN)==PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)==PackageManager.PERMISSION_GRANTED;}
    private void begin(boolean demo,String address){
        if(CoachService.current!=null){status.setText("Finaliza primero la sesión anterior.");return;}
        if(address!=null&&(!hasBlePermission()||!consent.isChecked())){status.setText("Permiso Bluetooth o consentimiento no disponible.");return;}
        abortScan();
        Intent i=new Intent(this,CoachService.class).setAction(CoachService.START).putExtra("demo",demo).putExtra("voice",voice.isChecked()).putExtra("plan",plan).putExtra("device",address);
        try{startForegroundService(i);status.setText(demo?"DEMO · valores ficticios":"Sesión local iniciada.");}catch(Exception e){status.setText("No se pudo iniciar el servicio. Revisa los permisos.");}
    }
    private void command(String action){if(CoachService.current!=null)startService(new Intent(this,CoachService.class).setAction(action));}
    private void scan(){
        if(scanning)return;
        try{
            BluetoothAdapter adapter=getSystemService(BluetoothManager.class).getAdapter();
            if(adapter==null||!adapter.isEnabled()){status.setText("Activa Bluetooth en los ajustes.");return;}
            scanner=adapter.getBluetoothLeScanner();if(scanner==null){status.setText("Bluetooth LE no disponible.");return;}
            found.clear();scanning=true;status.setText("Buscando sensores de frecuencia cardíaca (10 s)…");
            scanCallback=new ScanCallback(){
                @Override public void onScanResult(int type,ScanResult result){h.post(()->{if(!scanning)return;try{BluetoothDevice d=result.getDevice();String name=d.getName();found.put(d.getAddress(),name==null?"Sensor BLE":name);}catch(SecurityException ignored){}});}
                @Override public void onScanFailed(int code){h.post(()->{abortScan();status.setText("No se pudo escanear Bluetooth.");});}
            };
            scanner.startScan(List.of(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(CoachService.HR)).build()),new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(),scanCallback);
            h.postDelayed(()->{if(!scanning)return;abortScan();if(!consent.isChecked())return;String[] addresses=found.keySet().toArray(new String[0]);if(addresses.length==0){status.setText("No se encontraron sensores. Enciende la banda y activa la transmisión BLE.");return;}
                String[] names=new String[addresses.length];for(int j=0;j<names.length;j++)names[j]=found.get(addresses[j])+" · "+addresses[j].substring(addresses[j].length()-5);
                new AlertDialog.Builder(this).setTitle("Elige tu sensor").setItems(names,(d,j)->{if(consent.isChecked()){device=addresses[j];status.setText("Sensor elegido: "+names[j]+". Pulsa comenzar.");}}).setNegativeButton("Cancelar",null).show();
            },10000);
        }catch(Exception e){abortScan();status.setText("No se pudo buscar sensores. Revisa permisos.");}
    }
    private void abortScan(){scanning=false;if(scanner!=null&&scanCallback!=null)try{scanner.stopScan(scanCallback);}catch(Exception ignored){}scanner=null;scanCallback=null;}
    @Override public void onRequestPermissionsResult(int r,String[] p,int[] g){super.onRequestPermissionsResult(r,p,g);if(r==PERM){if(hasBlePermission()&&consent.isChecked())scan();else status.setText("Permiso denegado. Puedes usar el temporizador sin sensor.");}}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request!=PICK||result!=RESULT_OK||data==null||data.getData()==null)return;
        try(InputStream in=getContentResolver().openInputStream(data.getData())){if(in==null)throw new IOException();ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buffer=new byte[4096];int n;while((n=in.read(buffer))!=-1){if(out.size()+n>262144)throw new IOException("size");out.write(buffer,0,n);}byte[] raw=out.toByteArray();
            String candidate=new String(raw,StandardCharsets.UTF_8);var parsed=CoachService.parsePlan(candidate);plan=candidate;
            planName=new org.json.JSONObject(candidate).optString("title","Rutina importada")+" · "+parsed.size()+" series";planLabel.setText(planName);status.setText("Rutina importada solo en memoria.");
        }catch(Exception e){status.setText("Archivo inválido. Importa el JSON de rutina generado por Coach.");}}
    private void update(){
        CoachService c=CoachService.current;boolean active=c!=null&&c.engine!=null;
        setup.setVisibility(active?View.GONE:View.VISIBLE);session.setVisibility(active?View.VISIBLE:View.GONE);if(!active)return;
        var e=c.engine;var p=e.phase();var set=e.current();long t=CoachService.now();
        phase.setText(switch(p){case READY->"PREPARACIÓN";case WORKING->"SERIE EN CURSO";case REST->"DESCANSO";case PAUSED->"PAUSA";case COMPLETE->"TERMINADO";}+" · "+(e.index()+1)+"/"+e.count());
        exercise.setText(set.exercise()+" · "+set.ordinal()+"/"+set.total()+(set.reps()>0?" · "+set.reps()+" rep.":"")+(set.kg()>0?" · "+set.kg()+" kg":""));
        long seconds=e.resting()?e.remaining(t):p==CoachEngine.Phase.READY?0:e.elapsed(t);timer.setText(String.format(Locale.ROOT,"%02d:%02d",seconds/60,seconds%60));
        int b=e.bpm(t);pulse.setText((b==0?"—":String.valueOf(b))+" BPM");source.setText(c.source+" · "+c.voiceStatus);
        cue.setText(e.cue());primary.setText(p==CoachEngine.Phase.WORKING?"Terminar serie":p==CoachEngine.Phase.REST?"Siguiente serie":"Comenzar serie");
        primary.setEnabled(p!=CoachEngine.Phase.PAUSED&&p!=CoachEngine.Phase.COMPLETE&&!(p==CoachEngine.Phase.REST&&e.remaining(t)>0));
        pause.setEnabled(p!=CoachEngine.Phase.COMPLETE);pause.setText(p==CoachEngine.Phase.PAUSED?"Reanudar":"Pausa");extend.setEnabled(p==CoachEngine.Phase.REST);
        disconnect.setEnabled(p!=CoachEngine.Phase.COMPLETE&&!c.source.equals("Sin sensor"));stop.setEnabled(true);
    }
    @Override protected void onResume(){super.onResume();h.removeCallbacks(render);h.post(render);}
    @Override protected void onPause(){super.onPause();h.removeCallbacks(render);abortScan();}
    @Override protected void onDestroy(){h.removeCallbacksAndMessages(null);abortScan();super.onDestroy();}
}
