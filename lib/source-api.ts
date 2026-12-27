import { z } from "zod";
import { withUser, jsonBody, invalid } from "./account-api";
import { boundedForm, extractResume } from "./uploads";
import { addResume, addJob, listSources, deleteSource, type SourceKind } from "@/db/sources";
const jobInput=z.object({title:z.string().trim().min(2).max(120),description:z.string().trim().min(30).max(20000),consent:z.boolean().optional()});
export function sourceHandlers(kind:SourceKind) {
  return {
    GET:(request:Request)=>withUser(request,async user=>Response.json(await listSources(user,kind))),
    POST:(request:Request)=>withUser(request,async user=>{
      if(kind==="job") {
        const body=jobInput.safeParse(await jsonBody(request));
        if(!body.success) return invalid();
        return Response.json(await addJob(user,body.data.title,body.data.description,!!body.data.consent),{status:201});
      }
      const form=await boundedForm(request,4_100_000);
      const file=form.get("file");
      if(!(file instanceof File)) return invalid();
      const text=await extractResume(file);
      const name=file.name.split(/[\\/]/).pop()?.slice(0,120) || "Resume";
      return Response.json(await addResume(user,name,text,form.get("consent")==="true"),{status:201});
    }),
    DELETE:(request:Request,id:string)=>withUser(request,async user=>{
      if(!z.uuid().safeParse(id).success) return invalid();
      await deleteSource(user,id,kind);
      return Response.json({ok:true});
    })
  };
}
