"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { SourceDetails, LearningPlan } from "@/lib/advanced-domain";
export type Source={id:string;title:string;details:SourceDetails;createdAt:string};
type Plan={id:string;plan:LearningPlan;createdAt:string};
export function AdvancedWorkspace({signedIn,onAccount}:{signedIn:boolean;onAccount:()=>void}) {
  const [resumes,setResumes]=useState<Source[]>([]);
  const [jobs,setJobs]=useState<Source[]>([]);
  const [plans,setPlans]=useState<Plan[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [consent,setConsent]=useState(false);
  async function load() {
    const [r,j,p]=await Promise.all([api<Source[]>("/api/resumes"),api<Source[]>("/api/job-descriptions"),api<Plan[]>("/api/learning-plans")]);
    setResumes(r);setJobs(j);setPlans(p);
  }
  useEffect(()=>{if(signedIn) void load().catch(e=>setError(e.message));},[signedIn]);
  async function run(fn:()=>Promise<void>) {
    setBusy(true);setError("");
    try { await fn(); } catch(e) {setError(e instanceof Error?e.message:"Request failed.");}
    finally {setBusy(false);}
  }
  function upload(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();const form=e.currentTarget;const data=new FormData(form);data.set("consent",String(consent));
    void run(async()=>{
      const res=await fetch("/api/resumes",{method:"POST",body:data});
      const json=await res.json();if(!res.ok) throw new Error(json.error||"Upload failed.");
      form.reset();await load();
    });
  }
  function job(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();const form=e.currentTarget;const data=new FormData(form);
    void run(async()=>{
      await api("/api/job-descriptions","POST",{title:data.get("title"),description:data.get("description"),consent});
      form.reset();await load();
    });
  }
  function remove(path:string,id:string) {
    if(!window.confirm("Delete this saved item?")) return;
    void run(async()=>{await api(path+"/"+id,"DELETE");await load();});
  }
  if(!signedIn) return <><div className="page-title"><div className="eyebrow">ADVANCED PRACTICE</div><h1>Personalized workspace</h1>
    <p>Sign in to save resumes, job descriptions and learning plans.</p></div><button className="primary" onClick={onAccount}>Open account</button></>;
  return <>
    <div className="page-title"><div className="eyebrow">ADVANCED PRACTICE</div><h1>Personalized workspace</h1>
      <p>Manage interview sources and learning plans.</p></div>
    {error && <div className="alert" role="alert">{error}</div>}
    <div className="notice"><label className="check-label"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
      Allow document text to be sent to Gemini for structured analysis when AI is configured.</label>
      <p>Without consent, extraction uses local rules. Only extracted text and details are stored.</p></div>
    <div className="advanced-grid">
      <section className="panel form-panel"><h2>Resumes</h2>
        <form onSubmit={upload}><label>PDF, DOCX or TXT (up to 4 MB)<input name="file" type="file" accept=".pdf,.docx,.txt" required/></label>
          <button className="primary" disabled={busy}>Upload resume</button></form>
        <SourceList items={resumes} onDelete={id=>remove("/api/resumes",id)} disabled={busy}/>
      </section>
      <section className="panel form-panel"><h2>Job descriptions</h2>
        <form onSubmit={job}><label>Job title<input name="title" required minLength={2} maxLength={120}/></label>
          <label>Description<textarea name="description" rows={5} required minLength={30} maxLength={20000}/></label>
          <button className="primary" disabled={busy}>Save description</button></form>
        <SourceList items={jobs} onDelete={id=>remove("/api/job-descriptions",id)} disabled={busy}/>
      </section>
    </div>
    <section className="section"><div className="section-heading"><div><div className="eyebrow">LEARNING</div><h2>Learning plans</h2>
      <p>Generate a five-day plan from completed interviews. When AI is configured, practice statistics and recurring feedback are sent to Gemini.</p></div>
      <button className="primary" disabled={busy} onClick={()=>void run(async()=>{await api("/api/learning-plans","POST");await load();})}>Generate plan</button></div>
      {!plans.length && <div className="empty">No learning plans yet.</div>}
      {plans.map(p=><div className="panel plan-card" key={p.id}><h3>{p.plan.title}</h3>
        {p.plan.days.map(d=><label className="plan-day" key={d.day}><input type="checkbox" checked={d.done} disabled={busy}
          onChange={e=>{const done=e.target.checked;void run(async()=>{await api("/api/learning-plans/"+p.id,"PATCH",{day:d.day,done});await load();});}}/>
          <span><b>Day {d.day} · {d.topic}</b><small>{d.activity}</small><small>Goal · {d.goal}</small></span></label>)}
        <button className="text-btn" disabled={busy} onClick={()=>remove("/api/learning-plans",p.id)}>Delete plan</button>
      </div>)}
    </section>
  </>;
}
function SourceList({items,onDelete,disabled}:{items:Source[];onDelete:(id:string)=>void;disabled:boolean}) {
  return <div className="source-list">{items.map(s=><div key={s.id}><details><summary>{s.title}</summary>
    {Object.entries(s.details).filter(([,v])=>v.length).map(([k,v])=><p key={k}><b>{k}</b> · {v.join(", ")}</p>)}
    </details><button className="text-btn" disabled={disabled} onClick={()=>onDelete(s.id)}>Delete</button></div>)}</div>;
}
