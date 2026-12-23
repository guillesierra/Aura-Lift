import XCTest
@testable import AuraLiftCoach
final class CoachEngineTests:XCTestCase {
    func testConsentAndExplicitTransitions(){
        let e=CoachEngine(plan:CoachPlan.demo,now:0)
        XCTAssertFalse(e.sample(100,now:0));e.sensor(true)
        XCTAssertNotNil(e.start(0))
        for i in 1...9 {XCTAssertTrue(e.sample(85+i*3,now:Double(i)))}
        XCTAssertNotNil(e.tick(9));XCTAssertNil(e.tick(10))
        XCTAssertNotNil(e.finish(12));XCTAssertEqual(e.remaining(12),90)
        XCTAssertNil(e.start(40));_ = e.pause(40);XCTAssertEqual(e.remaining(60),62)
        _=e.resume(60);XCTAssertEqual(e.remaining(60),62);XCTAssertNil(e.bpm(60))
        _=e.extend(60);XCTAssertEqual(e.remaining(60),77)
        XCTAssertTrue(e.tick(127)?.contains("Quedan") ?? false);XCTAssertNil(e.tick(130));
        XCTAssertNotNil(e.tick(137));XCTAssertEqual(e.phase,.rest)
        XCTAssertNotNil(e.start(137));XCTAssertEqual(e.index,1)
        e.sensor(false);XCTAssertNil(e.bpm(138));XCTAssertFalse(e.sample(130,now:138))
    }
    func testPackets(){XCTAssertEqual(CoachEngine.parse(Data([0,99])),99);XCTAssertEqual(CoachEngine.parse(Data([1,200,0])),200);XCTAssertNil(CoachEngine.parse(Data([1,99])))}
}
