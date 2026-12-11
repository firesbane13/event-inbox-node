const { createServer } = require("node:http");
const { Database } = require("node:sqlite");

const db = new Database(process.env.DATABASE_PATH || "event-inbox.db");

const port = Number(process.env.PORT) || 3000;

db.exec(`
  CREATE TABLE IF NOT EXISTS inbox_events (
    event_id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    received_at TEXT NOT NULL,
    payload_json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS readings (
    event_id TEXT PRIMARY KEY REFERENCES inbox_events(event_id),
    device_id TEXT NOT NULL,
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    occurred_at TEXT NOT NULL
  );
`);

const insertInbox = db.prepare(`
  INSERT INTO inbox_events (event_id, type, received_at, payload_json)
  VALUES (?, ?, ?, ?)
`);

const insertReading = db.prepare(`
  INSERT INTO readings (event_id, device_id, value, unit, occurred_at)
  VALUES (?, ?, ?, ?, ?)
`);

/**
 * Handles the response to the client.
 * @param {http.ServerResponse} response - The response object.
 * @param {number} statusCode - The status code to send to the client.
 * @param {string} message - The message to send to the client.
 */
function handleResponse(response, statusCode, message) {
  response.writeHead(statusCode, { "content-type": "application/json" });
  response.end(JSON.stringify(message));
}

/**
 * Creates a server that listens for events and logs them to the console.
 * @param {http.ServerRequest} request - The request object.
 * @param {http.ServerResponse} response - The response object.
 */
const server = createServer((request, response) => {
  // Array to store the chunks of data from the request.
  const chunks = [];

  // Boolean to check if the request is finished.
  let finished = false;

  // Integer to store the length of the chunks of data from the request.
  let chunkLength = 0;

  // String to store the message to send to the client.
  let message = null;

  // String to store the event_id to send to the client.
  let acceptedId = null;

  /**
   * Handles the data event from the request.
   * @param {Buffer} chunk - The chunk of data from the request.
   */
  request.on("data", (chunk) => {
    // Adds the length of the chunk to the chunkLength variable.
    chunkLength += chunk.length;
    
    /**
     * Checks if the request is finished.
     */
    if (finished === false) {
      /**
       * Checks if the chunk length is greater than 0 and less than or equal to 1024.
       */
      if (chunkLength > 0 && chunkLength <= 1024) {
        /**
         * Pushes the chunk to the chunks array.
         */
        chunks.push(chunk);
      } else {
        /**
         * Handles the error if the chunk is too large.
         */
        message = { error: "chunk_too_large" };
        handleResponse(response, 413, message);
        finished = true;
      }
    }
  });

  /**
   * Handles the end event from the request.
   */
  request.on("end", () => {

    // Integer to store the status code to send to the client.
    let statusCode = 200;

    // Checks if the request is finished.
    if (finished) {
      request.destroy();

      return;
    }

    /**
     * Handles the events request.
     */
    if (request.url === "/events" && request.method === "POST") {
      /**
       * Handles the error event from the request.
       */
      try {
        /**
         * Concatenates the chunks and converts them to a string.
         */
        const body = Buffer.concat(chunks).toString("utf8");
        
        /**
         * Parses the body as a JSON object.
         */
        const event = JSON.parse(body);
        
        acceptedId = event.event_id;

        /**
         * Handles the event request.
         */
        if (typeof event.event_id == "string" && 
            event.event_id.length > 0 &&
            typeof event.type == "string" && 
            event.type.length > 0 &&
            event.type === "device.reading.uploaded" &&
            typeof event.occurred_at == "string" && 
            event.occurred_at.endsWith("Z") &&
            Number.isFinite(new Date(event.occurred_at).getTime()) &&
            typeof event.device_id == "string" && 
            event.device_id.length > 0 &&
            typeof event.reading == "object" &&
            event.reading !== null &&
            Number.isFinite(event.reading.value) &&
            typeof event.reading.unit == "string" &&
            event.reading.unit.length > 0 ) {
          statusCode = 200;

          message = { event_id: event.event_id, status: "accepted" };

          const payload = {
            event_id: event.event_id,
            type: event.type,
            occurred_at: event.occurred_at,
            device_id: event.device_id,
            reading: {
              value: event.reading.value,
              unit: event.reading.unit,
            },
          };
          db.exec("BEGIN IMMEDIATE");
          try {
            insertInbox.run(
              event.event_id,
              event.type,
              new Date().toISOString(),
              JSON.stringify(payload)
            );
            insertReading.run(
              event.event_id,
              event.device_id,
              event.reading.value,
              event.reading.unit,
              event.occurred_at
            );
            db.exec("COMMIT");
          } catch (error) {
            if (db.isTransaction) {
              db.exec("ROLLBACK");
            }
            throw error;
          }
        } else {
          statusCode = 400;
          message = { error: "invalid_event" };
        }
      } catch (error) {
        /**
         * Handles the error if it exists.
         */
        if (error.errcode === 1555) {
          statusCode = 200;
          message = { event_id: acceptedId, status: "accepted" };
        } else if (error.code === "ERR_SQLITE_ERROR") {
          statusCode = 500;
          message = { error: "internal" };
        } else {
          statusCode = 400;
          message = { error: "invalid_event" };
        }
      }
    } else {
      /**
       * Handles the error if the request is not found.
       */
      statusCode = 404;
      message = { error: "not_found" };
    }

    /**
     * Handles the error if it exists.
     */
    if (message) {
      console.error(message);
      handleResponse(response, statusCode, message);
    }

  });
});

/**
 * Listens for events and logs them to the console.
 */
server.listen(port, "127.0.0.1", () => {
  console.log(`listening on ${port}`);
});