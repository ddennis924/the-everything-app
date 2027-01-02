import ExpoModulesCore
import HealthKit

/// Apple Health. `src/kit/reach.ts` has the names and units, so this never gets one that Health doesn't know.
public final class HealthModule: Module {
  private let store = HKHealthStore()

  public func definition() -> ModuleDefinition {
    Name("ReachHealth")

    Function("has") { () -> Bool in HKHealthStore.isHealthDataAvailable() }
    // Whether iOS still has something to ask. It never says what you answered about reading.
    AsyncFunction("asks") { (read: [String], write: [String]) async throws -> Bool in
      try await self.store.statusForAuthorizationRequest(toShare: self.types(write, HKSampleType.self), read: self.types(read, HKObjectType.self)) != .unnecessary
    }
    AsyncFunction("ask") { (read: [String], write: [String]) async throws in
      try await self.store.requestAuthorization(toShare: self.types(write, HKSampleType.self), read: self.types(read, HKObjectType.self))
    }
    // One number for each day or hour: the sum, or the average.
    AsyncFunction("totals") { (kind: String, unit: String, sums: Bool, hours: Bool, from: Double, to: Double, promise: Promise) in
      guard let type = HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: kind)) else { return promise.reject(Trouble("Health doesn't keep \(kind).")) }
      let u = HKUnit(from: unit), start = date(from), end = date(to)
      let query = HKStatisticsCollectionQuery(
        quantityType: type, quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate),
        options: sums ? .cumulativeSum : .discreteAverage, anchorDate: Calendar.current.startOfDay(for: start), intervalComponents: hours ? DateComponents(hour: 1) : DateComponents(day: 1))
      query.initialResultsHandler = { _, found, error in
        guard let found else { return Self.fail(promise, error) }
        var out: [[String: Double]] = []
        found.enumerateStatistics(from: start, to: end) { s, _ in
          if let q = sums ? s.sumQuantity() : s.averageQuantity() { out.append(["at": ms(s.startDate), "value": q.doubleValue(for: u)]) }
        }
        promise.resolve(out)
      }
      self.store.execute(query)
    }
    // Single measurements, the newest first.
    AsyncFunction("newest") { (kind: String, unit: String, count: Int, promise: Promise) in
      guard let type = HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: kind)) else { return promise.reject(Trouble("Health doesn't keep \(kind).")) }
      let u = HKUnit(from: unit)
      self.look(type, nil, count, promise) { s in (s as? HKQuantitySample).map { ["at": ms($0.startDate), "value": $0.quantity.doubleValue(for: u)] } }
    }
    // Stretches of time with a kind, such as sleep.
    AsyncFunction("stretches") { (kind: String, from: Double, to: Double, promise: Promise) in
      guard let type = HKObjectType.categoryType(forIdentifier: HKCategoryTypeIdentifier(rawValue: kind)) else { return promise.reject(Trouble("Health doesn't keep \(kind).")) }
      self.look(type, HKQuery.predicateForSamples(withStart: date(from), end: date(to)), 5000, promise) { s in
        (s as? HKCategorySample).map { ["from": ms($0.startDate), "to": ms($0.endDate), "value": $0.value, "source": $0.sourceRevision.source.name] }
      }
    }
    AsyncFunction("workouts") { (from: Double, to: Double, promise: Promise) in
      self.look(HKObjectType.workoutType(), HKQuery.predicateForSamples(withStart: date(from), end: date(to)), 1000, promise) { s in
        (s as? HKWorkout).map { w in
          let energy = w.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
          let far = [HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling), HKQuantityType(.distanceSwimming)].compactMap { w.statistics(for: $0)?.sumQuantity()?.doubleValue(for: .meter()) }.first
          return ["from": ms(w.startDate), "to": ms(w.endDate), "kind": Int(w.workoutActivityType.rawValue), "minutes": w.duration / 60, "energy": energy ?? 0, "meters": far ?? 0]
        }
      }
    }
    AsyncFunction("add") { (kind: String, unit: String, value: Double, at: Double) async throws in
      guard let type = HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: kind)) else { throw Trouble("Health doesn't keep \(kind).") }
      try await self.store.save(HKQuantitySample(type: type, quantity: HKQuantity(unit: HKUnit(from: unit), doubleValue: value), start: date(at), end: date(at)))
    }
    AsyncFunction("addStretch") { (kind: String, value: Int, from: Double, to: Double) async throws in
      guard let type = HKObjectType.categoryType(forIdentifier: HKCategoryTypeIdentifier(rawValue: kind)) else { throw Trouble("Health doesn't keep \(kind).") }
      try await self.store.save(HKCategorySample(type: type, value: value, start: date(from), end: date(to)))
    }
  }

  private func types<T: HKObjectType>(_ names: [String], _: T.Type) -> Set<T> {
    Set(names.compactMap { name -> T? in
      let type: HKObjectType? = name == "workouts" ? HKObjectType.workoutType()
        : HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: name)) ?? HKObjectType.categoryType(forIdentifier: HKCategoryTypeIdentifier(rawValue: name))
      return type as? T
    })
  }
  private func look(_ type: HKSampleType, _ when: NSPredicate?, _ count: Int, _ promise: Promise, _ tell: @escaping (HKSample) -> [String: Any]?) {
    store.execute(HKSampleQuery(sampleType: type, predicate: when, limit: count, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, found, error in
      guard let found else { return Self.fail(promise, error) }
      promise.resolve(found.compactMap(tell))
    })
  }
  private static func fail(_ promise: Promise, _ error: Error?) {
    // Health is locked with the iPhone, and says "no data" when there is simply nothing.
    if (error as? HKError)?.code == .errorNoData { return promise.resolve([[String: Any]]()) }
    promise.reject(Trouble(error?.localizedDescription ?? "Health didn't answer."))
  }
}
