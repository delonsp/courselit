import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { mkdir, copyFile, cp } from "node:fs/promises";
const require = createRequire(import.meta.url);
const source = dirname(require.resolve("pdfjs-dist/package.json"));
const { version } = require("pdfjs-dist/package.json");
const target = resolve(import.meta.dirname, "../public/pdfjs", version);
await mkdir(target, { recursive: true });
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
    await copyFile(
        resolve(source, "legacy/build", name),
        resolve(target, name),
    );
}
for (const name of ["cmaps", "standard_fonts", "wasm"]) {
    await cp(resolve(source, name), resolve(target, name), { recursive: true });
}
await copyFile(resolve(source, "LICENSE"), resolve(target, "LICENSE"));
