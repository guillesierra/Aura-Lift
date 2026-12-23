// swift-tools-version: 5.9
import PackageDescription
// Portable engine tests only. iOS UI / BLE / speech require Xcode and Apple SDK.
let package = Package(name:"AuraLiftCoachEngine",
    products:[.library(name:"AuraLiftCoach",targets:["AuraLiftCoach"])],
    targets:[
       .target(name:"AuraLiftCoach",path:"Sources",exclude:["CoachModel.swift","AuraLiftCoachApp.swift"],sources:["CoachEngine.swift"]),
       .testTarget(name:"CoachEngineTests",dependencies:["AuraLiftCoach"],path:"Tests")
    ])
