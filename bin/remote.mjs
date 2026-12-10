#!/usr/bin/env node
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { createMcpServer } from "../src/mcp.mjs";

const digest = (text) => createHash("sha256").update(text).digest();

export function createRemote({ origin, token }) {
  const url = new URL(origin);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    origin !== url.origin ||
    !(url.protocol === "https:" || (loopback && url.protocol === "http:"))
  ) {
    throw new Error(
      "Set INAT_PUBLIC_ORIGIN to the exact external HTTPS origin, or use HTTP on localhost.",
    );
  }
  if (typeof token !== "string" || token.length < 32 || /\s/.test(token)) {
    throw new Error(
      "Set INAT_MCP_TOKEN to a random secret of at least 32 characters.",
    );
  }
  const expected = digest(`Bearer ${token}`);
  const maxRequestBodySize = 32 * 1024;
  const handler = createMcpHandler(createMcpServer, { maxRequestBodySize });
  const serve = toNodeHandler(handler, { maxRequestBodySize });
  const server = createServer(
    { requestTimeout: 30_000, headersTimeout: 10_000 },
    (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      if (req.url !== "/mcp") {
        res.writeHead(404).end();
        return;
      }
      if (
        req.headers.host !== url.host ||
        (req.headers.origin !== undefined && req.headers.origin !== url.origin)
      ) {
        res.writeHead(403).end();
        return;
      }
      if (!timingSafeEqual(expected, digest(req.headers.authorization ?? ""))) {
        res
          .writeHead(401, {
            "WWW-Authenticate": 'Bearer realm="iNaturalist Agent"',
          })
          .end();
        return;
      }
      // The SDK sees only the protocol request. Upstream iNaturalist calls are anonymous.
      delete req.headers.authorization;
      void serve(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    },
  );
  server.once("close", () => {
    void handler.close();
  });
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const port = Number(process.env.PORT || 8080);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error("PORT must be a valid TCP port.");
    const origin = process.env.INAT_PUBLIC_ORIGIN || `http://127.0.0.1:${port}`;
    const server = createRemote({ origin, token: process.env.INAT_MCP_TOKEN });
    server.listen(port, process.env.INAT_BIND || "127.0.0.1", () =>
      console.error(`MCP listening for ${origin}/mcp`),
    );
    process.once("SIGTERM", () => server.close());
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
