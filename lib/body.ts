import { PracticeError } from "./errors";
export async function readLimited(request:Request,max:number) {
  if(Number(request.headers.get("content-length")||0)>max) throw new PracticeError(413,"Request is too large.");
  const reader=request.body?.getReader();
  if(!reader) return new Uint8Array();
  const chunks:Uint8Array[]=[];let size=0;
  for(;;) {
    const {done,value}=await reader.read();
    if(done) break;
    size+=value.byteLength;
    if(size>max) { await reader.cancel();throw new PracticeError(413,"Request is too large."); }
    chunks.push(value);
  }
  const body=new Uint8Array(size);let offset=0;
  for(const chunk of chunks) {body.set(chunk,offset);offset+=chunk.length;}
  return body;
}
export async function readJson(request:Request):Promise<unknown> {
  const body=await readLimited(request,128000);
  try {return JSON.parse(new TextDecoder().decode(body));} catch {return null;}
}
