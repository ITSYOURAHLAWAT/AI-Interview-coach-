"use client";
import { useEffect, useRef, useState } from "react";
export type Transcript={transcript:string;durationSeconds?:number};
export function VoiceControls({question,onTranscript,ai}:{question:string;onTranscript:(t:Transcript)=>void;ai:boolean}) {
  const recorder=useRef<MediaRecorder|null>(null);
  const stream=useRef<MediaStream|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const started=useRef(0);
  const mounted=useRef(true);
  const [recording,setRecording]=useState(false);
  const [clip,setClip]=useState<{blob:Blob;seconds:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const audio=useRef<HTMLAudioElement|null>(null);
  const audioUrl=useRef<string|null>(null);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{
      mounted.current=false;
      if(timer.current) clearTimeout(timer.current);
      if(recorder.current?.state==="recording") recorder.current.stop();
      stream.current?.getTracks().forEach(t=>t.stop());
      audio.current?.pause();
      if(audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      if("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  },[]);
  async function record() {
    setError("");setClip(null);
    try {
      if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("Microphone recording is unavailable in this browser.");
      const media=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!mounted.current) { media.getTracks().forEach(t=>t.stop());return; }
      stream.current=media;
      const mime=["audio/webm","audio/mp4","audio/ogg"].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mime) { media.getTracks().forEach(t=>t.stop());throw new Error("This browser does not support a compatible recording format."); }
      const r=new MediaRecorder(media,{mimeType:mime});
      const chunks:Blob[]=[];
      r.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
      r.onstop=()=>{
        if(timer.current) clearTimeout(timer.current);
        media.getTracks().forEach(t=>t.stop());
        if(mounted.current) {setRecording(false);setClip({blob:new Blob(chunks,{type:mime}),seconds:Math.min(120,Math.round((Date.now()-started.current)/1000))});}
      };
      recorder.current=r;started.current=Date.now();r.start();setRecording(true);
      timer.current=setTimeout(()=>{if(r.state==="recording") r.stop();},120000);
    } catch(e) { setError(e instanceof Error?e.message:"Microphone access failed."); }
  }
  async function transcribe() {
    if(!clip) return;
    setBusy(true);setError("");
    try {
      const ext=clip.blob.type.includes("mp4")?"m4a":clip.blob.type.includes("ogg")?"ogg":"webm";
      const form=new FormData();form.append("audio",clip.blob,"recording."+ext);
      const response=await fetch("/api/speech/transcribe",{method:"POST",body:form});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Transcription failed.");
      onTranscript({transcript:data.transcript,durationSeconds:clip.seconds});setClip(null);
    } catch(e) { setError(e instanceof Error?e.message:"Transcription failed."); }
    finally { setBusy(false); }
  }
  async function speak() {
    setBusy(true);setError("");
    try {
      if(ai) {
        const res=await fetch("/api/speech/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:question.slice(0,1000)})});
        if(!res.ok) throw new Error("Speech generation failed.");
        audio.current?.pause();
        if(audioUrl.current) URL.revokeObjectURL(audioUrl.current);
        audioUrl.current=URL.createObjectURL(await res.blob());
        audio.current=new Audio(audioUrl.current);await audio.current.play();
      } else {
        if(!("speechSynthesis" in window)) throw new Error("Read aloud is unavailable in this browser.");
        window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(question));
      }
    } catch(e) { setError(e instanceof Error?e.message:"Read aloud failed."); }
    finally { setBusy(false); }
  }
  return <div className="voice-controls">
    <button type="button" className="text-btn" disabled={busy || recording} onClick={()=>void speak()}>{ai?"Read question with Gemini":"Read question aloud"}</button>
    {ai && <>
      {recording?<button type="button" className="text-btn" onClick={()=>recorder.current?.stop()}>Stop recording</button>:
        <button type="button" className="text-btn" disabled={busy} onClick={()=>void record()}>Record answer</button>}
      {clip && !recording && <><button type="button" className="text-btn" disabled={busy} onClick={()=>void transcribe()}>Send audio to Gemini for transcription</button>
        <button type="button" className="text-btn" onClick={()=>setClip(null)}>Discard recording</button></>}
      <small>Recording stops after two minutes. Review and edit the transcript before submitting.</small>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
