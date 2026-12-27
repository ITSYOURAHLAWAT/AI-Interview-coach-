"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { Config } from "@/lib/domain";
import type { Source } from "./advanced-workspace";
export function AdvancedSetup({config,onChange,ai,onManage}:{config:Config;onChange:(c:Config)=>void;ai:boolean;onManage:()=>void}) {
  const [resumes,setResumes]=useState<Source[]>([]);
  const [jobs,setJobs]=useState<Source[]>([]);
  const [error,setError]=useState("");
  useEffect(()=>{
    void Promise.all([api<Source[]>("/api/resumes"),api<Source[]>("/api/job-descriptions")])
      .then(([r,j])=>{
        setResumes(r);setJobs(j);
        if((config.resumeId && !r.some(s=>s.id===config.resumeId)) ||
          (config.jobDescriptionId && !j.some(s=>s.id===config.jobDescriptionId)))
          onChange({...config,resumeId:r.some(s=>s.id===config.resumeId)?config.resumeId:undefined,
            jobDescriptionId:j.some(s=>s.id===config.jobDescriptionId)?config.jobDescriptionId:undefined,allowAIContext:false});
      }).catch(()=>setError("Could not load saved sources."));
  },[]);
  return <div className="advanced-setup"><h3>Personalization</h3>
    <div className="form-grid">
      <label>Resume<select value={config.resumeId??""} onChange={e=>onChange({...config,resumeId:e.target.value||undefined,allowAIContext:false})}>
        <option value="">No resume</option>{resumes.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <label>Job description<select value={config.jobDescriptionId??""} onChange={e=>onChange({...config,jobDescriptionId:e.target.value||undefined,allowAIContext:false})}>
        <option value="">No job description</option>{jobs.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
    </div>
    <button type="button" className="text-btn" onClick={onManage}>Manage sources and plans</button>
    <label className="check-label"><input type="checkbox" checked={!!config.adaptive} onChange={e=>onChange({...config,adaptive:e.target.checked})}/>
      Adapt upcoming questions to my answers</label>
    {ai && (config.resumeId || config.jobDescriptionId) && <label className="check-label"><input type="checkbox" required checked={!!config.allowAIContext}
      onChange={e=>onChange({...config,allowAIContext:e.target.checked})}/> Allow selected documents to be sent to Gemini for question generation</label>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
