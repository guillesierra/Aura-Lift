import Foundation
import SwiftUI
import CoreBluetooth
import AVFoundation
import UserNotifications
import UIKit

final class CoachModel: NSObject, ObservableObject, CBCentralManagerDelegate, CBPeripheralDelegate, AVSpeechSynthesizerDelegate {
    @Published var consent = false
    @Published var voice = true
    @Published var planTitle = "Rutina de ejemplo"
    @Published var status = "Selecciona un modo de sesión."
    @Published var discovered: [CBPeripheral] = []
    @Published private(set) var running = false
    @Published private(set) var phase: CoachEngine.Phase = .ready
    @Published private(set) var timer = "00:00"
    @Published private(set) var pulse = "—"
    @Published private(set) var target = ""
    @Published private(set) var cue = ""
    @Published private(set) var canBeginNext = true
    private var central: CBCentralManager?
    private var peripheral: CBPeripheral?
    private let service = CBUUID(string:"180D"), measurement = CBUUID(string:"2A37")
    private let speech = AVSpeechSynthesizer()
    private var currentUtterance: AVSpeechUtterance?
    private let clock = ContinuousClock()
    private let startInstant = ContinuousClock.now
    private var engine: CoachEngine?
    private var plan = CoachPlan.demo
    private var demo = false
    private var scanDeadline: DispatchWorkItem?
    private var lastSample = -1.0
    private var restNoticeId: String?
    private var now: Double {
        let c=startInstant.duration(to:clock.now).components
        return Double(c.seconds)+Double(c.attoseconds)/1e18
    }
    override init() {super.init();speech.delegate=self}
    func load(_ url:URL) {
        guard !running else{return}
        let access=url.startAccessingSecurityScopedResource()
        defer{if access{url.stopAccessingSecurityScopedResource()}}
        do {
            let attrs=try url.resourceValues(forKeys:[.fileSizeKey])
            guard (attrs.fileSize ?? Int.max)<=262144 else{throw CocoaError(.fileReadTooLarge)}
            let data=try Data(contentsOf:url)
            let p=try JSONDecoder().decode(CoachPlan.self,from:data)
            plan=try p.flattened();planTitle=p.title;status="Rutina importada solo en memoria."
        }catch{status="No se pudo importar la rutina."}
    }
    func useDemoPlan(){guard !running else{return};plan=CoachPlan.demo;planTitle="Rutina de ejemplo"}
    func begin(simulated:Bool) {
        guard !running else{return}
        if simulated {disconnect()}
        demo=simulated;engine=CoachEngine(plan:plan,now:now);engine?.sensor(demo || (consent && peripheral != nil));running=true
        status=demo ? "DEMO · valores ficticios" : peripheral != nil && consent ? "Sensor BLE seleccionado" : "Temporizador manual"
        lastSample = -1
        UNUserNotificationCenter.current().requestAuthorization(options:[.alert,.sound]){_,_ in}
        refresh()
    }
    func primary(){
        guard let e=engine else{return}
        if e.phase == .working {speak(e.finish(now));scheduleRest()}
        else {cancelRest();speak(e.start(now))}
        if e.phase == .complete {cancelRest();disconnect();demo=false}
        refresh()
    }
    func pause(){guard let e=engine else{return};if e.phase == .paused {speak(e.resume(now));scheduleRest()}else {speak(e.pause(now));cancelRest()};refresh()}
    func extend(){speak(engine?.extend(now));scheduleRest();refresh()}
    func stop(){cancelRest();disconnect();speech.stopSpeaking(at:.immediate);releaseAudio();engine=nil;running=false;demo=false;pulse="—";status="Sesión terminada. Guarda los resultados en Hevy."}
    func tick(){
        guard let e=engine,running else{return};let t=now
        if demo,t-lastSample>=1 {
            lastSample=t
            let elapsed=e.elapsed(t)
            let value=e.phase == .working ? min(140,90+elapsed*3) : e.phase == .rest ? max(86,138-elapsed) : 85
            e.sample(value,now:t)
        }
        let msg=e.tick(t)
        // If suspended, iOS handles the pre-scheduled local notification. Never fake continuous execution.
        if !(e.phase == .rest && UIApplication.shared.applicationState != .active) {speak(msg)}
        refresh()
    }
    private func refresh(){
        guard let e=engine else{return}
        phase=e.phase;let t=now;let seconds=e.resting ? e.remaining(t) : e.phase == .ready ? 0 : e.elapsed(t)
        timer=String(format:"%02d:%02d",seconds/60,seconds%60)
        pulse=e.bpm(t).map(String.init) ?? "—"
        target="\(e.set.exercise) · \(e.set.ordinal)/\(e.set.total)"+(e.set.reps.map{" · \($0) rep."} ?? "")+(e.set.weight.map{" · \($0) kg"} ?? "")
        cue=e.cue;canBeginNext=e.phase != .paused && e.phase != .complete && !(e.phase == .rest && e.remaining(t)>0)
    }
    private func scheduleRest(){
        cancelRest();guard let e=engine,e.phase == .rest,e.remaining(now)>0 else{return}
        let delay=e.remaining(now)
        let content=UNMutableNotificationContent();content.title="Aura Lift Coach";content.body="Ha terminado el descanso previsto. Continúa cuando te encuentres preparado.";content.sound = .default
        let id="aura-rest-"+UUID().uuidString;restNoticeId=id
        let request=UNNotificationRequest(identifier:id,content:content,trigger:UNTimeIntervalNotificationTrigger(timeInterval:Double(delay),repeats:false))
        UNUserNotificationCenter.current().add(request){[weak self] _ in
            DispatchQueue.main.async{if self?.restNoticeId != id {UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers:[id])}}
        }
    }
    private func cancelRest(){
        if let id=restNoticeId {restNoticeId=nil;UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers:[id]);UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers:[id])}
    }
    func setVoice(_ on:Bool){voice=on;if !on{speech.stopSpeaking(at:.immediate);releaseAudio()}}
    private func speak(_ text:String?){
        guard let text=text,voice else{return}
        speech.stopSpeaking(at:.immediate)
        do{let audio=AVAudioSession.sharedInstance();try audio.setCategory(.playback,mode:.voicePrompt,options:[.duckOthers]);try audio.setActive(true)
            let u=AVSpeechUtterance(string:text);u.voice=AVSpeechSynthesisVoice(language:"es-ES");currentUtterance=u;speech.speak(u)
        }catch{status="Voz no disponible; consulta el mensaje de texto."}
    }
    private func releaseAudio(){currentUtterance=nil;try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
    func speechSynthesizer(_ synthesizer:AVSpeechSynthesizer,didFinish utterance:AVSpeechUtterance){if currentUtterance === utterance{releaseAudio()}}
    func speechSynthesizer(_ synthesizer:AVSpeechSynthesizer,didCancel utterance:AVSpeechUtterance){if currentUtterance === utterance{releaseAudio()}}
    func scan(){
        guard consent,!running else{return}
        discovered=[];if central == nil{central=CBCentralManager(delegate:self,queue:.main)}
        else if central?.state == .poweredOn{startScan()}else{status="Activa Bluetooth en Ajustes."}
    }
    private func startScan(){
        guard consent,!running else{return};central?.scanForPeripherals(withServices:[service])
        status="Buscando tu sensor BLE…"
        scanDeadline?.cancel()
        let deadline=DispatchWorkItem{[weak self] in self?.central?.stopScan();if self?.discovered.isEmpty == true {self?.status="No se ha encontrado un sensor compatible."}}
        scanDeadline=deadline;DispatchQueue.main.asyncAfter(deadline:.now()+10,execute:deadline)
    }
    func select(_ p:CBPeripheral){guard consent,!running else{return};central?.stopScan();scanDeadline?.cancel();if let old=peripheral{central?.cancelPeripheralConnection(old)};peripheral=p;p.delegate=self;central?.connect(p);status="Conectando sensor…"}
    func disconnect(){central?.stopScan();scanDeadline?.cancel();if let p=peripheral{central?.cancelPeripheralConnection(p)};peripheral=nil;engine?.sensor(false);discovered=[];pulse="—"}
    func revoke(){consent=false;disconnect();status="Permiso retirado. Temporizador manual."}
    func centralManagerDidUpdateState(_ central:CBCentralManager){if central.state == .poweredOn && consent && !running{startScan()}else if central.state != .poweredOn {disconnect();status="Bluetooth no disponible. Temporizador manual."}}
    func centralManager(_ central:CBCentralManager,didDiscover p:CBPeripheral,advertisementData:[String:Any],rssi RSSI:NSNumber){if consent && !running && !discovered.contains(where:{$0.identifier==p.identifier}){discovered.append(p)}}
    func centralManager(_ central:CBCentralManager,didConnect p:CBPeripheral){guard consent,p==peripheral else{central.cancelPeripheralConnection(p);return};p.discoverServices([service])}
    func centralManager(_ central:CBCentralManager,didFailToConnect p:CBPeripheral,error:Error?){if p==peripheral{disconnect();status="No se pudo conectar."}}
    func centralManager(_ central:CBCentralManager,didDisconnectPeripheral p:CBPeripheral,error:Error?){if p==peripheral{disconnect();status="Señal perdida. Temporizador manual."}}
    func peripheral(_ p:CBPeripheral,didDiscoverServices error:Error?){guard consent,p==peripheral,error==nil,let s=p.services?.first(where:{$0.uuid==service})else{disconnect();return};p.discoverCharacteristics([measurement],for:s)}
    func peripheral(_ p:CBPeripheral,didDiscoverCharacteristicsFor s:CBService,error:Error?){guard consent,p==peripheral,error==nil,let c=s.characteristics?.first(where:{$0.uuid==measurement})else{disconnect();return};p.setNotifyValue(true,for:c)}
    func peripheral(_ p:CBPeripheral,didUpdateNotificationStateFor c:CBCharacteristic,error:Error?){if p==peripheral && error==nil && c.isNotifying {status="Sensor BLE conectado";if running && consent && !demo{engine?.sensor(true)}}else{disconnect();status="No se pudo activar el pulso."}}
    func peripheral(_ p:CBPeripheral,didUpdateValueFor c:CBCharacteristic,error:Error?){guard consent,running,!demo,p==peripheral,c.uuid==measurement,error==nil,let d=c.value,let b=CoachEngine.parse(d)else{return};engine?.sample(b,now:now);tick()}
}
