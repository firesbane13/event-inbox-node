const { createServer } = require("node:http");

const port = 3000;

/**
 * Handles the response to the client.
 * @param {http.ServerResponse} response - The response object.
 * @param {number} statusCode - The status code to send to the client.
 * @param {string} message - The message to send to the client.
 */
function handleResponse(response, statusCode, message) {
  response.writeHead(statusCode, { "content-type": "application/json" });
  response.end(JSON.stringify({
    message,
  }));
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
        handleResponse(response, 413, "Chunk is too large");
        finished = true;
      }
    }
  });

  /**
   * Handles the end event from the request.
   */
  request.on("end", () => {
    // String to store the message to send to the client.
    let message = null;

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
        
        /**
         * Handles the event request.
         */
        if (event.note && typeof event.note === "string" && event.note.length <= 200 && event.note.length >= 1) {
          statusCode = 200;
          message = event.note;
        } else {
          statusCode = 400;
          message = "Bad Request";
        }
      } catch (error) {
        /**
         * Handles the error if it exists.
         */
        console.error(error);
        statusCode = 400;
        handleResponse(response, statusCode, "Bad Request");
      }
    } else {
      /**
       * Handles the error if the request is not found.
       */
      message = "Not Found";
      statusCode = 404;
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