Pod::Spec.new do |s|
  s.name           = 'Reach'
  s.version        = '1.0.0'
  s.summary        = 'Parts of the iPhone that no Expo package reaches: health, Bluetooth, the home, music, tags and alarms'
  s.author         = 'Everything'
  s.homepage       = 'https://github.com/ddennis924/the-everything-app'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit', 'CoreBluetooth', 'Network', 'MediaPlayer', 'HomeKit', 'CoreNFC'
  s.weak_frameworks = 'AlarmKit'
  s.source_files = '**/*.swift'
end
