"use client";
import { useState } from "react";
import { api, type Profile } from "@/lib/client-api";
export function AccountPanel({profile,configured,onChange}:{profile:Profile|null;configured:boolean;onChange:()=>Promise<void>}) {
  const [register,setRegister]=useState(false);
  const [name,setName]=useState(profile?.name??"");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [role,setRole]=useState(profile?.preferredRole??"");
  const [level,setLevel]=useState<Profile["experienceLevel"]>(profile?.experienceLevel??null);
  const [goals,setGoals]=useState(profile?.careerGoals??"");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function run(action:()=>Promise<void>) {
    setBusy(true);setError("");setMessage("");
    try { await action(); } catch(e) { setError(e instanceof Error?e.message:"Request failed."); }
    finally { setBusy(false); }
  }
  function submit(e:React.FormEvent) {
    e.preventDefault();
    void run(async()=>{
      if(profile) {
        await api("/api/profile","PATCH",{name,preferredRole:role||null,experienceLevel:level,careerGoals:goals||null});
        setMessage("Profile saved.");
        await onChange();
      } else {
        await api(register?"/api/auth/sign-up/email":"/api/auth/sign-in/email","POST",
          register?{name,email,password}:{email,password});
        setPassword("");
        await onChange();
      }
    });
  }
  return <>
    <div className="page-title"><div className="eyebrow">YOUR WORKSPACE</div><h1>{profile?"Your profile":register?"Create an account":"Sign in"}</h1>
      <p>{profile?"Manage your interview preferences.":"Sign in to save your interviews across devices."}</p></div>
    {!configured?<div className="notice">Accounts require PostgreSQL and a Better Auth secret. Demo practice and browser history remain available. See the README for setup.</div>:
      <form className="panel form-panel" onSubmit={submit}>
        {error && <div role="alert" className="alert">{error}</div>}
        {message && <div role="status" className="notice">{message}</div>}
        {(profile || register) && <label>Display name<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>}
        {profile?<><p>{profile.email}</p>
          <label>Preferred role<input maxLength={100} value={role} onChange={e=>setRole(e.target.value)}/></label>
          <label>Experience level<select value={level??""} onChange={e=>setLevel((e.target.value||null) as Profile["experienceLevel"])}>
            <option value="">Choose a level</option>{["Fresher","Junior","Mid-level","Senior"].map(x=><option key={x}>{x}</option>)}
          </select></label>
          <label>Career goals<textarea rows={4} maxLength={2000} value={goals} onChange={e=>setGoals(e.target.value)}/></label>
          <button className="primary" disabled={busy}>Save profile</button>
          <button type="button" className="text-btn" disabled={busy} onClick={()=>void run(async()=>{
            await api("/api/auth/sign-out","POST",{}); await onChange();
          })}>Sign out</button>
        </>:<>
          <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Password<input type="password" autoComplete={register?"new-password":"current-password"} minLength={register?10:1} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
          <button className="primary" disabled={busy}>{busy?"Please wait…":register?"Create account":"Sign in"}</button>
          <button type="button" className="text-btn" onClick={()=>{setRegister(!register);setError("");}}>{register?"Already registered? Sign in":"Create an account"}</button>
        </>}
      </form>}
  </>;
}
