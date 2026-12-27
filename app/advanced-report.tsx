"use client";
import { useState } from "react";
import { api } from "@/lib/client-api";
type Highlight={position:number;topic:string;score:number;suggestions:string[]};
type Report={score:number;strongest:Highlight;needsPractice:Highlight;progression:{date:string;score:number}[];
  recurring:[string,number][];recommendations:{topic:string;count:number;suggestion:string}[]};
export function AdvancedReport({id}:{id:string}) {
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function load() {
    setBusy(true);setError("");
    try {setReport(await api<Report>("/api/reports/"+id));}
    catch(e) {setError(e instanceof Error?e.message:"Could not load report.");}
    finally {setBusy(false);}
  }
  return <section className="panel report-overview"><h2>Advanced report</h2>
    {!report?<button className="text-btn" disabled={busy} onClick={()=>void load()}>Load performance report</button>:<>
      <p>Strongest response · {report.strongest.topic} · {report.strongest.score}/100</p>
      <p>Needs practice · {report.needsPractice.topic} · {report.needsPractice.score}/100</p>
      <h4>Next steps</h4><ul className="detail-list">{report.needsPractice.suggestions.map((s,i)=><li key={i}>{s}</li>)}</ul>
      <h4>Score progression</h4><p>{report.progression.map(p=>p.score).join(" → ")}</p>
      {report.recurring.length>0 && <><h4>Recurring feedback</h4><ul className="detail-list">{report.recurring.map(([s,n])=><li key={s}>{s} ({n})</li>)}</ul></>}
      <h4>Recommended topics</h4><div className="topics">{report.recommendations.map(r=><span className="topic" key={r.topic}>{r.topic} · {r.count} attempts</span>)}</div>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
