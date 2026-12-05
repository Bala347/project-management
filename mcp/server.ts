/**
 * MCP (stdio) server exposing projects, tasks and comments to AI clients.
 * Run with: npm run mcp   (or: npx tsx <abs path>/mcp/server.ts)
 */
import path from "node:path";
import { config } from "dotenv";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./tools";

// Load .env from the project root no matter which cwd the client launches us from.
// (The DB client is created lazily, so loading it here is early enough.)
config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });

createServer()
  .connect(new StdioServerTransport())
  .then(() => console.error("project-management MCP server running on stdio"))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
