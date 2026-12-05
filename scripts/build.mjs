import { cp, readFile,writeFile } from "node:fs/promises";

await cp("assets","dist",{recursive:true});
const manifest=JSON.parse(await readFile("assets/manifest.json","utf8"));
const {version}=JSON.parse(await readFile("package.json","utf8"));
if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error("Extension versions use three numeric components");
manifest.version=version;
const origins=["http://127.0.0.1:3036","http://127.0.0.1:3053"];
await writeFile("dist/manifest.json",JSON.stringify(manifest,null,2)+"\n");
await writeFile("dist/origins.js",`export const cinemaOrigins=Object.freeze(${JSON.stringify(origins)});\n`);
console.log("GALDREN CONNECT assembled in dist");
