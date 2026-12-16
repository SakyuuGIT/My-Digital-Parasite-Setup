# Square build

> **Temporary workaround.** The author of Rusty Files has agreed to add a native corner-roundness option (a setting in Settings > Appearance and a theme key, with today's corners as the default), planned after version 1.3.0. Once a release ships it, this patch and the rebuild will no longer be needed. Follow the request: [gelenmedya/rustyfiles#3114](https://github.com/gelenmedya/rustyfiles/issues/3114).

| File | Role |
| --- | --- |
| `square-corners.patch` | One-line change to the GPU shader of the Rusty Files GPUI fork: the corner radius becomes zero, so every corner of the app is square |

The patch only works on a rebuilt app, and an app update brings the rounded corners back. The full steps (versions, build command, replacing the binary) are in the parent [README](../README.md#square-build).

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited in the parent README.
