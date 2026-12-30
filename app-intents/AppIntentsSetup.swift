internal import ExpoAppIntents
internal import ExpoModulesCore

/// Connects the actions in this folder to expo-app-intents. It looks for a class with this name.
final class AppIntentsSetup: Module {
  public func definition() -> ExpoModulesCore.ModuleDefinition {
    Name("AppIntentsSetup")
  }
}
