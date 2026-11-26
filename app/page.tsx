import FitnessApp from '@/components/fitness/app';
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {stagingHost,stagingProfiles} from '@/lib/fitness/iphone-staging';
export const dynamic='force-dynamic';
export default async function Page(){
 const h=await headers();
 if(h.get('host')===stagingHost&&!stagingProfiles.some(id=>h.get('cookie')?.split(';').some(v=>v.trim()==='adp_stage_profile='+id)))redirect('/api/staging');
 return <FitnessApp/>;
}
