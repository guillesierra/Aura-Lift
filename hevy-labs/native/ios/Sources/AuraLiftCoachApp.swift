import SwiftUI
import UniformTypeIdentifiers
import Combine

@main struct AuraLiftCoachApp: App {
    @StateObject private var model=CoachModel()
    var body: some Scene {WindowGroup{CoachView(model:model).preferredColorScheme(.dark)}}
}
struct CoachView:View {
    @ObservedObject var model:CoachModel
    @State private var importPlan=false
    private let tick=Timer.publish(every:0.25,on:.main,in:.common).autoconnect()
    private let teal=Color(red:0.45,green:0.89,blue:0.79)
    var body:some View {
        ScrollView{
            VStack(alignment:.leading,spacing:16){
                Text("AURA LIFT / HEVY LABS").font(.caption.bold()).foregroundStyle(teal)
                if !model.running {Text("Tu entrenador\nen los auriculares.").font(.largeTitle.bold())}
                Text(model.status).font(.footnote).foregroundStyle(.secondary)
                if model.running {
                    Text(phaseName).font(.caption.bold()).foregroundStyle(teal)
                    Text(model.target).font(.title2.bold())
                    Text(model.timer).font(.system(size:72,weight:.bold,design:.monospaced)).foregroundStyle(teal)
                    Text(model.pulse+" BPM").font(.largeTitle.bold())
                    Text(model.cue).font(.title3)
                    Button(model.phase == .working ? "Terminar serie" : model.phase == .rest ? "Siguiente serie" : "Comenzar serie"){model.primary()}.buttonStyle(.borderedProminent).tint(teal).disabled(!model.canBeginNext)
                    HStack {Button(model.phase == .paused ? "Reanudar":"Pausa"){model.pause()}.disabled(model.phase == .complete);Button("+15 s"){model.extend()}.disabled(model.phase != .rest)}
                    Toggle("Voz",isOn:Binding(get:{model.voice},set:{model.setVoice($0)}))
                    Button("Retirar permiso y desconectar sensor"){model.revoke()}
                    Button("Finalizar sesión",role:.destructive){model.stop()}
                } else {
                    Text(model.planTitle).font(.headline)
                    Button("Importar rutina JSON"){importPlan=true}
                    Button("Usar rutina de ejemplo"){model.useDemoPlan()}
                    Toggle("Voz del sistema",isOn:Binding(get:{model.voice},set:{model.setVoice($0)}))
                    Toggle("Autorizo el pulso solo en memoria durante esta sesión",isOn:Binding(get:{model.consent},set:{if $0 {model.consent=true}else{model.revoke()}}))
                    Button("Buscar sensor Bluetooth"){model.scan()}.disabled(!model.consent)
                    ForEach(model.discovered,id:\.identifier){p in Button(p.name ?? "Sensor BLE"){model.select(p)}}
                    Button("Iniciar sesión de audio"){model.begin(simulated:false)}.buttonStyle(.borderedProminent).tint(teal)
                    Button("Probar demo con pulso ficticio"){model.begin(simulated:true)}
                }
                Text("El pulso no mide la recuperación ni determina si es seguro seguir. Respeta el descanso planificado. Sin registro duplicado en Hevy. En segundo plano, iOS puede suspender el temporizador; la notificación local de descanso es el respaldo.").font(.footnote).foregroundStyle(.secondary)
            }.padding(24).frame(maxWidth:.infinity,alignment:.leading)
        }.background(Color(red:0.05,green:0.10,blue:0.11)).onReceive(tick){_ in model.tick()}
        .fileImporter(isPresented:$importPlan,allowedContentTypes:[.json]){result in if case .success(let url)=result{model.load(url)}}
    }
    private var phaseName:String{switch model.phase{case .ready:return "PREPARACIÓN";case .working:return "SERIE EN CURSO";case .rest:return "DESCANSO";case .paused:return "PAUSA";case .complete:return "TERMINADO"}}
}
