# Square build

| File | Role |
| --- | --- |
| `square-corners.patch` | One-line change to the GPU shader of the Rusty Files GPUI fork: the corner radius becomes zero, so every corner of the app is square |

The patch only works on a rebuilt app, and an app update brings the rounded corners back. The full steps (versions, build command, replacing the binary) are in the parent [README](../README.md#square-build).

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited in the parent README.
