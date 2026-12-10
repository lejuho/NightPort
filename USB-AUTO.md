# Automatic USB forwarding

nightport run --manifest /path/manifest.json --usb now discovers ADB, selects one authorized device, configures reverse tcp:8787 tcp:8787 and confirms the mapping before showing the QR. The TUI uses the same session entrypoint. No extra terminal or background forwarding process is required. The phone must still authorize USB debugging.

With multiple devices: --usb --serial <serial>. TUI users can set NIGHTPORT_DEVICE_SERIAL. Set NIGHTPORT_ADB to a full executable path for custom SDK locations. No shell interpolation is used for ADB arguments. WSL tries adb.exe, the Windows user's default Android SDK path discovered through PowerShell/wslpath, SDK environment variables, then Linux adb. If Windows interop is disabled, provide a working ADB path or native USB access.

Missing devices, unauthorized/offline state, failed reverse commands and absent reverse mappings stop before QR startup. A mapping confirms ADB configuration, not end-to-end Windows-to-WSL network reachability. Existing reverse mappings are retained on exit; no adb kill-server or reverse --remove-all is used. The Windows source-build wrapper may also preconfigure reverse; the shared launcher confirms it again.

한국어: 이제 USB 실행은 한 터미널에서 가능합니다. 폰의 USB 디버깅 승인만 직접 해주세요. 기기가 여러 대라면 --serial로 지정하세요. 자동 포트 전달이 성공해도 Windows/WSL 네트워크 문제는 별도로 발생할 수 있습니다. npm 후보 0.6.1-rc.1에 포함됩니다. APK 재빌드는 필요 없습니다.
