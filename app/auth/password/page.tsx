import PasswordFlow from '@/components/fitness/password-flow';

export const dynamic = 'force-dynamic';
export const metadata = {referrer: 'no-referrer', robots: {index: false, follow: false}};

export default function PasswordPage() {
  return <main className="one-root"><PasswordFlow/></main>;
}
