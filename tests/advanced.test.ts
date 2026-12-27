import test from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import { extractResume, boundedForm } from "../lib/uploads";
import { localDetails, generatePlan } from "../lib/advanced-ai";
import { demoQuestions } from "../lib/demo";
import type { Config, Session } from "../lib/domain";
import { demoFeedback } from "../lib/demo";
const config:Config={role:"Developer",level:"Junior",type:"Coding",difficulty:"Medium",count:3};
function pdf() {
  const stream="BT /F1 12 Tf 40 740 Td (Python developer built SQL services.) Tj ET";
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length "+Buffer.byteLength(stream)+" >>\nstream\n"+stream+"\nendstream"
  ];
  let out="%PDF-1.4\n";const offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(out));out+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  const start=Buffer.byteLength(out);
  out+="xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("");
  out+="trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF";
  return Buffer.from(out);
}
function zip(files:Record<string,string>) {
  const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
  for(const [name,value] of Object.entries(files)) {
    const n=Buffer.from(name),data=Buffer.from(value),crc=crc32(data);
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);
    h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);
    c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);
    c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
    local.push(h,n,data);central.push(c,n);offset+=h.length+n.length+data.length;
  }
  const dir=Buffer.concat(central),end=Buffer.alloc(22),count=Object.keys(files).length;
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);
  end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,dir,end]);
}
test("resume extraction supports text, PDF and DOCX",async()=>{
  const text="Python developer built SQL services.";
  assert.match(await extractResume(new File([text],"resume.txt")),/Python/);
  assert.match(await extractResume(new File([pdf()],"resume.pdf")),/Python/);
  const docx=zip({
    "[Content_Types].xml":'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "_rels/.rels":'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/document.xml":'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+text+'</w:t></w:r></w:p></w:body></w:document>'
  });
  assert.match(await extractResume(new File([new Uint8Array(docx)],"resume.docx")),/Python/);
  await assert.rejects(()=>extractResume(new File(["invalid"],"bad.docx")));
  assert.ok(localDetails(text).skills.includes("Python"));
});
test("bounded uploads reject oversized bodies",async()=>{
  await assert.rejects(()=>boundedForm(new Request("http://localhost",{method:"POST",body:"12345"}),4));
});
test("demo learning plan has measurable goals and coding questions",async()=>{
  const key=process.env.GEMINI_API_KEY;delete process.env.GEMINI_API_KEY;
  try {
    const questions=demoQuestions(config);
    const session:Session={id:"test",createdAt:new Date().toISOString(),config,questions,mode:"demo",
      answers:questions.map(()=> "Use a hash map."),evaluations:questions.map(q=>({
        ...demoFeedback("Use a hash map.",q),score:50,rubricVersion:"technical-v1",model:"demo"}))};
    const plan=await generatePlan([session]);
    assert.equal(plan.days.length,5);
    assert.ok(plan.days.every(d=>d.goal && !d.done));
  } finally { if(key!==undefined) process.env.GEMINI_API_KEY=key; }
});
