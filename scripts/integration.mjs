import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { spawn } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";

// An isolated, in-memory PostgreSQL engine. No production credentials are used.
const db=await PGlite.create();
const socket=new PGLiteSocketServer({db,host:"127.0.0.1",port:55439});
const base="http://127.0.0.1:3219";
let app;
try {
  for(const file of (await readdir("db/migrations")).filter(f=>f.endsWith(".sql")).sort())
    await db.exec(await readFile("db/migrations/"+file,"utf8"));
  await socket.start();
  app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--port","3219"],{
    env:{...process.env,DATABASE_URL:"postgres://postgres:postgres@127.0.0.1:55439/postgres",
      DATABASE_POOL_MAX:"1",BETTER_AUTH_SECRET:randomBytes(32).toString("hex"),
      BETTER_AUTH_URL:base,GEMINI_API_KEY:""},stdio:"pipe"
  });
  let logs="";
  app.stdout.on("data",d=>logs+=d);
  app.stderr.on("data",d=>logs+=d);
  let ready=false;
  for(let i=0;i<100;i++) {
    try { if((await fetch(base+"/api/health")).ok){ready=true;break;} } catch {}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(ready,"Server did not start: "+logs);
  function client() {
    const cookies=new Map();
    return async (path,method="GET",body,expected=200)=>{
      const res=await fetch(base+path,{method,headers:{origin:base,
        cookie:[...cookies].map(([k,v])=>k+"="+v).join("; "),
        ...(body===undefined || body instanceof FormData?{}:{"content-type":"application/json"})},
        body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body)});
      for(const cookie of res.headers.getSetCookie()) {
        const pair=cookie.split(";")[0], split=pair.indexOf("=");
        cookies.set(pair.slice(0,split),pair.slice(split+1));
      }
      const data=await res.json();
      assert.equal(res.status,expected,path+" returned "+res.status+": "+JSON.stringify(data)+"\n"+logs);
      return data;
    };
  }
  const a=client(), b=client(), guest=client();
  await guest("/api/sessions","GET",undefined,401);
  await a("/api/auth/sign-up/email","POST",{name:"Test A",email:"a@example.test",password:"test-password-123"});
  await b("/api/auth/sign-up/email","POST",{name:"Test B",email:"b@example.test",password:"test-password-456"});
  await a("/api/profile","PATCH",{name:"Test A",preferredRole:"Developer",experienceLevel:"Junior",careerGoals:"Practice"});
  assert.equal((await a("/api/profile")).preferredRole,"Developer");
  assert.deepEqual(await a("/api/sessions"),[]);
  const config={role:"Software Developer",level:"Fresher",type:"Technical",difficulty:"Easy",count:3};
  await guest("/api/interviews/generate","POST",{...config,count:5},400);
  await a("/api/sessions","POST",{...config,count:10},400);
  const stranger=client();
  const free=await guest("/api/interviews/generate","POST",config);
  assert.equal(free.questions.length,3);
  await stranger("/api/interviews/evaluate","POST",{sessionId:free.id,position:0,answer:"Not mine."},404);
  await guest("/api/interviews/evaluate","POST",{sessionId:free.id,position:1,answer:"Out of order."},409);
  for(let i=0;i<3;i++) {
    const input={sessionId:free.id,position:i,answer:"Define requirements, compare alternatives and test the outcome."};
    const feedback=await guest("/api/interviews/evaluate","POST",input);
    assert.ok(feedback.strengths.length && feedback.suggestions.length);
    if(i===0) assert.deepEqual(await guest("/api/interviews/evaluate","POST",input),feedback);
  }
  await guest("/api/interviews/evaluate","POST",{sessionId:free.id,position:3,answer:"Extra."},400);
  await guest("/api/interviews/generate","POST",config);
  await guest("/api/interviews/generate","POST",config);
  await guest("/api/interviews/generate","POST",config,429);
  let s=await a("/api/sessions","POST",config,201);
  assert.equal((await a("/api/sessions?status=in_progress")).length,1);
  await b("/api/sessions/"+s.id+"/answers","POST",{position:0,answer:"Not mine."},404);
  await b("/api/sessions/"+s.id,"GET",undefined,404);
  await b("/api/sessions/"+s.id,"DELETE",undefined,404);
  await a("/api/sessions/"+s.id+"/answers","POST",{position:0,answer:" "},400);
  for(let i=0;i<3;i++) {
    s=await a("/api/sessions/"+s.id+"/answers","POST",{position:i,answer:"I would define requirements, compare alternatives and test the outcome."});
    assert.equal(s.evaluations.length,i+1);
    if(i===0) {
      const retry=await a("/api/sessions/"+s.id+"/answers","POST",{position:i,answer:"I would define requirements, compare alternatives and test the outcome."});
      assert.equal(retry.evaluations.length,1);
    }
  }
  assert.deepEqual(await a("/api/sessions?status=in_progress"),[]);
  assert.equal((await a("/api/sessions/"+s.id+"/results")).id,s.id);
  assert.equal((await a("/api/sessions")).length,1);
  assert.equal((await a("/api/analytics/overview")).total,1);
  assert.ok((await a("/api/analytics/topics")).length>0);
  assert.ok((await a("/api/recommendations")).length>0);
  assert.equal((await b("/api/analytics/overview")).total,0);
  await a("/api/sessions/"+s.id,"DELETE");
  assert.deepEqual(await a("/api/sessions"),[]);
  const form=new FormData();
  form.append("file",new Blob(["Software Engineer\nBuilt Python services and developed SQL projects.\nBachelor degree in Computing."],{type:"text/plain"}),"resume.txt");
  const resume=await a("/api/resumes","POST",form,201);
  assert.ok(resume.details.skills.includes("Python"));
  const stream="BT /F1 12 Tf 40 740 Td (Python developer built SQL services.) Tj ET";
  const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"];
  let pdf="%PDF-1.4\n";const offsets=[];
  objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  const xref=Buffer.byteLength(pdf);
  pdf+="xref\n0 6\n0000000000 65535 f \n"+offsets.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
  const pdfForm=new FormData();pdfForm.append("file",new Blob([pdf],{type:"application/pdf"}),"resume.pdf");
  const pdfResume=await a("/api/resumes","POST",pdfForm,201);
  assert.ok(pdfResume.details.skills.includes("Python"));
  await a("/api/resumes/"+pdfResume.id,"DELETE");
  await b("/api/resumes/"+resume.id,"DELETE",undefined,404);
  const job=await a("/api/job-descriptions","POST",{title:"Backend Developer",description:"Design Python services and maintain SQL databases for production systems."},201);
  await b("/api/sessions","POST",{...config,resumeId:resume.id},404);
  s=await a("/api/sessions","POST",{...config,type:"Coding",resumeId:resume.id,jobDescriptionId:job.id,adaptive:true},201);
  s=await a("/api/sessions/"+s.id+"/answers","POST",{position:0,answer:"Use a hash map and check each value.",
    transcript:{transcript:"Use a hash map.",durationSeconds:12}});
  s=await a("/api/sessions/"+s.id+"/follow-up","POST",{position:1,kind:"follow_up"});
  assert.equal(s.prepared[0].kind,"follow_up");
  s=await a("/api/sessions/"+s.id+"/answers","POST",{position:1,answer:"A concrete example uses a map."});
  s=await a("/api/sessions/"+s.id+"/follow-up","POST",{position:2,kind:"adaptive"});
  assert.equal(s.prepared[1].kind,"adaptive");
  s=await a("/api/sessions/"+s.id+"/answers","POST",{position:2,answer:"Check edge cases and complexity."});
  assert.equal((await a("/api/reports/"+s.id)).score>0,true);
  await b("/api/reports/"+s.id,"GET",undefined,404);
  const plan=await a("/api/learning-plans","POST",undefined,201);
  assert.equal(plan.plan.days.length,5);
  assert.equal((await a("/api/learning-plans/"+plan.id,"PATCH",{day:1,done:true})).plan.days[0].done,true);
  await a("/api/learning-plans/"+plan.id,"DELETE");
  await a("/api/resumes/"+resume.id,"DELETE");
  await a("/api/job-descriptions/"+job.id,"DELETE");
  await a("/api/sessions/"+s.id,"DELETE");
  await a("/api/auth/sign-out","POST",{});
  await a("/api/profile","GET",undefined,401);
  await a("/api/auth/sign-in/email","POST",{email:"a@example.test",password:"test-password-123"});
  assert.equal((await a("/api/profile")).name,"Test A");
  app.kill();
  await new Promise(r=>app.once("exit",r));
  app=spawn(process.execPath,["--require","./scripts/mock-gemini.cjs","node_modules/next/dist/bin/next","start","--port","3219"],{
    env:{...process.env,DATABASE_URL:"postgres://postgres:postgres@127.0.0.1:55439/postgres",
      DATABASE_POOL_MAX:"1",BETTER_AUTH_SECRET:randomBytes(32).toString("hex"),
      BETTER_AUTH_URL:base,GEMINI_API_KEY:"mock-key",AI_DAILY_CALL_LIMIT:"4"},stdio:"pipe"
  });
  app.stdout.on("data",d=>logs+=d);
  app.stderr.on("data",d=>logs+=d);
  ready=false;
  for(let i=0;i<100;i++) {
    try { if((await fetch(base+"/api/health")).ok){ready=true;break;} } catch {}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(ready,"AI test server did not start: "+logs);
  const live=client();
  const aiSession=await live("/api/interviews/generate","POST",config);
  assert.equal(aiSession.mode,"ai");
  assert.equal(aiSession.questions.length,3);
  for(let position=0;position<3;position++) {
    const feedback=await live("/api/interviews/evaluate","POST",{sessionId:aiSession.id,position,answer:"A concrete answer."});
    assert.equal(feedback.strengths[0],"Clear approach");
  }
  const blocked=await live("/api/interviews/generate","POST",config,429);
  assert.match(blocked.error,/daily capacity/);
  console.log("Account, profile, isolation, persistence, analytics, deletion and login integration passed.");
  console.log("Mocked Gemini free interview and global AI cap integration passed.");
} finally {
  if(app) { app.kill(); await new Promise(r=>app.once("exit",r)); }
  await socket.stop();
  await db.close();
}
