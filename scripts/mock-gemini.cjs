// Used only by the isolated integration test process.
const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,init)=>{
  if(!String(input).startsWith("https://generativelanguage.googleapis.com/")) return originalFetch(input,init);
  const body=JSON.parse(init.body);
  const instruction=body.systemInstruction?.parts?.[0]?.text || "";
  const result=instruction.includes("Generate distinct")
    ? {questions:Array.from({length:3},(_,i)=>({text:"Interview question "+(i+1)+"?",topic:"Topic "+i,
      expectedPoints:["Explain the approach","Give an example"]}))}
    : {criteria:{accuracy:80,clarity:75,depth:70,structure:85},strengths:["Clear approach"],
      weaknesses:["Add evidence"],suggestions:["Include a concrete example"],suggestedPoints:["Explain the approach"]};
  return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(result)}]}}]});
};
