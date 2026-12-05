import { mkdir,readFile,rm } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

await mkdir("artifacts",{recursive:true});
const {version}=JSON.parse(await readFile("dist/manifest.json","utf8"));
const archive=`artifacts/galdren-connect-${version}.zip`;
await rm(archive,{force:true});
const result=process.platform==="win32"
  ?spawnSync("tar",["-c","-a","-f",archive,"-C","dist","."],{stdio:"inherit"})
  :spawnSync("zip",["-q","-r",resolve(archive),"."],{cwd:"dist",stdio:"inherit"});
if(result.status!==0)throw new Error("Could not package the extension");
console.log(archive);
