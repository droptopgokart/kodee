# Kodee for Android

## Guided setup and startup fix in 0.2.2

If version 0.2.0 shows **Webpage unavailable** on launch, install **Kodee-Android-v0.2.2.apk** over the existing installation. Version 0.2.2 includes the startup fix and beginner setup guide. It keeps the same package/signing identity and increases the Android version code, so an in-place update retains private app settings and photos.

The first APK contained nested web assets named with Windows backslashes, while Android's AssetManager requests forward-slash paths. The build now canonicalizes ZIP entry names before alignment/signing and verifies every packaged web file against source bytes at its exact runtime path. The old package is rejected by the regression check; corrected builds pass. This fixes the identified packaging failure; a physical phone test is still needed to confirm the updated app's full runtime behavior.

## Install and use

Get the current APK from [Kodee on GitHub Releases](https://github.com/droptopgokart/kodee/releases/latest). Version 0.2.3 adds in-app update checks. Install it over older Kodee versions to keep their settings and photos.

1. Transfer **Kodee-Android.apk** from the ZIP (or **artifacts/Kodee-Android.apk** from this workspace) to the phone, open it in Files/Downloads, and approve installation from that source when Android asks. The APK is a development-signed direct-install build; it is not published in Google Play.
2. Open **Kodee**. The first-launch guide starts automatically and explains how to get the lights ready. It sends no lighting commands automatically.
3. Follow **Open Govee Home**, open each light's device card, tap the top-right settings gear, and turn on **LAN Control**. Repeat for every light, then return to Kodee. The guide keeps your place and includes **I don't see LAN Control** help. Some models do not have this setting.
4. Tap **Find my lights**. The guide explains Android's local-network permission before the scan asks for it. Choose the returned lights; there are no network addresses to type. If nothing appears, the guide takes you back to the relevant Wi-Fi and Govee steps.
5. Give the lights names. **Blink this light** briefly toggles power and restores its original power setting so you can identify it. For two strips starting in the center, choose **My two strips start in the middle**, then swap sides if needed. The saved left strip reverses for the combined continuous run.
6. Finish setup or choose **Add a photo of my space**. In **My spaces**, add indoor/outdoor photos using Android's document/photo chooser. Draw light paths from controller connection to far end. Direction remains shared across photos, Studio patterns and groups after restarting the app.
7. Use **Light studio** for group layouts and patterns. Basic-LAN devices support group power and solid color; moving patterns show a preview until compatible streaming is configured and physically verified. Discovery alone does not establish custom-animation support.

Use **Continue later** to pause; reopen **Connections > Guided setup** to resume. Existing configured installations are not forced through onboarding, and Guided setup can also add more lights. Technical connection settings and optional Govee imports remain under **Advanced connections**.

The phone is the controller. No computer, Node.js server, Home Assistant, MQTT broker or hub is needed. LAN-only features work without an internet connection when the phone and lights can communicate on Wi-Fi. Optional cloud scene/DIY import needs the account owner's Govee API key and an internet connection.

## Saved lights, discovery and Studio controls (0.2.5)

Saved lights stay in the app. They do not reopen the discovery wizard after startup or reappear as new-light results. Kodee refreshes known Wi-Fi addresses on opening without adding unknown devices or changing saved names, paths or directions. On Android 17+, this background lookup skips itself if local-network permission has not already been granted.

At the top of **Light studio**, use **Control a light or group** to choose an individual saved light or a group. The selection is remembered. **Lights on/off**, **Solid color**, and **Brightness** send to that selection; color and brightness send when the control changes. The app checks that the selected local lights reply before sending group commands. A failed member blocks the group before changing other lights. Actual UDP command delivery/output remains unacknowledged; verify the result on the lights.

Moving tiles clearly show **Preview** unless experimental streaming has been separately verified/configured. This release does not add verified H6056/H6062/H6176 moving-pattern support or solve seamless reversal of original Govee scenes. The virtual-light requirement remains incomplete.

In **Connections > Find all your Govee lights**, search Wi-Fi, connect your own Govee account API key for additional account-listed lights, and optionally include nearby Bluetooth on Android. New model numbers are not rejected by an old light-model allowlist. Exact account/Wi-Fi identities merge; ambiguous Bluetooth sightings stay separate. Already saved devices are hidden from new-light results. Account and Bluetooth-only lights can be saved for photos without inventing a LAN address; direct local controls remain disabled until a valid LAN connection is found.

Discovery cannot guarantee every Govee product: lights must be reachable/advertising, the account API exposes only its supported devices, and Bluetooth discovery currently recognizes advertised Govee/ihoment/Minger/GBK/GVH names. Hidden or unnamed advertisements may be missed. Discovery does not imply control, native scene reversal or segment-streaming support. Physical BLE scanning and OS permission behavior still need on-phone testing.

## Playback in the background

Real custom-pattern playback runs in a native Android **connected-device foreground service**, with an ongoing notification and **Stop** action. It uses a partial wake lock while streaming, then releases it when playback stops. The effect engine is native code rather than a WebView animation timer, so leaving the screen does not intentionally pause the effect.

Allow notification permission on Android 13+ to keep the Stop control visible. Android permits a foreground service even if notifications are denied, but visibility and controls differ. Phone/OEM battery management and Wi-Fi behavior still require an on-device test. Force-stopping the app or losing Wi-Fi ends live control; use Govee Home to select a color/scene if a controller stays in its last streamed state. Playback does not resume automatically after an app/process restart or phone reboot.

## Updates from GitHub

In **Connections > Keep Kodee up to date**, choose **Check for updates**. Automatic checking is on by default and checks at most once per day when the app opens. You can turn it off there. This contacts GitHub for release information; light settings, photos and Govee credentials are not sent. Internet is needed for updates, while local light controls still work offline.

When an update is available, choose **Download update**, keep Kodee open until it is ready, then choose **Install update**. Kodee verifies the download checksum, package identity, higher Android version code and matching signing certificate before handing it to Android. If Android asks, enable **Allow from this source** for Kodee, return to the app and confirm **Update** in Android's installer. If interrupted or canceled, return here and tap Install update again. Installation always needs the person's confirmation; there is no silent installation.

Only stable releases in `droptopgokart/kodee` with the exact `Kodee-Android.apk` asset and GitHub SHA-256 digest are offered. Drafts, prereleases, older versions, unrelated APKs and different signing keys are rejected. Android's installer also enforces app-update rules. Downloads use the app's private cache and a temporary read-only content URI. No external storage permission or GitHub account is required. Device-side installation/permission handling has not yet been physically tested.

For maintainers: preserve the original private signing keystore outside GitHub. Update `package.json`, the manifest version name/code and footer, revise `RELEASE_NOTES.md`, run the tests and build, commit and push, then tag/push `vX.Y.Z`. Run `node scripts/publish-release.mjs` from the reviewed clean checkout. It verifies the APK and publishes the APK/checksum to the tagged GitHub release. Reusing a version code or signing with a new key cannot update existing installations. GitHub Actions runs source and update-policy tests; release APKs are signed locally, so the private key is not placed in CI or the repository.

## Direction-aware Govee DIYs (0.2.4)

1. In **My library**, tap **Set up a DIY effect** and name the effect/group.
2. Follow the guide to open **Govee Home > each light > DIY**. Save two copies of the same moving design with the same colors and speed, one clockwise and one counterclockwise. User confirmed H6176 offers these controls in DIY only. Save both versions on every light in the group.
3. Return to Kodee and connect your own Govee API key. The guide links to Govee's illustrated key-request instructions and matches discovered devices to their Govee entries without typed IDs. The key stays only in memory; reconnect with **Connect / refresh DIYs** after the app restarts.
4. Import the saved DIYs and choose **Forward version** and **Reversed version** for each light. Kodee does not infer direction from names. Usually choose clockwise for Forward and counterclockwise for Reversed; use **Swap these versions** if the physical flow is opposite.
5. Save, then use **Play on group**. The stored light reversal is evaluated every time. Changing direction on a photo or in Lights & groups also changes which paired DIY is selected next time.

The original animations remain in Govee. Edit their colors, speed and motion there, then import again; Kodee edits the name and assignments of the pairing. Matching source/control identities keep saved selections through a refresh or rename. Missing versions, foreign-light versions, duplicate devices, or unsupported assignments block the entire group before any command is sent. Recreating a DIY with a new Govee ID requires choosing it again. API keys are excluded from exports; pairs are included with settings/photos.

This feature uses Govee's cloud API, not experimental local streaming. It needs internet and Govee to expose both saved DIYs. Native start times may differ and seamless animation across controllers is not guaranteed. All software/native-selection checks use simulations; actual H6176 API visibility, on-device installation and physical playback still need testing.

## Photos, saved settings and backups

Settings and photos are stored in the app's private internal files. No account or cloud storage is required. The app reuses the desktop setup format, so photo paths, groups, directions and presets can transfer between platforms.

Choose **My library > Export setup** to save a full JSON backup, including photos, through Android's Save dialog. Restore that file using the same screen. The API key is held in process memory and excluded from the backup. Android's automatic app-data backup is disabled. **Uninstalling the app removes its private settings/photos**, so export first if you want to keep the layout.

The app only requests normal network/Wi-Fi permissions, local-network access on Android 17+, notifications for playback, foreground-service permissions and a playback wake lock. Photo import/export uses system document pickers and needs no broad photo-library or storage permission. Optional foreground Bluetooth discovery requests Nearby devices permission on Android 12+. Android 8–11 require location permission and Location services to scan; Kodee does not read or store location. Bluetooth is checked only when the person selects the nearby-scan option and taps Find my lights. No camera, microphone, background-location or broad storage permission is used.

## Compatibility and verification limits

- Minimum Android version: **8.0 / API 26**, with an up-to-date system WebView.
- The APK contains Java code and web assets with no device-specific native CPU library.
- Target SDK: **37**, including Android 17 local-network permission handling. The portable build currently uses Android 16/API 36 compile stubs because those are available from Google's stable SDK repository; it uses no API-37-only Java symbols.
- APK compilation, manifest/assets inspection and APK signature verification are performed locally.
- The native renderer is compared against the JavaScript renderer across 16,384 segment samples spanning all 16 patterns, four layouts and both effect directions.
- The existing software suite and Android bridge checks pass. Browser-size checks cover the shared phone layout.
- **This build has not yet been installed or tested on a physical Android phone or real Govee lights.** The strip model numbers remain necessary for model-specific streaming verification. Native Govee scene references cannot be automatically reversed.

## Build from source on this Windows ARM64 workstation

```text
node scripts/setup-android.mjs
node scripts/test-android-engine.mjs
node scripts/build-android.mjs
```

The setup helper downloads Microsoft's portable JDK 21 ARM64 and Google's Android platform/build tools into `.android-tools/`, verifies the SDK archive checksums supplied by Google, and makes no machine-wide installation or environment changes. Builds use the standard `aapt2`, `javac`, D8, `zipalign` and `apksigner` tools. The development signing key remains in `.android-tools/` and is excluded from source archives; keep it private if you want later builds to update the same installation. The public development-keystore password is the standard `android` value; this build is intended for testing/direct sharing, not production Play distribution.

The output is **artifacts/Kodee-Android.apk**. Web assets are copied into the APK from `public/` at build time. Native code, manifest and resources live in `android/app/src/main/`. Changes to the shared web UI require rebuilding the APK. The desktop version continues to run with `npm start`.
