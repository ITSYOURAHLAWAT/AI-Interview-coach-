"use client";
import { analytics, practiceRecommendations } from "@/lib/analytics";
import type { Config, Session } from "@/lib/domain";
import { Icon } from "./icons";
export function AnalyticsPanel({sessions,signedIn,onPractice}:{sessions:Session[];signedIn:boolean;onPractice:(c:Config)=>void}) {
  const a=analytics(sessions);
  const recommendations=practiceRecommendations(sessions);
  const points=a.progression.map((p,i)=>({x:a.progression.length===1?300:36+i*528/(a.progression.length-1),y:150-p.score*1.2,...p}));
  return <section className="section analytics">
    <div className="section-heading"><div><div className="eyebrow">PERFORMANCE</div><h2>Practice insights</h2><p>Based on your completed interviews {signedIn?"in your account":"in this browser"}.</p></div></div>
    <div className="stat-grid">{[["Completed interviews",a.total],["Average score",a.total?a.average+" / 100":"—"],["Best score",a.total?a.best+" / 100":"—"]].map(([label,value])=><div className="panel stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {!a.total ? <div className="empty insight-empty"><span className="empty-icon"><Icon name="chart"/></span><div><h3>Insights will appear here</h3><p>Complete an interview to build your score progression and topic averages.</p></div></div> :
    <div className="insight-grid">
      <div className="panel"><h3>Score progression</h3><p>Practice estimates by interview</p>
        <svg className="chart-svg" viewBox="0 0 600 180" role="img" aria-label={"Score progression: "+a.progression.map(p=>p.score).join(", ")}>
          {[0,25,50,75,100].map(n=><g key={n}><line x1="35" x2="565" y1={150-n*1.2} y2={150-n*1.2} stroke="#e2e7ef"/><text x="27" y={154-n*1.2} textAnchor="end" fill="#667389" fontSize="11">{n}</text></g>)}
          <polyline points={points.map(p=>p.x+","+p.y).join(" ")} fill="none" stroke="#6554db" strokeWidth="3"/>
          {points.map(p=><circle key={p.id} cx={p.x} cy={p.y} r="4" fill="#6554db"><title>{new Date(p.date).toLocaleDateString()}: {p.score}</title></circle>)}
        </svg>
        <div className="chart-dates"><span>{new Date(a.progression[0].date).toLocaleDateString()}</span><span>{new Date(a.progression[a.progression.length-1].date).toLocaleDateString()}</span></div>
      </div>
      <div className="panel"><h3>Topic performance</h3><p>Average score per question</p>
        <div className="topic-stats">{a.topics.map(t=><div key={t.topic}><div><span>{t.topic}</span><b>{t.average}</b></div><div className="track"><i style={{width:t.average+"%"}}/></div></div>)}</div>
      </div>
      <div className="panel"><h3>Practice recommendations</h3><p>Prioritize topics with lower average scores.</p>
        <div className="topics">{a.recommendations.map(t=><span className="topic" key={t.topic}>{t.topic} · {t.average} ({t.count} {t.count===1?"attempt":"attempts"})</span>)}</div>
        {a.recommendations.some(t=>t.count<3) && <p>Suggestions with fewer than three attempts have limited evidence.</p>}
        {recommendations[0] && <button className="text-btn" onClick={()=>onPractice(recommendations[0].config)}>
          Configure {recommendations[0].config.difficulty} {recommendations[0].config.type} practice <Icon name="arrow"/></button>}
        {a.recurring.length>0 && <><h4>Recurring feedback</h4><ul className="detail-list">{a.recurring.map(([w,n])=><li key={w}>{w} ({n})</li>)}</ul></>}
      </div>
      <div className="panel"><h3>Topic highlights</h3><p>Based on your saved question scores.</p><div className="highlight"><span>Strongest</span><b>{a.strongest?.topic} · {a.strongest?.average}</b></div><div className="highlight"><span>Needs practice</span><b>{a.weakest?.topic} · {a.weakest?.average}</b></div></div>
    </div>}
  </section>;
}
