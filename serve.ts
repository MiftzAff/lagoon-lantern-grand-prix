// serve.ts — a tiny static server for game/, local play only.
// `node serve.ts` serves the Grand Prix on http://localhost:8080,
// refusing any path that climbs out of game/.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "game");
const types: Record<string, string> = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png",
  ".svg": "image/svg+xml",
};
createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
  const path = normalize(join(root, urlPath === "/" ? "index.html" : urlPath));
  const file = path;
  if (!file.startsWith(root)) { res.writeHead(403).end("outside game/"); return; }
  try {
    if (!statSync(file).isFile()) throw new Error("not a file");
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end("not found"); }
}).listen(8080, () => console.log("Lagoon Lantern Grand Prix at http://localhost:8080"));
