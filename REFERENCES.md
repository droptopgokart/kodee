# Integration references

Reviewed 2026-12-21; guided setup references added 2026-12-22.

- Govee Platform device/capability list: https://developer.govee.com/reference/get-you-devices
- Govee Platform control request envelope: https://developer.govee.com/reference/control-you-devices
- Official scene/DIY query and control documentation, including current Platform rate limits: https://developer.govee.com/reference/get-light-scene
- Govee LAN API documentation: https://app-h5.govee.com/user-manual/wlan-guide
- Govee's LAN Control setup instructions: https://desktop.govee.com/user-manual/user-guide
- Govee LAN/Wi-Fi and missing-setting help: https://desktop.govee.com/user-manual/faq
- Official Android Govee Home package: https://play.google.com/store/apps/details?id=com.govee.home
- Community streaming compatibility and limits: https://docs.ledfx.app/en/stable/devices/govee.html
- DreamView V1 packet field reference: https://github.com/LedFx/LedFx/blob/v2.0.107/ledfx/devices/govee.py
- User-requested Kodee logo lettering reference: Govee's public SVG wordmark at https://us.govee.com/ (rounded o/e forms and angled e crossbars; custom K/d forms).
- Android local-network permission: https://developer.android.com/privacy-and-security/local-network-permission
- Android connected-device foreground service: https://developer.android.com/develop/background-work/services/fgs/service-types#connected-device
- Android in-app HTTPS asset origins: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content
- Android CLI build tools: https://developer.android.com/tools/aapt2 and https://developer.android.com/tools/apksigner
- Microsoft portable JDK: https://learn.microsoft.com/en-us/java/openjdk/download-major-urls
- GitHub latest published release API and asset digest: https://docs.github.com/en/rest/releases/releases#get-the-latest-release
- Android install-source permission: https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls()
- Android APK metadata and signing info: https://developer.android.com/reference/android/content/pm/PackageManager#getPackageArchiveInfo(java.lang.String,int)
- Android temporary URI grants: https://developer.android.com/guide/topics/manifest/provider-element#grnturi

The DreamView adapter is an experimental implementation of the described wire format. No model support is inferred from LAN discovery. No encrypted protocol is analyzed or bypassed. Imported native scenes are opaque control references and are never represented as editable/reversible frame sequences.

Discovery references (2026-12-22):
- Android Bluetooth permissions: https://developer.android.com/develop/connectivity/bluetooth/bt-permissions
- Bounded BLE scanning: https://developer.android.com/develop/connectivity/bluetooth/ble/find-ble-devices
- Maintainer-documented Govee advertisement name prefixes: https://github.com/natekspencer/hacs-govee_ble
