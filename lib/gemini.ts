import { z } from "zod";
import { reserveAiCall } from "./usage";
type Part={text:string}|{inlineData:{mimeType:string;data:string}};
type Candidate={content?:{parts?:{text?:string;thought?:boolean;inlineData?:{mimeType:string;data:string}}[]}};
export const geminiEnabled=()=>Boolean(process.env.GEMINI_API_KEY?.trim());
export const geminiModel=()=>process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
async function generate(model:string,body:unknown):Promise<Candidate[]> {
  const key=process.env.GEMINI_API_KEY?.trim();
  if(!key) throw new Error("Gemini is not configured.");
  if(!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("Invalid Gemini model.");
  await reserveAiCall();
  const res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent",{
    method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
    body:JSON.stringify(body),signal:AbortSignal.timeout(90000),cache:"no-store"
  });
  if(!res.ok) throw new Error("Gemini request failed ("+res.status+").");
  const data=await res.json() as {candidates?:Candidate[]};
  if(!data.candidates?.length) throw new Error("Gemini returned no candidates.");
  return data.candidates;
}
function textOf(candidates:Candidate[]) {
  return candidates[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text??"").join("") || "";
}
export async function structured<T>(schema:z.ZodType<T>,system:string,input:string):Promise<T> {
  const jsonSchema=z.toJSONSchema(schema,{target:"draft-7"});
  delete jsonSchema.$schema;
  const result=await generate(geminiModel(),{
    systemInstruction:{parts:[{text:system}]},contents:[{role:"user",parts:[{text:input}]}],
    generationConfig:{responseMimeType:"application/json",responseJsonSchema:jsonSchema}
  });
  return schema.parse(JSON.parse(textOf(result)));
}
export async function transcribeWithGemini(file:File) {
  const mime=file.type.split(";")[0];
  const data=Buffer.from(await file.arrayBuffer()).toString("base64");
  const parts:Part[]=[{text:"Transcribe the spoken words verbatim. Return only the transcript."},
    {inlineData:{mimeType:mime==="audio/x-wav"?"audio/wav":mime,data}}];
  const text=textOf(await generate(geminiModel(),{contents:[{role:"user",parts}]})).trim();
  if(!text) throw new Error("No transcript returned.");
  return text;
}
export async function speakWithGemini(text:string) {
  const model=process.env.GEMINI_TTS_MODEL?.trim() || "gemini-3.8-flash-tts";
  const candidates=await generate(model,{contents:[{role:"user",parts:[{text}]}],
    generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{voice:"Kore"}}}});
  const part=candidates[0]?.content?.parts?.find(p=>p.inlineData)?.inlineData;
  if(!part?.data) throw new Error("No speech returned.");
  const bytes=Buffer.from(part.data,"base64");
  if(bytes.subarray(0,4).toString()==="RIFF") return bytes;
  // Gemini may return raw 24 kHz mono PCM. Wrap it for browser playback.
  if(!/audio\/(l16|pcm|x-pcm)/i.test(part.mimeType)) throw new Error("Unsupported speech format.");
  const header=Buffer.alloc(44);
  header.write("RIFF",0);header.writeUInt32LE(36+bytes.length,4);header.write("WAVEfmt ",8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(24000,24);header.writeUInt32LE(48000,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write("data",36);header.writeUInt32LE(bytes.length,40);
  return Buffer.concat([header,bytes]);
}
