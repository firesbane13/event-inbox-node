const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { request } = require("node:http");
const { mkdtemp, readFile, rm } = require("node:fs/promises");
const net = require("node:net");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { Database } = require("node:sqlite");

const root = path.join(__dirname, "..");

let directory;
let dbPath;
let port;
let server;
let sample;

function freePort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.listen(0, "127.0.0.1", () => {
      const address = listener.address();
      const chosen = typeof address === "object" && address !== null ? address.port : 0;
      listener.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(chosen);
      });
    });
    listener.on("error", reject);
  });
}

function postJson(body) {
  const payload = Buffer.from(JSON.stringify(body));
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/events",
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": payload.length,
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch (error) {
            parsed = text;
          }
          resolve({ status: response.statusCode, body: parsed });
        });
      }
    );
    req.on("error", reject);
    req.end(payload);
  });
}

function startServer() {
  const child = spawn(process.execPath, ["--experimental-sqlite", "server.js"], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_PATH: dbPath,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  return new Promise((resolve, reject) => {
    let settled = false;
    let output = "";
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      reject(new Error(`server did not listen\n${output}`));
    }, 5000);

    const onOutput = (chunk) => {
      output += chunk.toString();
      if (!settled && output.includes("listening on")) {
        settled = true;
        clearTimeout(timer);
        resolve(child);
      }
    };

    child.stdout.on("data", onOutput);
    child.stderr.on("data", onOutput);
    child.on("exit", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(new Error(`server exited ${code}\n${output}`));
    });
  });
}

function readingCount(eventId) {
  const db = new Database(dbPath, { readOnly: true, timeout: 5000 });
  try {
    const row = db.prepare(
      "SELECT COUNT(*) AS n FROM readings WHERE event_id = ?"
    ).get(eventId);
    return row.n;
  } finally {
    db.close();
  }
}

before(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "event-inbox-"));
  dbPath = path.join(directory, "event-inbox.db");
  port = await freePort();
  sample = JSON.parse(await readFile(path.join(root, "sample-event.json"), "utf8"));
  server = await startServer();
});

after(async () => {
  if (server && server.exitCode === null) {
    await new Promise((resolve) => {
      server.once("exit", resolve);
      server.kill("SIGTERM");
    });
  }
  if (directory) {
    await rm(directory, { recursive: true, force: true });
  }
});

test("duplicate delivery does not double-apply a reading", async () => {
  const first = await postJson(sample);
  const second = await postJson(sample);

  assert.equal(first.status, 200);
  assert.deepEqual(first.body, {
    event_id: sample.event_id,
    status: "accepted",
  });
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, first.body);
  assert.equal(readingCount(sample.event_id), 1);
});

test("missing event_id is rejected", async () => {
  const body = { ...sample };
  delete body.event_id;

  const response = await postJson(body);

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: "invalid_event" });
});
