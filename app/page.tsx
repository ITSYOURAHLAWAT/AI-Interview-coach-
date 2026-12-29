"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icons";
import { type Config, type Session, type Evaluation, average, sessionSchema } from "@/lib/domain";
import { loadHistory, saveSession, deleteLocalSession } from "@/lib/storage";
import { filterHistory, analytics } from "@/lib/analytics";
import { AnalyticsPanel } from "./analytics-panel";
import { AccountPanel } from "./account-panel";
import { api, type Profile } from "@/lib/client-api";
import { AdvancedWorkspace } from "./advanced-workspace";
import { AdvancedSetup } from "./advanced-setup";
import { VoiceControls, type Transcript } from "./voice-controls";
import { AdvancedReport } from "./advanced-report";

type View = "home" | "setup" | "session" | "results" | "history" | "analytics" | "account" | "advanced";
const initial:Config={role:"Software Engineer",level:"Junior",type:"Technical",difficulty:"Medium",count:3};
const categories=[
  {name:"Technical",icon:"code",desc:"Explore core concepts, problem solving and practical skills.",color:"violet"},
  {name:"Behavioral",icon:"chat",desc:"Practice telling compelling stories about your experience.",color:"blue"},
  {name:"HR",icon:"people",desc:"Prepare for motivation, culture and career conversations.",color:"peach"},
  {name:"System Design",icon:"layers",desc:"Work through architecture, scale and trade-off questions.",color:"mint"},
  {name:"Coding",icon:"code",desc:"Explain algorithms, complexity and edge cases.",color:"blue"}
] as const;
async function post(path:string,body:unknown) {
  const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await res.json();
  if(!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}
function List({items}:{items:string[]}) { return <ul className="detail-list">{items.map((s,i)=><li key={i}>{s}</li>)}</ul>; }
function Feedback({evaluation:e,type}:{evaluation:Evaluation;type:Config["type"]}) {
  const behavioral=type==="Behavioral" || type==="HR";
  const labels:Record<string,string>=behavioral
    ? {accuracy:"Relevance",clarity:"Clarity",depth:"Evidence",structure:"Structure"}
    : {accuracy:"Accuracy",clarity:"Clarity",depth:"Depth",structure:"Structure"};
  return <div className="feedback">
    <div className="scoreline"><span>Practice estimate</span><strong>{e.score}<small> / 100</small></strong></div>
    <div className="criteria-grid">{Object.entries(e.criteria).map(([key,val])=><div key={key}><span>{labels[key] ?? key}</span><b>{val}</b><div className="track"><i style={{width:val+"%"}}/></div></div>)}</div>
    <div className="feedback-grid">{[["Strengths",e.strengths],["Areas to improve",e.weaknesses],["Next steps",e.suggestions],["Suggested answer points",e.suggestedPoints]].map(([title,items])=><section key={title as string}><h4>{title}</h4><List items={items as string[]}/></section>)}</div>
  </div>;
}
export default function Page() {
  const [view,setView]=useState<View>("home");
  const [config,setConfig]=useState<Config>(initial);
  const [session,setSession]=useState<Session|null>(null);
  const [history,setHistory]=useState<Session[]>([]);
  const [inProgress,setInProgress]=useState<Session[]>([]);
  const [index,setIndex]=useState(0);
  const [answer,setAnswer]=useState("");
  const [transcript,setTranscript]=useState<Transcript|undefined>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [mode,setMode]=useState<"demo"|"ai">("demo");
  const [ready,setReady]=useState(false);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [accounts,setAccounts]=useState(false);
  const [practiceConfigured,setPracticeConfigured]=useState(false);
  const [open,setOpen]=useState<number|null>(null);
  const [roleFilter,setRoleFilter]=useState("");
  const [difficultyFilter,setDifficultyFilter]=useState("");
  const [dateFilter,setDateFilter]=useState("");
  async function refreshAccount(configured:boolean):Promise<Profile|null> {
    if(configured) {
      const response=await fetch("/api/profile",{cache:"no-store"});
      if(response.ok) {
        const p=await response.json() as Profile;
        const [saved,drafts]=await Promise.all([
          api<Session[]>("/api/sessions"),api<Session[]>("/api/sessions?status=in_progress")
        ]);
        setProfile(p);setHistory(saved);setInProgress(drafts);
        return p;
      }
      if(response.status!==401) throw new Error("Account storage is unavailable. Please try again later.");
    }
    setProfile(null);
    setInProgress([]);
    const h=loadHistory();setHistory(h.sessions);
    if(h.error) setError("Saved history could not be read. Browser storage may be unavailable.");
    return null;
  }
  useEffect(()=>{
    void (async()=>{
    let owner:string|null=null;
    try {
      const health=await api<{mode:string;accounts:boolean;practiceConfigured:boolean}>("/api/health");
      setMode(health.mode==="ai"?"ai":"demo");setAccounts(health.accounts);
      setPracticeConfigured(health.practiceConfigured);
      owner=(await refreshAccount(health.accounts))?.id??null;
    } catch {
      setError("Account services could not be reached. Please refresh to try again.");
    }
    try {
      const raw=sessionStorage.getItem("coach-draft-v1");
      if(raw) {
        const d=JSON.parse(raw);
        const parsed=sessionSchema.safeParse(d.session);
        if((d.owner??null)===owner && parsed.success && Number.isInteger(d.index) && d.index>=0 && d.index<parsed.data.questions.length && (parsed.data.evaluations.length===d.index || parsed.data.evaluations.length===d.index+1)) {
          setSession(parsed.data); setIndex(d.index); setAnswer(typeof d.answer==="string"?d.answer:"");
          if(d.transcript && typeof d.transcript.transcript==="string") setTranscript(d.transcript);
          setView("session");
        }
      }
    } catch {}
    setReady(true);
    })();
  },[]);
  useEffect(()=>{
    if(!ready) return;
    try {
      if(view==="session" && session) sessionStorage.setItem("coach-draft-v1",JSON.stringify({session,index,answer,transcript,owner:profile?.id??null}));
      else if(view==="results") sessionStorage.removeItem("coach-draft-v1");
    } catch {}
  },[ready,view,session,index,answer,transcript,profile]);
  async function accountChanged() {
    const previous=profile?.id??null;
    const p=await refreshAccount(accounts);
    if(previous!==(p?.id??null)) {
      setSession(null);
      setConfig(initial);setTranscript(undefined);
      try { sessionStorage.removeItem("coach-draft-v1"); } catch {}
    }
  }
  function navigate(next:View) {
    setError(""); setOpen(null);
    if(next!=="session" && next!=="results") {
      try { sessionStorage.removeItem("coach-draft-v1"); } catch {}
    }
    setView(next);
  }
  function setup(type?:Config["type"]) {
    if(type) setConfig(c=>({...c,type}));
    navigate("setup");
  }
  async function start(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if(profile) {
        const s=await api<Session>("/api/sessions","POST",config);
        setInProgress(h=>[s,...h]);
        setSession(s);setIndex(0);setAnswer("");setTranscript(undefined);setView("session");
        return;
      }
      const s=await post("/api/interviews/generate",config) as Session;
      setSession(s); setIndex(0); setAnswer(""); setTranscript(undefined); setView("session");
    } catch(e) { setError(e instanceof Error?e.message:"Unable to start interview."); }
    finally { setBusy(false); }
  }
  async function submit(e:React.FormEvent) {
    e.preventDefault(); if(!session || !answer.trim() || busy) return;
    setBusy(true); setError("");
    try {
      let updated:Session;
      if(profile) {
        updated=await api<Session>("/api/sessions/"+session.id+"/answers","POST",{position:index,answer,transcript});
      } else {
        const evaluation=await post("/api/interviews/evaluate",{sessionId:session.id,position:index,answer});
        updated={...session,answers:[...session.answers,answer],evaluations:[...session.evaluations,evaluation as Evaluation]};
      }
      setSession(updated);
      if(profile) {
        setInProgress(h=>updated.evaluations.length===updated.questions.length
          ? h.filter(s=>s.id!==updated.id) : h.map(s=>s.id===updated.id?updated:s));
      }
      if(updated.evaluations.length===updated.questions.length) {
        if(profile || saveSession(updated)) setHistory(h=>[updated,...h.filter(s=>s.id!==updated.id)]);
        else setError("Results are available, but browser storage could not save this interview.");
      }
    } catch(e) { setError(e instanceof Error?e.message:"Unable to evaluate answer."); }
    finally { setBusy(false); }
  }
  function advance() {
    if(!session) return;
    if(index===session.questions.length-1) { setView("results"); setOpen(null); }
    else { setIndex(index+1); setAnswer(""); setTranscript(undefined); }
  }
  async function prepareNext(kind:"adaptive"|"follow_up") {
    if(!session || busy) return;
    setBusy(true);setError("");
    try {
      const updated=await api<Session>("/api/sessions/"+session.id+"/follow-up","POST",{position:index+1,kind});
      setSession(updated);setIndex(index+1);setAnswer("");setTranscript(undefined);
    } catch(e) { setError(e instanceof Error?e.message:"Could not prepare the next question."); }
    finally { setBusy(false); }
  }
  function nextQuestion() {
    if(session?.config.adaptive && index<session.questions.length-1 && !session.prepared?.some(p=>p.position===index+1))
      void prepareNext("adaptive");
    else advance();
  }
  function showResult(s:Session) { setSession(s); setOpen(null); setError(""); setView("results"); }
  async function resume(s:Session) {
    try {
      const latest=await api<Session>("/api/sessions/"+s.id);
      if(latest.evaluations.length===latest.questions.length) { showResult(latest);return; }
      setSession(latest);setIndex(latest.evaluations.length);setAnswer("");setTranscript(undefined);setError("");setView("session");
    } catch(e) { setError(e instanceof Error?e.message:"Unable to resume interview."); }
  }
  function repeat(s:Session) { setConfig({...s.config,count:3,allowAIContext:false}); navigate("setup"); }
  async function remove(s:Session) {
    if(!window.confirm("Delete this saved interview?")) return;
    if(profile) {
      try { await api("/api/sessions/"+s.id,"DELETE"); }
      catch(e) { setError(e instanceof Error?e.message:"Unable to delete interview.");return; }
    } else if(!deleteLocalSession(s.id)) { setError("The interview could not be deleted from browser storage."); return; }
    setHistory(h=>h.filter(x=>x.id!==s.id));setInProgress(h=>h.filter(x=>x.id!==s.id)); setError("");
  }
  const nav=[["home","grid","Overview"],["setup","play","Mock interview"],["history","history","Interview history"],["analytics","chart","Analytics"],["advanced","book","Advanced practice"]] as const;
  const stats=analytics(history);
  const filtered=filterHistory(history,roleFilter,difficultyFilter,dateFilter);
  const evaluated=!!session?.evaluations[index];
  return <div className="shell">
    <aside className="sidebar">
      <button className="brand" onClick={()=>navigate("home")} aria-label="Interview Coach home"><span className="brand-icon"><Icon name="spark"/></span><span>Interview<span className="brand-light">Coach</span><small>Practice workspace</small></span></button>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(([v,icon,label])=><button key={v} className={"nav-item "+((view===v || (v==="setup" && view==="session"))?"active":"")} onClick={()=>v==="setup"?setup():navigate(v)}><Icon name={icon}/><span>{label}</span></button>)}</nav>
      <button className="side-bottom" onClick={()=>navigate("account")}><span className="side-icon"><Icon name="people"/></span><span><b>{profile?.name??"Account"}</b><small>{profile?"Manage profile":"Sign in or register"}</small></span></button>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>{view==="home"?"Overview":view==="setup"?"Interview setup":view==="session"?"Interview session":view==="results"?"Results":view==="analytics"?"Analytics":view==="account"?"Account":view==="advanced"?"Advanced practice":"History"}</b></div>
        <span className="mode"><i/>{mode==="demo"?"Demo mode":"AI mode"}</span></header>
      <div className="content">
      {error && <div role="alert" className="alert">{error}</div>}
      {view==="home" && <>
        <section className="hero">
          <div className="hero-copy"><div className="eyebrow hero-tag"><Icon name="spark"/> INTERVIEW PRACTICE</div>
            <h1>Build confidence for<br/>your next interview.</h1>
            <p>Practice 3 interview questions for free and get actionable feedback on every answer.</p>
            <button className="primary light" onClick={()=>setup()}>Start free practice <Icon name="arrow"/></button>
          </div>
          <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/>
            <div className="art-card"><div className="art-header"><span/><span/><span/></div><div className="art-body"><div className="art-symbol"><Icon name="chat"/></div><div className="art-lines"><i/><i/><i/></div></div><div className="art-footer"><Icon name="check"/> Practice session</div></div>
            <div className="art-star"><Icon name="spark"/></div>
          </div>
        </section>
        <section className="section"><div className="section-heading"><div><div className="eyebrow">PERFORMANCE</div><h2>Practice summary</h2></div><button className="text-btn" onClick={()=>navigate("analytics")}>View analytics <Icon name="arrow"/></button></div>
          <div className="stat-grid">{[["Completed interviews",stats.total],["Average score",stats.total?stats.average+" / 100":"—"],["Best score",stats.total?stats.best+" / 100":"—"]].map(([label,value])=><div className="panel stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
        </section>
        <section className="section"><div className="section-heading"><div><div className="eyebrow">EXPLORE</div><h2>Interview categories</h2><p>Choose a practice format to get started.</p></div></div>
          <div className="category-grid">{categories.map(c=><button className="category" key={c.name} onClick={()=>setup(c.name)}><span className={"category-icon "+c.color}><Icon name={c.icon}/></span><h3>{c.name}</h3><p>{c.desc}</p><span className="card-link">Configure <Icon name="arrow"/></span></button>)}</div>
        </section>
        <section className="section"><div className="section-heading"><div><div className="eyebrow">YOUR ACTIVITY</div><h2>Recent interviews</h2></div><button className="text-btn" onClick={()=>navigate("history")}>View history <Icon name="arrow"/></button></div>
          {history.length ? <HistoryList sessions={history.slice(0,3)} onOpen={showResult}/> : <div className="empty"><span className="empty-icon"><Icon name="history"/></span><div><h3>No interviews yet</h3><p>Your completed practice sessions will appear here.</p></div></div>}
        </section>
      </>}
      {view==="setup" && <><div className="page-title"><div className="eyebrow">FREE PRACTICE</div><h1>Configure your interview</h1><p>Get 3 questions and feedback for each answer. Daily usage limits apply.</p></div>
        <form className="panel form-panel" onSubmit={start}>
          <label>Job role<input required minLength={2} maxLength={100} value={config.role} onChange={e=>setConfig({...config,role:e.target.value})} placeholder="e.g. Data Scientist"/></label>
          <div className="form-grid">
            <label>Experience level<select value={config.level} onChange={e=>setConfig({...config,level:e.target.value as Config["level"]})}>{["Fresher","Junior","Mid-level","Senior"].map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Interview type<select value={config.type} onChange={e=>setConfig({...config,type:e.target.value as Config["type"]})}>{categories.map(x=><option key={x.name}>{x.name}</option>)}</select></label>
            <label>Difficulty<select value={config.difficulty} onChange={e=>setConfig({...config,difficulty:e.target.value as Config["difficulty"]})}>{["Easy","Medium","Hard"].map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Question count<input value="3 questions · Free" readOnly/></label>
          </div>
          {mode==="demo" && <div className="notice">Demo mode uses sample questions and rule-based feedback. Configure an API key for personalized AI questions.</div>}
          {mode==="ai" && <div className="notice">Your answers are sent to Gemini for feedback. Guest interviews are temporarily stored on the server and completed history is saved in this browser.</div>}
          {ready && !practiceConfigured && <div className="notice">Practice is unavailable until the server database is configured.</div>}
          {profile && <AdvancedSetup config={config} onChange={setConfig} ai={mode==="ai"} onManage={()=>navigate("advanced")}/>}
          {!profile && <p>Sign in to use saved documents, adaptive practice and voice recording.</p>}
          <button className="primary" disabled={busy || !ready || !practiceConfigured}>{busy?"Generating questions…":"Start interview"} <Icon name="arrow"/></button>
        </form></>}
      {view==="session" && session && <><div className="page-title"><div className="eyebrow">MOCK INTERVIEW</div><h1>{session.config.role}</h1><p>{session.config.type} · {session.config.level} · {session.config.difficulty}</p></div>
        <div className="panel session-panel"><div className="progress-label"><b>Question {index+1} of {session.questions.length}</b><span>{Math.round((index+1)/session.questions.length*100)}%</span></div>
          <div className="track progress"><i style={{width:(index+1)/session.questions.length*100+"%"}}/></div>
          <div className="topic">{session.questions[index].topic}</div><h2 className="question">{session.questions[index].text}</h2>
          {!evaluated ? <form onSubmit={submit}>
            <VoiceControls key={session.id+":"+index} question={session.questions[index].text} ai={!!profile && mode==="ai"}
              onTranscript={t=>{setTranscript(t);setAnswer(t.transcript);}}/>
            {transcript && <p>Review the transcript below. The original transcript will be saved with this answer.</p>}
            <label>Your answer<textarea required maxLength={12000} rows={8} value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Explain your approach, with examples where helpful…"/></label>
            <button className="primary" disabled={busy || !answer.trim()}>{busy?"Evaluating…":"Submit answer"} <Icon name="arrow"/></button></form> :
            <><Feedback evaluation={session.evaluations[index]} type={session.config.type}/>
              <button className="primary" disabled={busy} onClick={nextQuestion}>{busy?"Preparing…":index===session.questions.length-1?"View results":"Next question"} <Icon name="arrow"/></button>
              {profile && index<session.questions.length-1 && !session.prepared?.some(p=>p.position===index+1) &&
                (session.prepared??[]).filter(p=>p.kind==="follow_up").length<2 &&
                <button className="text-btn" disabled={busy} onClick={()=>void prepareNext("follow_up")}>Ask a follow-up next</button>}
              {profile && session.config.adaptive && index<session.questions.length-1 && !session.prepared?.some(p=>p.position===index+1) &&
                <button className="text-btn" disabled={busy} onClick={advance}>Use original next question</button>}
            </>}
        </div></>}
      {view==="results" && session && <><div className="page-title"><div className="eyebrow">SESSION REPORT</div><h1>Interview results</h1><p>{session.config.role} · {session.config.type} · {new Date(session.createdAt).toLocaleDateString()}</p></div>
        <div className="panel result-summary"><div><div className="eyebrow">OVERALL PRACTICE ESTIMATE</div><div className="big-score">{average(session.evaluations.map(e=>e.score))}<small> / 100</small></div><p>Average of your question scores · {session.mode==="demo"?"Demo feedback":"AI practice feedback"}</p></div><span className="summary-icon"><Icon name="chart"/></span></div>
        <div className="panel report-overview"><h2>Feedback overview</h2><div className="feedback-grid"><section><h4>Strengths</h4><List items={[...new Set(session.evaluations.flatMap(e=>e.strengths))].slice(0,5)}/></section><section><h4>Areas to improve</h4><List items={[...new Set(session.evaluations.flatMap(e=>e.weaknesses))].slice(0,5)}/></section></div><h4>Topics to practice</h4><div className="topics">{[...new Set(session.questions.map(q=>q.topic))].map(t=><span className="topic" key={t}>{t}</span>)}</div></div>
        {profile && <AdvancedReport key={session.id} id={session.id}/>}
        <h2 className="report-heading">Question breakdown</h2>
        <div className="breakdown">{session.questions.map((q,i)=><div className="panel" key={i}><button className="breakdown-btn" onClick={()=>setOpen(open===i?null:i)} aria-expanded={open===i}><span><small>QUESTION {i+1} · {q.topic}</small><b>{q.text}</b></span><strong>{session.evaluations[i]?.score ?? "—"}</strong></button>
          {open===i && session.evaluations[i] && <><h4>Your answer</h4><p className="answer-text">{session.answers[i]}</p><Feedback evaluation={session.evaluations[i]} type={session.config.type}/></>}</div>)}</div>
        <button className="primary" onClick={()=>setup()}>Start another interview <Icon name="arrow"/></button></>}
      {view==="history" && <><div className="page-title"><div className="eyebrow">YOUR ACTIVITY</div><h1>Interview history</h1><p>Review completed sessions and their feedback {profile?"in your account":"on this browser"}.</p></div>
        {profile && inProgress.length>0 && <section className="section"><h2>In-progress interviews</h2>
          <div className="history-list">{inProgress.map(s=><div className="panel history-entry" key={s.id}>
            <div className="history-row"><span className="history-info"><b>{s.config.role}</b><small>{s.config.type} · {s.evaluations.length} of {s.questions.length} answered</small></span>
              <button className="text-btn" onClick={()=>void resume(s)}>Resume</button>
              <button className="text-btn" onClick={()=>void remove(s)}>Delete</button></div>
          </div>)}</div></section>}
        <div className="panel filter-panel"><label>Role<input value={roleFilter} onChange={e=>setRoleFilter(e.target.value)} placeholder="Search roles"/></label>
          <label>Difficulty<select value={difficultyFilter} onChange={e=>setDifficultyFilter(e.target.value)}><option value="">All difficulties</option>{["Easy","Medium","Hard"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Date<select value={dateFilter} onChange={e=>setDateFilter(e.target.value)}><option value="">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
        </div>
        {filtered.length?<HistoryList sessions={filtered} onOpen={showResult} onRepeat={repeat} onDelete={remove}/>:<div className="empty"><span className="empty-icon"><Icon name="history"/></span><div><h3>{history.length?"No matching interviews":"No interviews yet"}</h3><p>{history.length?"Try changing your filters.":"Complete a mock interview to see your results here."}</p></div></div>}
        <button className="primary" onClick={()=>setup()}>Start mock interview <Icon name="arrow"/></button></>}
      {view==="analytics" && <><div className="page-title"><div className="eyebrow">YOUR ACTIVITY</div><h1>Analytics</h1><p>Explore score trends and topics to practice.</p></div><AnalyticsPanel sessions={history} signedIn={!!profile} onPractice={c=>{setConfig({...c,count:3});navigate("setup");}}/></>}
      {view==="account" && <AccountPanel key={profile?.id??"guest"} profile={profile} configured={accounts} onChange={accountChanged}/>}
      {view==="advanced" && <AdvancedWorkspace key={profile?.id??"guest"} signedIn={!!profile} onAccount={()=>navigate("account")}/>}
      </div>
      <footer>Interview Coach <span>·</span> Practice scores are estimates.</footer>
    </main>
  </div>;
}
function HistoryList({sessions,onOpen,onRepeat,onDelete}:{sessions:Session[];onOpen:(s:Session)=>void;onRepeat?:(s:Session)=>void;onDelete?:(s:Session)=>void}) {
  return <div className="history-list">{sessions.map(s=><div className="history-entry" key={s.id}><button className="history-row" onClick={()=>onOpen(s)}><span className="empty-icon"><Icon name="chart"/></span><span className="history-info"><b>{s.config.role}</b><small>{s.config.type} · {new Date(s.createdAt).toLocaleDateString()} · {s.questions.length} questions</small></span><strong>{average(s.evaluations.map(e=>e.score))}<small> / 100</small></strong><Icon name="arrow"/></button>
    {(onRepeat || onDelete) && <div className="history-actions">{onRepeat && <button onClick={()=>onRepeat(s)}>Repeat setup</button>}{onDelete && <button onClick={()=>onDelete(s)}>Delete</button>}</div>}</div>)}</div>;
}
