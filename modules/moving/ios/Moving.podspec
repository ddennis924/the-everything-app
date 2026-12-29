Pod::Spec.new do |s|
  s.name           = 'Moving'
  s.version        = '1.0.0'
  s.summary        = 'Repeats a movement without waking the app'
  s.author         = 'Everything'
  s.homepage       = 'https://github.com/ddennis924/the-everything-app'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
