import fs from "node:fs";
import path from "node:path";
import express from "express";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Serves the built website (the folder made by `npm run build:client`) from
// this same server, so the website and the API share one address. That means
// no CORS, the login cookie is a normal first-party cookie, and there is one
// thing to deploy. Returns false when there is no built website (local
// development), and then only the API runs.
export const mountClient = (app) => {
  const clientDir = path.resolve(
    process.cwd(),
    process.env.CLIENT_DIR || "client"
  );
  const indexFile = path.join(clientDir, "index.html");

  if (!fs.existsSync(indexFile)) return false;

  // Files in /assets have a hash in their name and never change, so the
  // browser may keep them for a year.
  app.use(
    "/assets",
    express.static(path.join(clientDir, "assets"), {
      immutable: true,
      maxAge: ONE_YEAR_MS,
    })
  );

  // Images, favicon and the rest of the public folder
  app.use(express.static(clientDir, { index: false, maxAge: 7 * ONE_DAY_MS }));

  // Every page address (/products, /admin/orders, ...) is handled by the React
  // router in the browser, so the server answers with index.html.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api")) return next();

    // A missing file (a mistyped /image/x.jpg) must be a real 404, not a page.
    if (path.extname(req.path)) return next();
    if (!req.accepts("html")) return next();

    // index.html points to the hashed files, so it must always be fresh.
    res.set("Cache-Control", "no-cache");
    return res.sendFile(indexFile);
  });

  app.use((req, res) => res.status(404).type("text/plain").send("Not found"));

  return true;
};