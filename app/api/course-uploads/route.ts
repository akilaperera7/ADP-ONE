import {withStagingAccount} from '@/lib/fitness/server-auth';
import {files} from '@/lib/fitness/private-files';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>withStagingAccount(request,()=>files(request));
export const POST=GET;
