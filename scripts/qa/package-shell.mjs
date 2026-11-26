import {writeFile} from 'node:fs/promises';
import {localWorker} from './local-worker.mjs';
// Render the entry HTML with the exact built Worker so all hashed asset URLs match.
const worker=await localWorker();
try {
  const response=await worker.dispatchFetch('http://localhost/');
  if(!response.ok)throw Error('Failed to render the local staging shell.');
  await writeFile('dist/client/staging.html',await response.text());
} finally {await worker.dispose();}
