import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { structured, transcribeWithGemini, speakWithGemini } from "../lib/gemini";
test("Gemini requests validate JSON and handle audio without exposing the key",async()=>{
  const originalFetch=globalThis.fetch;
  const originalKey=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY="test-key";
  const requests:{url:string;body:Record<string,unknown>}[]=[];
  globalThis.fetch=async (url,init)=>{
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"),"test-key");
    const body=JSON.parse(String(init?.body)) as Record<string,unknown>;
    requests.push({url:String(url),body});
    const parts=requests.length===1?[{text:'{"score":72}'}]:
      requests.length===2?[{text:"A spoken answer."}]:
      [{inlineData:{mimeType:"audio/L16;rate=24000",data:Buffer.from([0,0,1,0]).toString("base64")}}];
    return Response.json({candidates:[{content:{parts}}]});
  };
  try {
    assert.deepEqual(await structured(z.object({score:z.number()}),"Evaluate","Answer"),{score:72});
    assert.equal(await transcribeWithGemini(new File(["audio"],"answer.webm",{type:"audio/webm"})),"A spoken answer.");
    const wav=await speakWithGemini("A question?");
    assert.equal(wav.subarray(0,4).toString(),"RIFF");
    assert.ok(requests.every(r=>r.url.startsWith("https://generativelanguage.googleapis.com/v1beta/models/")));
    assert.ok(!requests.some(r=>r.url.includes("test-key")));
  } finally {
    globalThis.fetch=originalFetch;
    if(originalKey===undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY=originalKey;
  }
});
