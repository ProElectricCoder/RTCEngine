# RTCEngine

WebRTC P2P engine in one file, with Firebase or Cloudflare signaling, or no signaling server at all. MIT licensed, no build step.

## Install

Download `engine.js` from [Releases](https://github.com/ProElectricCoder/RTCEngine/releases), or pin a version from jsDelivr:

```js
import { Peer } from 'https://cdn.jsdelivr.net/gh/ProElectricCoder/RTCEngine@v1.6.0/engine.js';
```

## Quick start

```js
const opts = {
  signalingUrl: 'wss://your-site.example/api/ChatRooms',
  token: () => firebase.auth().currentUser.getIdToken(),
};

const host = await Peer.host('room-1', opts);
host.on('connection', conn => conn.on('data', d => console.log(conn.peer, d)));

const guest = await Peer.join('room-1', opts);   // usually on another device
guest.send({ hello: 'world' });
```

With Firestore signaling instead: `Peer.host('room-1', { signaling: 'firebase', db: firebase.firestore() })`.
Load the Firebase compat SDK first, so that the global `firebase` exists.

## What is in it

| Export | Use |
|---|---|
| `Peer`, `Connection` | Simple API: host or join, reconnect, send queue (100 messages), events |
| `ChatEngine` | Firestore signaling |
| `CloudflareWSEngine` | WebSocket signaling |
| `DirectEngine` | Manual copy and paste of offer and answer |
| `getIceConfig`, `detectRoute`, `monitorPC` | ICE and route helpers |

Topology is a star: one host, many guests. Full API reference: <https://proelectriccoder.pages.dev/Projects/Chat/>

## Signaling server

`signalingUrl` is required unless the page runs on the author's own origins or localhost. The author's server only accepts its own users, so host your own.

The client opens `{signalingUrl}/{roomId}?token={Firebase ID token}` as a WebSocket and exchanges JSON:

| Direction | Message |
|---|---|
| guest to host | `{ "type": "offer", "sdp": "…", "from": "<guestId>" }` |
| guest to host | `{ "type": "candidate", "candidate": {…}, "from": "<guestId>" }` |
| host to guest | `{ "type": "answer", "sdp": "…", "to": "<guestId>" }` |
| host to guest | `{ "type": "candidate", "candidate": {…}, "to": "<guestId>" }` |

The server relays each message to the other sockets in the same room.

[`server/[roomId].js`](server/%5BroomId%5D.js) is an example Cloudflare Pages Function that checks the token. Set `FIREBASE_PROJECT_ID`, install `jose`, and bind a Durable Object as `ROOM_DO`. **The Durable Object that relays the messages is not included**, so you need to write it using the table above.

## Known limitations

- Typed arrays such as `Uint8Array` arrive as plain objects. Send an `ArrayBuffer`.
- Strings that look like JSON (`"123"`, `"true"`, `"null"`) arrive parsed.
- Objects with `type: "__ping"` or `"__pong"`, or (with `Peer`) a string `__peer` field, are reserved.
- No large message chunking and no media call API.
- The built-in TURN fallback is a shared public relay. Use your own for production (`localStorage` key `pec_ice_servers`).

## Releasing

The changelog is the header comment of `engine.js`. To release, add a `vX.Y.Z:` entry there, update the header title and `ENGINE_VERSION`, and push to `main`. A workflow creates the tag and GitHub release.

## Sync with the website

`engine.js` is mirrored with `Projects/Chat/engine.js` in [proelectriccoder.github.io](https://github.com/ProElectricCoder/proelectriccoder.github.io). Edit either one; a push to `main` copies it to the other. If both were edited separately, the workflow fails instead of overwriting: merge by hand and commit the same file to both.

Setup (once): create a fine-grained personal access token limited to these two repositories with **Contents: Read and write**, then add it to **both** repositories as the Actions secret `SYNC_TOKEN`.

Only `engine.js` is synced. `server/` is a separate example and is not.
