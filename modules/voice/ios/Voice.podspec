Pod::Spec.new do |s|
  s.name           = 'Voice'
  s.version        = '1.0.0'
  s.summary        = 'Hears you and speaks at the same time'
  s.author         = 'Everything'
  s.homepage       = 'https://github.com/ddennis924/the-everything-app'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
