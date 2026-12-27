import test from "node:test";
import assert from "node:assert/strict";
import { configSchema, weightedScore, average, questionSchema, validateGeneratedQuestions, type Config } from "../lib/domain";
import { demoQuestions, demoFeedback } from "../lib/demo";
const config={role:"Data Scientist",level:"Senior",type:"Technical",difficulty:"Hard",count:10} as const;
test("configuration rejects unsupported counts and blank roles",()=>{
  assert.equal(configSchema.safeParse(config).success,true);
  assert.equal(configSchema.safeParse({...config,count:4}).success,false);
  assert.equal(configSchema.safeParse({...config,role:" "}).success,false);
});
test("technical and behavioral scores use distinct weights",()=>{
  const c={accuracy:100,clarity:0,depth:0,structure:0};
  assert.equal(weightedScore(c,"Technical"),40);
  assert.equal(weightedScore(c,"Behavioral"),30);
  assert.equal(weightedScore({accuracy:100,clarity:100,depth:100,structure:100},"System Design"),100);
  assert.equal(average([50,75]),63);
  assert.equal(average([]),0);
});
test("demo produces unique valid questions for every format and count",()=>{
  for(const type of ["Technical","Behavioral","HR","System Design"] as const) {
    for(const count of [3,5,10] as const) {
      const questions=demoQuestions({...config,type,count});
      assert.equal(questions.length,count);
      assert.equal(new Set(questions.map(q=>q.text)).size,count);
      for(const q of questions) assert.equal(questionSchema.safeParse(q).success,true);
    }
  }
  assert.match(demoQuestions(config)[0].text,/Data Scientist/);
});
test("demo feedback remains within bounds and includes expected points",()=>{
  const q=demoQuestions(config)[0];
  const feedback=demoFeedback("Responsibilities and practical examples provide context.",q);
  for(const score of Object.values(feedback.criteria)) assert.ok(score>=0 && score<=100);
  assert.deepEqual(feedback.suggestedPoints,q.expectedPoints);
});
test("requested interview configurations produce valid demo questions",()=>{
  const cases:Partial<Config>[]=[
    {role:"Software Developer",difficulty:"Easy"},
    {role:"ML Engineer",difficulty:"Hard"},
    {level:"Fresher",type:"HR"},
    {level:"Senior",type:"System Design"}
  ];
  for(const overrides of cases) {
    const c={...config,...overrides,count:3 as const};
    assert.equal(configSchema.safeParse(c).success,true);
    assert.equal(validateGeneratedQuestions(demoQuestions(c),3).length,3);
  }
});
test("invalid, incomplete and duplicate AI questions are rejected",()=>{
  const q=demoQuestions({...config,count:3});
  assert.throws(()=>validateGeneratedQuestions(undefined,3));
  assert.throws(()=>validateGeneratedQuestions(q.slice(0,2),3));
  assert.throws(()=>validateGeneratedQuestions([q[0],q[0],q[2]],3));
  assert.throws(()=>validateGeneratedQuestions([q[0],q[1],{text:""}],3));
});
