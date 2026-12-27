import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--port","3218"],{
  stdio:"pipe",env:{...process.env,GEMINI_API_KEY:"",DATABASE_URL:"",BETTER_AUTH_SECRET:""}
});
const base="http://127.0.0.1:3218";
try {
  let ready=false;
  for(let i=0;i<50;i++) {
    try { const r=await fetch(base+"/api/health"); if(r.ok){ready=true;break;} } catch {}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(ready,"server did not start");
  const config={role:"Software Engineer",level:"Junior",type:"Technical",difficulty:"Medium",count:3};
  async function post(path,body) {
    const res=await fetch(base+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
    assert.equal(res.status,200);
    return res.json();
  }
  const generated=await post("/api/interviews/generate",config);
  assert.equal(generated.questions.length,3);
  const invalid=await fetch(base+"/api/interviews/evaluate",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({config,question:generated.questions[0],answer:" "})});
  assert.equal(invalid.status,400);
  for(const question of generated.questions) {
    const result=await post("/api/interviews/evaluate",{config,question,answer:"I would identify requirements, compare alternatives and validate outcomes with tests."});
    assert.ok(result.score>=0 && result.score<=100);
  }
  assert.equal((await fetch(base)).status,200);
  console.log("Production HTTP smoke test passed: home, health, generation and three evaluations.");
} finally { child.kill(); }
