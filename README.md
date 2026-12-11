# event-inbox-node

A Node server that takes a device reading. The event is `device.reading.uploaded`.

The same reading can arrive more than once. A network failure makes the sender try again. The server accepts that retry. The reading is applied once.

## Run

Node 26. The version is in `.nvmrc`.

From this folder:

```bash
npm start
```

The process listens on `127.0.0.1:3000` and logs `listening on 3000`. Stop it with Ctrl+C.

## See the behavior

In a second terminal, post `sample-event.json` twice.

```bash
curl -i -X POST http://127.0.0.1:3000/events \
  -H 'content-type: application/json' \
  --data-binary @sample-event.json
```

Both responses are `200` with this body:

```json
{"event_id":"evt_01JEXAMPLE","status":"accepted"}
```

The reading is stored once. With the server still running, this prints `{ n: 1 }`:

```bash
node --experimental-sqlite -e 'const { Database } = require("node:sqlite"); const db = new Database("event-inbox.db", { readOnly: true }); console.log(db.prepare("SELECT COUNT(*) AS n FROM readings WHERE event_id = ?").get("evt_01JEXAMPLE"));'
```

`event-inbox.db` is created in this folder on the first accepted post. It is local data.

## Tests

The tests start their own server. From this folder:

```bash
npm test
```

`duplicate delivery does not double-apply a reading` posts `sample-event.json` twice. Both responses are `200`, and `readings` has one row for that `event_id`. `missing event_id is rejected` expects `400` and `{ "error": "invalid_event" }`.

What done looks like is in [REQUIREMENTS.md](REQUIREMENTS.md).
