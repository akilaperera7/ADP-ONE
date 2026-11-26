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
export const metadata: Metadata = { title:'ADP One · Your daily space', description:'Your studies, finances, training, nutrition and calendar in one personal workspace.', manifest:'/manifest.webmanifest', icons:{icon:'/favicon.svg',apple:'/icon-180.png'}, appleWebApp:{capable:true,statusBarStyle:'black-translucent',title:'ADP One'} };
export const viewport: Viewport = { width:'device-width',initialScale:1,themeColor:'#090b14',viewportFit:'cover' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en" className="dark"><body>{children}</body></html>; }

