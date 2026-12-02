'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {Button, Field, Modal} from './common';

type Link = {type: 'invite' | 'recovery'; tokenHash: string};
declare global {
  interface Window { adpPasswordLink?: Link }
}

const invalid = 'This link is invalid, expired or already used. Request a new reset link or ask for a fresh invitation.';
const unavailable = 'Account service is temporarily unavailable. Please retry.';
type Step = 'loading' | 'link' | 'password' | 'finish' | 'invalid' | 'done';

export default function PasswordFlow() {
  const credential = useRef<Link | undefined>(undefined);
  const nonce = useRef('');
  const [step, setStep] = useState<Step>('loading');
  const [invite, setInvite] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    credential.current ??= window.adpPasswordLink;
    delete window.adpPasswordLink;
    setInvite(credential.current?.type === 'invite');
    setStep(credential.current ? 'link' : 'invalid');
    function restore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    function hide() {
      credential.current = undefined;
      nonce.current = '';
    }
    window.addEventListener('pageshow', restore);
    window.addEventListener('pagehide', hide);
    return () => {
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('pagehide', hide);
    };
  }, []);

  function returnToSignIn() {
    if (!pending) location.replace('/?sign-in=1');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (step === 'password' && password !== confirmation) {
      setMessage('Passwords do not match.');
      return;
    }
    const link = credential.current;
    if (step === 'link' && !link) return;
    const body = step === 'link' ? {action: 'verify', ...link}
      : step === 'finish' ? {action: 'finish', nonce: nonce.current}
      : {action: 'update', nonce: nonce.current, password, confirmation};
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/password', {
        method: 'POST', cache: 'no-store', redirect: 'error',
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body),
      });
      const result = await response.json() as {error?: string; code?: string; nonce?: string; finishRequired?: boolean};
      if (result.finishRequired || (response.ok && step !== 'link')) {
        try { localStorage.setItem('adp-auth-change', crypto.randomUUID()); } catch {}
      }
      if (result.finishRequired) {
        setPassword('');
        setConfirmation('');
        setStep('finish');
        setMessage('Your password was saved. Retry to finish signing out.');
      } else if (response.ok && step === 'link' && result.nonce) {
        credential.current = undefined;
        nonce.current = result.nonce;
        setStep('password');
      } else if (response.ok && step !== 'link') {
        setPassword('');
        setConfirmation('');
        nonce.current = '';
        setStep('done');
      } else if (result.code === 'invalid_link') {
        credential.current = undefined;
        nonce.current = '';
        setPassword('');
        setConfirmation('');
        setStep('invalid');
      } else {
        setMessage(result.error || unavailable);
      }
    } catch {
      setMessage(unavailable);
    } finally {
      setPending(false);
    }
  }

  const title = step === 'done' ? 'Password saved' : invite ? 'Activate your ADP One account' : 'Reset your password';
  return (
    <Modal open onClose={returnToSignIn} title={title} fixedActions detail="standard"
      placement="responsive-sheet" parentLabel="Sign in"
      description={step === 'done' ? 'Sign in with your new password to continue.'
        : step === 'invalid' ? invalid
        : step === 'loading' ? 'Checking your link…'
        : step === 'link' ? 'Continue to choose a new password.'
        : step === 'finish' ? 'Finish securing your account.'
        : 'Choose a password with at least 12 characters.'}>
      {step === 'invalid' || step === 'done' ? (
        <div className="form-actions"><Button onClick={returnToSignIn}>Back to sign in</Button></div>
      ) : step !== 'loading' && (
        <form className="fitness-modal-form" onSubmit={submit}>
          <div className="fitness-modal-fields">
            {step === 'password' && <>
              <Field label="New password">
                <input type="password" autoComplete="new-password" required minLength={12} maxLength={128}
                  value={password} onChange={event => setPassword(event.target.value)}/>
              </Field>
              <Field label="Confirm new password">
                <input type="password" autoComplete="new-password" required minLength={12} maxLength={128}
                  value={confirmation} onChange={event => setConfirmation(event.target.value)}/>
              </Field>
            </>}
            {message && <p className="form-error" role="status">{message}</p>}
          </div>
          <div className="form-actions">
            <Button type="submit" disabled={pending}>
              {pending ? 'Please wait…' : step === 'link' ? 'Continue' : step === 'finish' ? 'Retry sign-out' : 'Save password'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
