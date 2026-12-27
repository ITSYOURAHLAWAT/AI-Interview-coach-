import { average, type Session, type Config } from "./domain";
export type TopicStat={topic:string;average:number;count:number;trend:number[]};
export function analytics(sessions:Session[]) {
  const completed=sessions.filter(s=>s.evaluations.length===s.questions.length && s.questions.length>0)
    .sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const progression=completed.map(s=>({id:s.id,date:s.createdAt,score:average(s.evaluations.map(e=>e.score))}));
  const buckets=new Map<string,number[]>();
  const weaknesses=new Map<string,number>();
  for(const s of completed) s.questions.forEach((q,i)=>{
    const e=s.evaluations[i];
    if(!e) return;
    buckets.set(q.topic,[...(buckets.get(q.topic)??[]),e.score]);
    e.weaknesses.forEach(w=>{
      const key=w.trim();
      if(key) weaknesses.set(key,(weaknesses.get(key)??0)+1);
    });
  });
  const topics:TopicStat[]=[...buckets].map(([topic,scores])=>({topic,average:average(scores),count:scores.length,trend:scores}))
    .sort((a,b)=>a.average-b.average || b.count-a.count || a.topic.localeCompare(b.topic));
  return {
    total:completed.length,average:average(progression.map(p=>p.score)),
    best:progression.length?Math.max(...progression.map(p=>p.score)):0,
    progression,topics,strongest:topics.length?[...topics].sort((a,b)=>b.average-a.average)[0]:null,
    weakest:topics[0]??null,recommendations:topics.slice(0,3),
    recurring:[...weaknesses].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]).slice(0,4)
  };
}
export function practiceRecommendations(sessions:Session[]) {
  const stats=analytics(sessions);
  const recent=[...sessions].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  return stats.recommendations.flatMap(t=>{
    const source=recent.find(s=>s.questions.some(q=>q.topic===t.topic));
    if(!source) return [];
    const difficulty:Config["difficulty"]=t.count<3?"Medium":t.average<55?"Easy":t.average>=85?"Hard":"Medium";
    return [{...t,confidence:t.count<3?"limited" as const:"developing" as const,
      config:{...source.config,difficulty},
      suggestion:"Practice "+t.topic+" and review the feedback after each answer."}];
  });
}
export function filterHistory(sessions:Session[],role:string,difficulty:string,days:string,now=Date.now()) {
  return sessions.filter(s=>
    s.config.role.toLowerCase().includes(role.trim().toLowerCase()) &&
    (!difficulty || s.config.difficulty===difficulty) &&
    (!days || now-new Date(s.createdAt).getTime()<=Number(days)*86400000)
  );
}
