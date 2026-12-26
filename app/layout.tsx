import type { Metadata, Viewport } from 'next';
import './globals.css';
import './ambient.css';
import './habits.css';
import './daily-summary.css';
import './glass.css';
import './mono.css';
import './interface.css';
import './training-theme.css';
import './dashboard-refinements.css';
import './career-calendar.css';
import './compact-fitness.css';
import './ios-refresh.css';
import './pearl-glass.css';
import './dark-glass.css';
import './adp-one.css';
import './adp-one-refined.css';
import './adp-one-nutrition.css';
import './redesign-v2.css';
import './module-layouts.css';
import './staging-polish.css';
import './figma-mobile.css';
import './iphone-calendar-training.css';
import './workspace.css';
import './desktop.css';
export const metadata: Metadata = { title:'ADP One · Your daily space', description:'Your studies, finances, training, nutrition and calendar in one personal workspace.', manifest:'/manifest.webmanifest', icons:{icon:'/favicon.svg',apple:'/icon-180.png'}, appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'ADP One'} };
export const viewport: Viewport = { width:'device-width',initialScale:1,themeColor:'#090b14',viewportFit:'cover' };
// Read credentials before hydration. Fragments are never sent with HTTP requests.
const capturePasswordLink = `(() => {
  const path = location.pathname;
  const hash = new URLSearchParams(location.hash.slice(1));
  if (path === '/auth/password') {
    history.replaceState(history.state, '', path);
    window.addEventListener('hashchange', () => location.reload());
    if (!hash.has('error') && !hash.has('error_code')) {
      const type = hash.get('type'), tokenHash = hash.get('token_hash');
      if ((type === 'invite' || type === 'recovery') && /^[A-Za-z0-9_-]{20,128}$/.test(tokenHash || '')) {
        window.adpPasswordLink = { type, tokenHash };
      }
    }
  } else if (path === '/' && (hash.has('access_token') || hash.has('refresh_token') ||
      hash.get('type') === 'invite' || hash.get('type') === 'recovery' || hash.has('error_code'))) {
    history.replaceState(history.state, '', path);
    location.replace('/auth/password');
  }
})();`;
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en" className="dark"><head><script dangerouslySetInnerHTML={{__html: capturePasswordLink}}/></head><body>{children}</body></html>; }

