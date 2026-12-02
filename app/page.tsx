import FitnessApp from '@/components/fitness/app';
import {env} from 'cloudflare:workers';
export const dynamic='force-dynamic';
export default async function Page() {
  const config = env as typeof env & { ADP_STAGING_INVITE_ONLY?: string; STAGING_INGRESS?: string };
  const staging = config.ADP_STAGING_INVITE_ONLY === '1';
  return <FitnessApp staging={staging} signInOnLoad={staging && config.STAGING_INGRESS === 'application'}/>;
}
