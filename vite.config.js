import { defineConfig } from "vite";
import fs from "node:fs";
import path from "node:path";
import { parseMods } from "./src/scenes/worldMods.js";

function worldEditorSavePlugin() {
  return {
    name: "aracatexas-world-editor-save",
    configureServer(server) {
      const root = process.cwd();
      server.middlewares.use("/__aracatexas/save-world-mods", (req, res, next) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Use POST para salvar." }));
          return;
        }
        const chunks = [];
        let bodySize = 0;
        req.on("data", chunk => {
          bodySize += chunk.length;
          if (bodySize > 2 * 1024 * 1024) {
            res.statusCode = 413;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "O arquivo de modificações excede 2 MB." }));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        req.on("end", () => {
          if (res.writableEnded) return;
          let mapBefore = null;
          let manifestBefore = null;
          let mapPath = null;
          let manifestPath = null;
          try {
            const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            mapPath = path.join(root, "public", "data", "map.json");
            manifestPath = path.join(root, "public", "data", "world-manifest.json");
            mapBefore = fs.readFileSync(mapPath);
            manifestBefore = fs.readFileSync(manifestPath);
            const mapData = JSON.parse(mapBefore.toString("utf8"));
            const manifest = JSON.parse(manifestBefore.toString("utf8"));
            const currentMapVersion = String(mapData.map_version || manifest.map_version || "");
            if (!currentMapVersion || String(payload.mapVersion || "") !== currentMapVersion) {
              res.statusCode = 409;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({
                error: "A identidade do mapa mudou. Recarregue o jogo antes de salvar.",
                expectedMapVersion: currentMapVersion,
                receivedMapVersion: payload.mapVersion || null
              }));
              return;
            }
            const parsed = parseMods(payload, { expectedMapVersion: currentMapVersion });
            const defaultsVersion = Number(payload.defaultsVersion);
            if (!Number.isInteger(defaultsVersion) || defaultsVersion < 1) {
              throw new Error("Revisão do mapa inválida.");
            }
            const snapshot = {
              format: "aracatexas-world-mods",
              version: 1,
              mapVersion: currentMapVersion,
              defaultsVersion,
              savedAt: new Date().toISOString(),
              mods: parsed.mods,
              added: parsed.added
            };
            const backupDir = path.resolve(root, "..", "aracatexas-backups", "world-map-saves");
            fs.mkdirSync(backupDir, { recursive: true });
            const stamp = new Date().toISOString().replace(/[:.]/g, "-");
            const mapBackup = path.join(backupDir, "map-" + stamp + ".json");
            const manifestBackup = path.join(backupDir, "manifest-" + stamp + ".json");
            fs.writeFileSync(mapBackup, mapBefore);
            fs.writeFileSync(manifestBackup, manifestBefore);

            mapData.world_mods = snapshot;
            manifest.world_mods = snapshot;
            const mapTemp = mapPath + ".save.tmp";
            const manifestTemp = manifestPath + ".save.tmp";
            fs.writeFileSync(mapTemp, JSON.stringify(mapData), "utf8");
            fs.writeFileSync(manifestTemp, JSON.stringify(manifest), "utf8");
            fs.renameSync(mapTemp, mapPath);
            fs.renameSync(manifestTemp, manifestPath);

            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({
              ok: true,
              mapVersion: currentMapVersion,
              defaultsVersion,
              modifications: Object.keys(parsed.mods).length,
              backups: [mapBackup, manifestBackup]
            }));
          } catch (error) {
            if (mapBefore && mapPath) {
              try { fs.writeFileSync(mapPath, mapBefore); } catch {}
            }
            if (manifestBefore && manifestPath) {
              try { fs.writeFileSync(manifestPath, manifestBefore); } catch {}
            }
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: error.message }));
          }
        });
      });
    }
  };
}

export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [worldEditorSavePlugin()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true
  },
  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/phaser")) return "phaser";
        }
      }
    }
  }
});
