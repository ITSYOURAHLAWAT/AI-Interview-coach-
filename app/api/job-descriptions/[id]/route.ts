import { sourceHandlers } from "@/lib/source-api";
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}) {
  return sourceHandlers("job").DELETE(request,(await params).id);
}
