const { createServer } = require("node:http");

const port = 3000;

const server = createServer((request, response) => {
  const chunks = [];

  request.on("data", (chunk) => {
    chunks.push(chunk);
  });

  request.on("end", () => {
    const body = Buffer.concat(chunks).toString("utf8");
    console.log(request.method, request.url, body);
    if (request.url === "/events") {
      console.log(body);
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        message: "Event received",
      }));
    } else {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({
        error: "Not Found",
      }));
    }
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`listening on ${port}`);
});