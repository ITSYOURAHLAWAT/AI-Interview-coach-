export class PracticeError extends Error {
  constructor(public status:number,message:string) { super(message); }
}
