import Foundation

struct CoachSet: Equatable {
    let exercise: String
    let ordinal: Int
    let total: Int
    let reps: Int?
    let weight: Double?
    let restSeconds: Int
}

struct CoachPlan: Decodable {
    let title: String
    let exercises: [Exercise]
    struct Target: Decodable { let reps: Int?; let weight: Double? }
    struct Exercise: Decodable {
        let title: String
        let sets: Int
        let restSeconds: Int
        let reps: Int?
        let weight: Double?
        let targets: [Target]?
    }
    func flattened() throws -> [CoachSet] {
        enum Invalid: Error { case plan }
        guard !exercises.isEmpty, exercises.count <= 40 else { throw Invalid.plan }
        return try exercises.flatMap { e in
            guard (1...20).contains(e.sets), (1...3600).contains(e.restSeconds),
                  !e.title.isEmpty, e.title.count <= 120 else { throw Invalid.plan }
            if let targets = e.targets, targets.count != e.sets { throw Invalid.plan }
            return try (0..<e.sets).map { i in
                let t = e.targets?[i]
                let reps = t == nil ? e.reps : t?.reps
                let weight = t == nil ? e.weight : t?.weight
                guard (reps ?? 0) >= 0, (weight ?? 0).isFinite, (weight ?? 0) >= 0 else { throw Invalid.plan }
                return CoachSet(exercise:e.title, ordinal:i+1,total:e.sets,reps:reps,weight:weight,restSeconds:e.restSeconds)
            }
        }
    }
    static let demo = [
        CoachSet(exercise:"Press banca",ordinal:1,total:3,reps:8,weight:75,restSeconds:90),
        CoachSet(exercise:"Press banca",ordinal:2,total:3,reps:8,weight:75,restSeconds:90),
        CoachSet(exercise:"Press banca",ordinal:3,total:3,reps:8,weight:75,restSeconds:90),
        CoachSet(exercise:"Remo polea",ordinal:1,total:2,reps:10,weight:55,restSeconds:75),
        CoachSet(exercise:"Remo polea",ordinal:2,total:2,reps:10,weight:55,restSeconds:75)
    ]
}
final class CoachEngine {
    enum Phase { case ready, working, rest, paused, complete }
    let plan: [CoachSet]
    private(set) var phase: Phase = .ready
    private(set) var index = 0
    private(set) var cue = "Pulsa comenzar cuando estés preparado."
    private var previous: Phase = .ready, at: TimeInterval, last: TimeInterval, end: TimeInterval = 0, paused: TimeInterval = 0
    private var motivated = false, announced = false, warned = false, enabled = false
    private var samples: [(time: TimeInterval, bpm: Int)] = []
    init(plan: [CoachSet], now: TimeInterval) { precondition(!plan.isEmpty); self.plan=plan;at=now;last=now }
    var set: CoachSet { plan[index] }
    var resting: Bool { phase == .rest || phase == .paused && previous == .rest }
    private func time(_ t: TimeInterval) -> TimeInterval { last=max(last,t);return last }
    func remaining(_ now: TimeInterval) -> Int { guard resting else {return 0};return max(0,Int(ceil(end-(phase == .paused ? paused : time(now))))) }
    func elapsed(_ now: TimeInterval) -> Int { max(0,Int((phase == .paused ? paused : time(now))-at)) }
    func sensor(_ use: Bool) { enabled=use;samples.removeAll() }
    @discardableResult func sample(_ value: Int, now: TimeInterval) -> Bool {
        guard enabled,(25...250).contains(value),now>=last,now>(samples.last?.time ?? -1) else{return false}
        let t=time(now);samples.append((t,value));samples.removeAll{$0.time<t-20};if samples.count>200{samples.removeFirst(samples.count-200)};return true
    }
    func bpm(_ now: TimeInterval) -> Int? { let t=time(now);guard let s=samples.last,t-s.time<=10 else{return nil};return s.bpm }
    private func trend(_ now: TimeInterval) -> Int? {
        let t=time(now);guard bpm(t) != nil else{return nil}
        let recent=samples.filter{$0.time>=t-15};guard recent.count>=4,let first=recent.first,let last=recent.last,last.time-first.time>=8 else{return nil}
        let n=max(2,recent.count/2)
        func median(_ values:[Int])->Double { let a=values.sorted();return Double(a[(a.count-1)/2]+a[a.count/2])/2 }
        let delta=median(recent.suffix(n).map{$0.bpm})-median(recent.prefix(n).map{$0.bpm})
        return delta>=3 ? 1 : delta <= -3 ? -1 : 0
    }
    private func emit(_ s:String)->String {cue=s;return s}
    func start(_ now:TimeInterval)->String? {
        let t=time(now)
        if phase == .rest {guard t>=end,index+1<plan.count else{return nil};index+=1;phase = .ready}
        guard phase == .ready else{return nil}
        phase = .working;at=t;motivated=false;samples.removeAll()
        return emit("Serie \(set.ordinal) de \(set.total). \(set.exercise)"+(set.reps.map{", \($0) repeticiones"} ?? "")+(set.weight.map{", \($0) kilos"} ?? "")+". Empieza cuando estés preparado.")
    }
    func finish(_ now:TimeInterval)->String? {
        guard phase == .working else{return nil};at=time(now)
        if index+1 == plan.count {phase = .complete;samples.removeAll();return emit("Entrenamiento de audio terminado. Guarda tu sesión en Hevy.")}
        phase = .rest;end=at+Double(set.restSeconds);announced=false;warned=false;return emit("Serie terminada. Descanso previsto: \(set.restSeconds) segundos.")
    }
    func tick(_ now:TimeInterval)->String? {
        let t=time(now),tr=trend(t)
        if phase == .working && !motivated && t-at>=8 && t-at<=25 && tr==1 {motivated=true;return emit("Vamos, mantén la técnica y termina las repeticiones previstas si te encuentras bien.")}
        if phase == .rest && !warned && end-t>0 && end-t<=10 {warned=true;return emit("Quedan \(remaining(t)) segundos de descanso previsto.")}
        if phase == .rest && !announced && t>=end {announced=true;return emit(tr==0 || tr==1 ? "Ha terminado el descanso previsto. El pulso no muestra una bajada clara. Puedes descansar más y continuar cuando te encuentres preparado." : "Ha terminado el descanso previsto. Continúa cuando te encuentres preparado.")}
        return nil
    }
    func extend(_ now:TimeInterval)->String? {guard phase == .rest else{return nil};end=max(time(now),end)+15;announced=false;warned=false;return emit("Descanso ampliado 15 segundos.")}
    func pause(_ now:TimeInterval)->String? {guard phase != .paused && phase != .complete else{return nil};paused=time(now);previous=phase;phase = .paused;samples.removeAll();return emit("Entrenador en pausa.")}
    func resume(_ now:TimeInterval)->String? {guard phase == .paused else{return nil};let delta=time(now)-paused;phase=previous;at+=delta;if phase == .rest{end+=delta};samples.removeAll();return emit("Entrenador reanudado.")}
    static func parse(_ data:Data)->Int? {let b=[UInt8](data);guard b.count>=2 else{return nil};let wide=b[0]&1 != 0;guard !wide || b.count>=3 else{return nil};let value=Int(b[1])+(wide ? Int(b[2])*256 : 0);return (25...250).contains(value) ? value : nil}
}
