import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { createRemote } from "../bin/remote.mjs";

const token = randomBytes(32).toString("hex");
const origin = "https://field.example";

test("remote startup requires a secret and a secure public origin", () => {
  assert.throws(() => createRemote({ origin, token: "" }), /secret/);
  assert.throws(
    () => createRemote({ origin: "http://field.example", token }),
    /HTTPS/,
  );
  assert.throws(
    () => createRemote({ origin: "https://field.example/mcp", token }),
    /origin/,
  );
});

test("the remote HTTP entry authenticates requests and serves tools via MCP", async (t) => {
  const server = createRemote({ origin, token });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  // Host mirrors the external URL supplied by the TLS proxy.
  const { request } = await import("node:http");
  function post(
    headers,
    body = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
  ) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port: server.address().port,
          path: "/mcp",
          method: "POST",
          headers: {
            Host: "field.example",
            Accept: "application/json, text/event-stream",
            "Content-Type": "application/json",
            ...headers,
          },
        },
        (res) => {
          let text = "";
          res
            .setEncoding("utf8")
            .on("data", (chunk) => {
              text += chunk;
            })
            .on("end", () => resolve({ code: res.statusCode, text }));
        },
      );
      req.on("error", reject);
      req.end(JSON.stringify(body));
    });
  }
  const auth = { Authorization: `Bearer ${token}` };
  assert.equal((await post({})).code, 401);
  assert.equal((await post({ ...auth, Host: "wrong.example" })).code, 403);
  assert.equal(
    (await post({ ...auth, Origin: "https://wrong.example" })).code,
    403,
  );
  assert.equal((await post(auth, { oversized: "x".repeat(34_000) })).code, 413);
  const response = await post(auth);
  assert.equal(response.code, 200, response.text);
  assert.match(response.text, /find_media/);
  assert.doesNotMatch(response.text, /"name":"(?:publish|account_login|create_comment)"/);
  const draft = await post(auth, { jsonrpc: "2.0", id: 2, method: "tools/call", params: {
    name: "prepare_contribution", arguments: { kind: "comment", observation_id: 12, body: "I heard the same call twice." }
  } });
  assert.equal(draft.code, 200);
  assert.match(draft.text, /www\.inaturalist\.org\/observations\/12/);
});
