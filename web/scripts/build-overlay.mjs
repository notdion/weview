import { build } from "esbuild";

await build({
  entryPoints: ["public/sdk/overlay.js"],
  outfile: "public/sdk/overlay.min.js",
  bundle: true,
  minify: true,
  target: ["es2015"],
  format: "iife",
});

console.log("overlay.min.js built successfully!");
