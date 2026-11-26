import {files} from '@/lib/fitness/private-files';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>files(request);
export const POST=GET;
