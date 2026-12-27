import { PracticeError } from "./errors";
import { readLimited } from "./body";
export async function boundedForm(request:Request,max:number) {
  const body=await readLimited(request,max);
  try {
    return await new Response(new Blob([body as BlobPart]),{headers:{"content-type":request.headers.get("content-type")||""}}).formData();
  } catch { throw new PracticeError(400,"Invalid upload."); }
}
function validateDocx(buffer:Buffer) {
  // Check the ZIP directory before decompression to limit expansion.
  let end=-1;
  for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--)
    if(buffer.readUInt32LE(i)===0x06054b50) { end=i;break; }
  if(end<0) throw new Error("Invalid ZIP.");
  const entries=buffer.readUInt16LE(end+10);
  let offset=buffer.readUInt32LE(end+16),total=0;
  if(entries>500) throw new Error("Too many entries.");
  for(let i=0;i<entries;i++) {
    if(offset+46>buffer.length || buffer.readUInt32LE(offset)!==0x02014b50) throw new Error("Invalid ZIP directory.");
    total+=buffer.readUInt32LE(offset+24);
    if(total>20_000_000) throw new Error("Document expands beyond the limit.");
    offset+=46+buffer.readUInt16LE(offset+28)+buffer.readUInt16LE(offset+30)+buffer.readUInt16LE(offset+32);
  }
}
export async function extractResume(file:File) {
  if(file.size>4_000_000) throw new PracticeError(413,"Resume must be under 4 MB.");
  const buffer=Buffer.from(await file.arrayBuffer());
  const ext=file.name.split(".").pop()?.toLowerCase();
  let text:string;
  try {
    if(ext==="pdf" && buffer.subarray(0,5).toString()==="%PDF-") {
      const {PDFParse}=await import("pdf-parse");
      const parser=new PDFParse({data:buffer});
      try {
        const result=await parser.getText({first:30});
        if(result.total>30) throw new PracticeError(400,"PDF resumes must be 30 pages or fewer.");
        text=result.text;
      } finally { await parser.destroy(); }
    } else if(ext==="docx" && buffer.subarray(0,2).toString()==="PK") {
      validateDocx(buffer);
      const mammoth=await import("mammoth");
      text=(await mammoth.extractRawText({buffer})).value;
    } else if(ext==="txt" && !buffer.includes(0)) {
      text=new TextDecoder("utf-8",{fatal:true}).decode(buffer);
    } else throw new Error("Unsupported file.");
  } catch(error) {
    if(error instanceof PracticeError) throw error;
    throw new PracticeError(400,"Could not read this file. Use a text-based PDF, DOCX or UTF-8 TXT file.");
  }
  text=text.trim();
  if(text.length<20) throw new PracticeError(400,"The document contains too little readable text. Scanned PDFs require OCR first.");
  if(text.length>20000) throw new PracticeError(400,"Extracted resume text exceeds 20,000 characters.");
  return text;
}
