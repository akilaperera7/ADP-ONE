import {files} from '@/lib/fitness/private-files';
export const dynamic='force-dynamic';
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return files(request,(await context.params).id);}
