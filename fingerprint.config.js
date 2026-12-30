// What decides whether an update fits the app on the phone: only what the native part is made from.
/** @type {import('expo/fingerprint').Config} */
module.exports = {
  sourceSkips: ['PackageJsonScriptsAll', 'GitIgnore'],
  // Expo doesn't count these by itself, though they are compiled into the app.
  extraSources: [{ type: 'dir', filePath: 'app-intents', reasons: ['The Shortcuts action'] }],
}
