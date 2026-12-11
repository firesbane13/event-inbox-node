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
  const chunks = [];

  /**
   * Handles the data event from the request.
   * @param {Buffer} chunk - The chunk of data from the request.
   */
  request.on("data", (chunk) => {
    chunks.push(chunk);
  });

  /**
   * Handles the end event from the request.
   */
  request.on("end", () => {
    /**
     * Logs the length of the chunks and the chunks to the console.
     */
    console.log(chunks.length);
    console.log(chunks);

    /**
     * Handles the events request.
     */
    if (request.url === "/events") {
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

        let error = null;
        
        /**
         * Handles the event request.
         */
        if (request.url === "/events") {
          console.log(body);
          handleResponse(response, 200, "Event received");
        } else {
          error = "Not Found";
        }
      } catch (error) {
        console.error(error);
        error = "Not Found";
      }
    } else {
      error = "Not Found";
    }

    /**
     * Handles the error if it exists.
     */
    if (error) {
      console.error(error);
      handleResponse(response, 500, "Internal Server Error");
    }

  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`listening on ${port}`);
});