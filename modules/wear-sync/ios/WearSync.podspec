Pod::Spec.new do |s|
  s.name           = 'WearSync'
  s.version        = '0.1.0'
  s.summary        = 'AvoraSport: Brücke iPhone ↔ Apple Watch (WatchConnectivity)'
  s.description    = 'Gleiches JS-API wie die Wear-OS-Brücke (modules/wear-sync/android).'
  s.license        = 'UNLICENSED'
  s.author         = 'AvoraSport'
  s.homepage       = 'https://avorasport.app'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'WatchConnectivity'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.{h,m,swift}'
end
