Kodee 0.2.5 fixes saved-light discovery and adds clear Studio target controls.

- Light studio now has a top-level individual-light/group selector and direct on/off, solid-color and brightness controls. The selected target is remembered. Commands are scoped to that target, with group reachability checked before writes.
- Saved lights no longer reopen setup discovery or appear as new devices. Known LAN addresses refresh on launch without adding unknown lights or resetting saved direction/names/photos.
- Discovery combines home Wi-Fi, account inventory via the owner's API key, and optional foreground Bluetooth scanning on Android. New model families are no longer excluded by the old prefix allowlist. Exact known identities merge; uncertain Bluetooth aliases stay separate.
- Account/Bluetooth-only discoveries can be saved for photo layouts, with unsupported local controls disabled. Universal discovery is not guaranteed for offline, hidden or API-unsupported models.
- Moving-pattern tiles are explicitly labeled Preview when streaming is unverified. This release does not solve the core seamless reversal of original Govee premade effects on H6176, nor verify moving output on H6056/H6062.

Update over the existing Kodee app to retain data, or use Connections > Check for updates. Bluetooth scanning is opt-in. Android 12+ requests Nearby devices permission; Android 8–11 additionally requires Location permission/services, without reading or storing location. Radio/physical light behavior still needs on-device testing. This is a development-signed direct-install release.
