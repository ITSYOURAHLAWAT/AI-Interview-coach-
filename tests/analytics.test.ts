import test from "node:test";
import assert from "node:assert/strict";
import { analytics, filterHistory } from "../lib/analytics";
import { demoQuestions, demoFeedback } from "../lib/demo";
import { sessionSchema, weightedScore, type Session, type Config } from "../lib/domain";
const config:Config={role:"Developer",level:"Junior",type:"Technical",difficulty:"Medium",count:3};
function sample(id:string,score:number,date:string):Session {
  const questions=demoQuestions(config);
  return {id,createdAt:date,config,questions,answers:questions.map(()=> "A sample answer."),
    evaluations:questions.map(q=>({...demoFeedback("A sample answer.",q),score,rubricVersion:"technical-v1",model:"demo-rules-v1"})),mode:"demo"};
}
test("analytics handles empty and incomplete sessions",()=>{
  assert.equal(analytics([]).total,0);
  const s=sample("a",50,"2026-01-01T00:00:00Z");
  s.evaluations.pop();
  assert.equal(analytics([s]).total,0);
});
test("analytics derives chronological progression and topic recommendations",()=>{
  const a=sample("a",40,"2026-01-01T00:00:00Z");
  const b=sample("b",80,"2026-02-01T00:00:00Z");
  const result=analytics([b,a]);
  assert.equal(result.total,2);
  assert.equal(result.average,60);
  assert.equal(result.best,80);
  assert.deepEqual(result.progression.map(p=>p.id),["a","b"]);
  assert.ok(result.topics.every(t=>t.average===60 && t.count===2));
  assert.equal(result.recommendations.length,3);
});
test("history filters by role difficulty and date",()=>{
  const a=sample("a",40,"2026-01-01T00:00:00Z");
  const b=sample("b",80,"2026-02-01T00:00:00Z");
  b.config={...config,role:"Data Engineer",difficulty:"Hard"};
  assert.deepEqual(filterHistory([a,b],"data","Hard","7",Date.parse("2026-02-03")).map(s=>s.id),["b"]);
  assert.equal(filterHistory([a,b],"","Easy","").length,0);
});
test("stored session validation rejects inconsistent data",()=>{
  const s=sample("a",60,"2026-01-01T00:00:00Z");
  assert.equal(sessionSchema.safeParse(s).success,true);
  s.answers.pop();
  assert.equal(sessionSchema.safeParse(s).success,false);
});
