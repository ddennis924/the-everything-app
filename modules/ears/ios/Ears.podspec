Pod::Spec.new do |s|
  s.name           = 'Ears'
  s.version        = '1.0.0'
  s.summary        = 'Writes down what you say, on the phone itself'
  s.author         = 'Everything'
  s.homepage       = 'https://github.com/ddennis924/the-everything-app'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.weak_frameworks = 'FoundationModels'
  s.source_files = '**/*.swift'
end
