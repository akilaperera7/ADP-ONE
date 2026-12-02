'use client';
import React,{useEffect,useState} from 'react';
import {ShieldCheck} from 'lucide-react';
import {useStagingAccess} from './staging-access-gate';
import {useFitness} from './store';
import {Modal,Button,Field} from './common';
import {Tabs,TabsList,TabsTrigger} from '@/components/ui/tabs';
export default function AuthDialog() {
  const {authOpen, setAuthOpen, authConfigured} = useFitness();
  const staging = useStagingAccess();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('sign-in') !== '1') return;
    url.searchParams.delete('sign-in');
    history.replaceState(history.state, '', url);
    setAuthOpen(true);
  }, [setAuthOpen]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    try {
      const response = await fetch(mode === 'forgot' ? '/api/auth/password' : '/api/auth', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(mode === 'forgot' ? {action: mode, email} : {action: mode, email, password}),
      });
      const result = await response.json() as {error?: string; confirmationRequired?: boolean};
      if (!response.ok) throw Error(result.error || 'Unable to sign in.');
      if (mode === 'forgot') {
        setMessage('If an eligible account exists, we’ll send a password reset link.');
        setFailed(false);
      } else if (result.confirmationRequired) {
        setMessage('Check your email to confirm your account, then return here to sign in.');
        setFailed(false);
      } else {
        try { localStorage.setItem('adp-auth-change', crypto.randomUUID()); } catch {}
        location.reload();
      }
    } catch (error) {
      setFailed(true);
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      fixedActions={authConfigured}
      placement="responsive-sheet"
      detail="standard"
      figmaNode={authConfigured && mode === 'login' ? '68:2637' : undefined}
      parentLabel="Workspace"
      open={authOpen}
      onClose={() => { if (!pending) setAuthOpen(false); }}
      title={mode === 'forgot' ? 'Forgot your password?' : 'Your personal ADP account'}
      description={mode === 'forgot' ? 'Enter the email address for your ADP One account.' : 'Keep your studies, workouts, nutrition and habits together across devices.'}
    >
      {authConfigured ? (
        <form className="fitness-modal-form" onSubmit={submit}>
          <div className="fitness-modal-fields">
            {!staging && mode !== 'forgot' && <Tabs value={mode} onValueChange={value => { setMode(value); setMessage(''); }}>
              <TabsList className="view-tabs">
                <TabsTrigger value="login">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>
            </Tabs>}
            <Field label="Email">
              <input type="email" required autoComplete="email" value={email}
                onChange={event => setEmail(event.target.value)} placeholder="you@example.com" maxLength={254}/>
            </Field>
            {mode !== 'forgot' && <Field label="Password" hint={mode === 'signup' ? 'Use at least 12 characters.' : undefined}>
              <input type="password" required autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={mode === 'signup' ? 12 : 1} maxLength={128} value={password}
                onChange={event => setPassword(event.target.value)}/>
            </Field>}
            {mode !== 'signup' && <Button type="button" secondary disabled={pending} onClick={() => {
              setMode(mode === 'forgot' ? 'login' : 'forgot');
              setPassword('');
              setMessage('');
            }}>{mode === 'forgot' ? 'Back to sign in' : 'Forgot password?'}</Button>}
            {message && <p role="status" className={failed ? 'form-error' : 'notice'}>{message}</p>}
          </div>
          <div className="form-actions">
            <Button type="submit" disabled={pending}>
              {pending ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="auth-pending">
          <ShieldCheck size={32}/>
          <h3>Email accounts are not connected yet</h3>
          <p className="muted">This is the interactive design preview. Account creation and saving personal records will be enabled after the account service is connected.</p>
          <p className="notice">Use sample data to explore the screens. Do not enter personal records yet.</p>
          <Button secondary onClick={() => setAuthOpen(false)}>Continue exploring</Button>
        </div>
      )}
    </Modal>
  );
}
