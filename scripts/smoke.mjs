import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readFile, readdir } from "node:fs/promises";
const db=await PGlite.create();
const socket=new PGLiteSocketServer({db,host:"127.0.0.1",port:55438});
for(const file of (await readdir("db/migrations")).filter(f=>f.endsWith(".sql")).sort())
  await db.exec(await readFile("db/migrations/"+file,"utf8"));
await socket.start();
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--port","3218"],{
  stdio:"pipe",env:{...process.env,GEMINI_API_KEY:"",DATABASE_URL:"postgres://postgres:postgres@127.0.0.1:55438/postgres",
    DATABASE_POOL_MAX:"1",BETTER_AUTH_SECRET:"",FREE_INTERVIEWS_PER_DAY:"3"}
});
const base="http://127.0.0.1:3218";
let cookie="";
try {
  let ready=false;
  for(let i=0;i<50;i++) {
    try { const r=await fetch(base+"/api/health"); if(r.ok){ready=true;break;} } catch {}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(ready,"server did not start");
  const config={role:"Software Engineer",level:"Junior",type:"Technical",difficulty:"Medium",count:3};
  async function post(path,body) {
    const res=await fetch(base+path,{method:"POST",headers:{"content-type":"application/json",cookie},body:JSON.stringify(body)});
    assert.equal(res.status,200);
    if(res.headers.get("set-cookie")) cookie=res.headers.get("set-cookie").split(";")[0];
    return res.json();
  }
  const generated=await post("/api/interviews/generate",config);
  assert.equal(generated.questions.length,3);
  const invalid=await fetch(base+"/api/interviews/evaluate",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({config,question:generated.questions[0],answer:" "})});
  assert.equal(invalid.status,400);
  for(let position=0;position<3;position++) {
    const result=await post("/api/interviews/evaluate",{sessionId:generated.id,position,answer:"I would identify requirements, compare alternatives and validate outcomes with tests."});
    assert.ok(result.score>=0 && result.score<=100);
  }
  assert.equal((await fetch(base)).status,200);
  console.log("Production HTTP smoke test passed: home, health, generation and three evaluations.");
} finally {
  child.kill();
  await new Promise(r=>child.once("exit",r));
  await socket.stop();
  await db.close();
}
