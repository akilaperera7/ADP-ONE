import FitnessApp from '@/components/fitness/app';
import {env} from 'cloudflare:workers';
export const dynamic='force-dynamic';
export default async function Page(){const staging=(env as typeof env & {ADP_STAGING_INVITE_ONLY?:string}).ADP_STAGING_INVITE_ONLY==='1';return <FitnessApp staging={staging}/>;}
