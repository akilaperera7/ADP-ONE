import {spawn} from 'node:child_process';
import {access, mkdir, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const portNumber=Number(process.env.ADP_PREVIEW_PORT || 8374);
if(!Number.isInteger(portNumber)||portNumber<1024||portNumber>65535)throw Error('Invalid ADP_PREVIEW_PORT');
const origin='http://127.0.0.1:'+portNumber;
console.log('Checking isolated preview at '+origin+' ...');
let health;
let lastHealthError;
for(let attempt=0;attempt<30;attempt++){
  try{
    const response=await fetch(origin+'/api/fitness',{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    health=await response.json();break;
  }catch(e){lastHealthError=e;if(attempt<29)await delay(2000);}
}
if(!health)throw Error('Local preview is not ready at '+origin+'. Open the application in Edge and keep Verify-And-Start-Mobile.cmd running. '+lastHealthError?.message);
if(health.configured!==false || health.user!==null)throw Error('Testing is allowed only with disconnected sample data. Never sign into a production account.');
let binary=process.env.ADP_BROWSER;
if(binary && !(await access(binary).then(()=>true,()=>false)))throw Error('ADP_BROWSER does not point to an executable.');
for(const dir of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean)){
  if(binary)break;
  for(const suffix of ['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe']){
    const candidate=path.join(dir,suffix);
    if(await access(candidate).then(()=>true,()=>false)){binary=candidate;break;}
  }
  if(binary)break;
}
if(!binary)throw Error('Microsoft Edge or Google Chrome is required. Set ADP_BROWSER to the full browser executable path if installed in a custom location.');
const profile=await mkdtemp(path.join(tmpdir(),'adp-visual-'));
const child=spawn(binary,['--headless','--disable-extensions','--no-first-run','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let startupError;child.on('error',e=>{startupError=e;});
let ws;
try {
  let port;
  for(let i=0;i<100 && !port;i++){
    if(startupError)throw startupError;
    if(child.exitCode!==null)throw Error('Browser exited before debugging endpoint started.');
    try{port=(await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{await delay(100);}
  }
  if(!port)throw Error('Browser debugging endpoint did not start.');
  const targets=await fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json());
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail;});
  const pending=new Map();let serial=0;
  ws.onmessage=({data})=>{const message=JSON.parse(data);pending.get(message.id)?.(message);};
  async function command(method,params={}){
    const id=++serial;
    return new Promise((ok,fail)=>{
      const timeout=method==='Page.navigate'?120000:method==='Runtime.evaluate'?60000:30000;
      const timer=setTimeout(()=>{pending.delete(id);fail(Error(method+' timed out after '+timeout/1000+' seconds'));},timeout);
      pending.set(id,m=>{clearTimeout(timer);pending.delete(id);if(m.error)fail(Error(m.error.message));else ok(m.result);});
      ws.send(JSON.stringify({method,params,id}));
    });
  }
  const out=path.resolve('screenshots',new Date().toISOString().replace(/[:.]/g,'-'));await mkdir(out,{recursive:true});
  const results=[];
  async function checkDockGlyphs() {
    const result = await command('Runtime.evaluate', {awaitPromise:true, returnByValue:true, expression:`(async () => {
      const nav = document.querySelector('.one-tabbar');
      const dock = nav.getBoundingClientRect();
      const buttons = [...nav.querySelectorAll('button')];
      const checks = await Promise.all(buttons.map(async button => {
        const glyph = button.querySelector('.dock-glyph');
        const rect = glyph.getBoundingClientRect();
        const image = new Image();
        image.src = glyph.style.maskImage.slice(4, -1).replaceAll('"', '');
        await image.decode();
        return !button.innerText.trim() && rect.width === 24 && rect.height === 24 &&
          Math.abs(rect.y + rect.height / 2 - dock.y - dock.height / 2) < 1;
      }));
      return buttons.length === 5 && checks.every(Boolean);
    })()`});
    return result.result.value === true;
  }
  const homeOnly=process.argv.includes('--home-only');
  const academicsOnly=process.argv.includes('--academics-only');
  const gallery=process.argv.includes('--gallery');
  const refinement=gallery||process.argv.includes('--refinement');
  const detailRoutes=['settings-preferences','settings-layout','settings-app-layout','settings-training','settings-nutrition','settings-targets','settings-integrations','settings-units','settings-account','settings-data','settings-privacy','settings-quote','settings-notification-timing'];
  // Approved Settings register. Verify the mounted frame before accepting its capture.
  const settingsFrames={
    "settings": "7:1236",
    "settings-preferences": "16:1702",
    "settings-layout": "16:1739",
    "settings-app-layout": "19:1799",
    "settings-training": "19:1836",
    "settings-nutrition": "19:1873",
    "settings-integrations": "19:1915",
    "settings-account": "19:1952",
    "settings-notification-timing": "19:1994",
    "settings-targets": "10:1747",
    "notifications": "7:1290"
};
  const subpageRoutes=['academic-courses','academic-exams','academic-study','academic-tasks','finance-budgets','finance-recurring','finance-savings-section','finance-debt-section','finance-ledger','finance-insights','body-weight','cardio','my-tasks-habit-details','my-tasks-analytics'];
  const routes=gallery?['home','academics','financials','training','calendar','nutrition','my-tasks','settings','notifications','progress',...detailRoutes,...subpageRoutes]:refinement?['home','academics','financials','training','calendar','nutrition','my-tasks','settings','notifications','training-history','training-tools','progress',...subpageRoutes,...detailRoutes]:homeOnly?['home']:academicsOnly?['academics']:(process.argv.includes('--finance-only')||process.argv.includes('--nutrition-only'))?[]:['home','academics','financials','training','calendar','nutrition','my-tasks','habits','settings','notifications','training-history','training-tools','progress','workout','settings-preferences','settings-targets','settings-data'];
  for(const [width,height] of (refinement&&!gallery?[[390,844],[320,844]]:[[390,844]])){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    for(const route of routes){
      try {
      // A workout requires an active session. Open Training first and start/resume
      // only in the disconnected sample workspace, not a real account.
      console.log('Opening '+route+' (first dev-server load can be slow) ...');
      const routeHash=route==='workout'?'training':route==='finance-insights'?'financials?view=insights':route.startsWith('finance-')?'financials?section='+route:route;
      const expectedScreen=route.startsWith('finance-')?'financials':route.startsWith('my-tasks-')?'my-tasks':route.startsWith('settings-')?'settings-detail':route;
      const detailSelector=route==='finance-insights'?'.finance-insights-screen':route.startsWith('finance-')?'.finance-detail-screen':route.startsWith('academic-')?'.academic-directory':route==='my-tasks-habit-details'?'[data-subscreen="habit-details"]':null;
      const navigation=await command('Page.navigate',{url:origin+'/#'+routeHash});
      if(navigation.errorText)throw Error('Navigation failed: '+navigation.errorText);
      if(route==='workout'){
        let clicked=false;
        for(let i=0;i<80&&!clicked;i++){
          const r=await command('Runtime.evaluate',{expression:`(()=>{if(!document.querySelector('[data-screen="training"]'))return false;const b=[...document.querySelectorAll('button')].find(b=>!b.disabled&&b.getClientRects().length&&/^(Start|Resume) workout/.test(b.textContent.trim()));if(!b)return false;b.click();return true})()`});
          clicked=!!r.result.value;if(!clicked)await delay(125);
        }
        if(!clicked)throw Error('Could not start/resume the isolated sample workout.');
      }
      let ready=false;
      const deadline=Date.now()+90000;
      while(Date.now()<deadline){
        const r=await command('Runtime.evaluate',{expression:`document.readyState!=='loading' && document.querySelector('[data-screen="${expectedScreen}"]')!==null && document.querySelector('h1,h2')!==null ${route.startsWith('settings-')?' && document.querySelector(\'[data-subscreen="'+route+'"] :is(.settings-detail-page,.settings-notifications)\')!==null':''}`});
        if(r.result.value){if(detailSelector||route==='my-tasks-analytics'){const state=await command('Runtime.evaluate',{expression:detailSelector?'!!document.querySelector('+JSON.stringify(detailSelector)+')':'[...document.querySelectorAll("button")].some(b=>b.getAttribute("aria-pressed")==="true"&&b.textContent.trim()==="Analytics")'});if(!state.result.value){await delay(125);continue;}}if(route==='home'){const state=await command('Runtime.evaluate',{expression:'!!document.querySelector(".fm-home .fm-metrics")'});if(!state.result.value){await delay(125);continue;}}if(route==='academics'){const state=await command('Runtime.evaluate',{expression:'!!document.querySelector(".fm-academics .fm-metrics")'});if(!state.result.value){await delay(125);continue;}}if(['financials','training','nutrition','settings'].includes(route)){const selector={financials:'.fm-finance',training:'.fm-training',nutrition:'.fm-nutrition-dashboard',settings:'.fm-settings'}[route];const state=await command('Runtime.evaluate',{expression:'!!document.querySelector('+JSON.stringify(selector)+')'});if(!state.result.value){await delay(125);continue;}}if(route==='workout'){const state=await command('Runtime.evaluate',{expression:'!!document.querySelector(".training-exercise-card")'});if(!state.result.value){await delay(125);continue;}}ready=true;break;}await delay(250);
      }
      if(!ready)throw Error('Could not verify '+route+' at '+width);
      await command('Runtime.evaluate',{expression:'window.scrollTo(0,0); document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))',awaitPromise:true});
      const metrics=await command('Runtime.evaluate',{expression:`JSON.stringify((()=>{
        const visible=selectors=>[...document.querySelectorAll(selectors)].find(el=>el.getClientRects().length);
        const heading=visible('h1')||visible('h2');
        const card=visible('.settings-theme-card,.settings-related,.fm-card,.panel');
        const text=getComputedStyle(heading||document.body);
        const surface=card&&getComputedStyle(card);
        return {
          figmaNode:visible('[data-figma-node]')?.getAttribute('data-figma-node'),
          heading:heading?.textContent, viewport:innerWidth, devicePixelRatio,
          scrollWidth:document.documentElement.scrollWidth, scrollHeight:document.documentElement.scrollHeight,
          screen:visible('[data-screen]')?.getAttribute('data-screen'),
          subscreen:visible('[data-subscreen]')?.getAttribute('data-subscreen'),
          dockVisible:!!visible('.one-tabbar'), font:text.fontFamily, fontStatus:document.fonts.status,
          fontSize:text.fontSize, fontWeight:text.fontWeight, lineHeight:text.lineHeight, letterSpacing:text.letterSpacing,
          surface:surface&&{background:surface.backgroundImage, color:surface.backgroundColor,
            border:surface.border, radius:surface.borderRadius, shadow:surface.boxShadow,
            padding:surface.padding, overflow:surface.overflow, boxSizing:surface.boxSizing}
        };
      })())`});
      const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      const filename=width+'x'+height+'-'+route+'.png';
      await writeFile(path.join(out,filename),Buffer.from(shot.data,'base64'));
      results.push({route,width,height,filename,status:'captured',metrics:JSON.parse(metrics.result.value)});
      console.log('Captured '+filename);
      if(refinement){
        const data=JSON.parse(metrics.result.value);
        if(settingsFrames[route] && data.figmaNode!==settingsFrames[route]){
          results.push({route:route+'-frame',width,height,status:'failed',error:'Expected Figma frame '+settingsFrames[route]+', mounted '+data.figmaNode});
        }
        if(data.scrollWidth>width+1)results.push({route:route+'-horizontal-fit',width,height,status:'failed',error:'Document width '+data.scrollWidth+' exceeds '+width});
        if((route==='settings'||route==='notifications'||route.startsWith('settings-'))&&data.dockVisible)results.push({route:route+'-dock',width,height,status:'failed',error:'Unexpected visible mobile dock'});
        if(route==='calendar'){
          for(const view of ['Day','Week','Month']){
            const selected=await command('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('.planner-views button')].find(b=>b.textContent.trim()===${JSON.stringify(view)});if(!b)return false;b.click();return true})()`});
            if(!selected.result.value){results.push({route:'calendar-'+view,width,height,status:'failed',error:'View button missing'});continue;}
            await delay(300);
            const active=await command('Runtime.evaluate',{expression:`!!document.querySelector('.career-planner.view-${view.toLowerCase()}')`});
            if(!active.result.value){results.push({route:'calendar-'+view,width,height,status:'failed',error:'View did not activate'});continue;}
            const extra=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
            const file=width+'x'+height+'-calendar-'+view.toLowerCase()+'.png';await writeFile(path.join(out,file),Buffer.from(extra.data,'base64'));
            results.push({route:'calendar-'+view,width,height,filename:file,status:'captured'});
          }
        }
      }
      // Additional document-length capture where content extends below the viewport.
      // Nested scroll areas (e.g. weekly calendar) still need separate manual captures.
      const docHeight=JSON.parse(metrics.result.value).scrollHeight;
      if(docHeight>height+8&&!(refinement&&route==='calendar')){
        const fullHeight=Math.min(docHeight,5000);
        try {
          const full=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:fullHeight,scale:1}});
          const fullFile=width+'x'+height+'-'+route+'-full.png';
          await writeFile(path.join(out,fullFile),Buffer.from(full.data,'base64'));
          results.push({route:route+'-full',width,height:fullHeight,filename:fullFile,status:'captured',documentHeight:docHeight,truncated:docHeight>fullHeight});
        }catch(e){results.push({route:route+'-full',width,height,status:'failed',error:e.message});}
      }
      if(refinement&&(route==='nutrition'||route==='academic-courses')){
        const click=async(selector,label)=>{const found=await command('Runtime.evaluate',{expression:'(()=>{const b=[...document.querySelectorAll('+JSON.stringify(selector)+')].find(e=>e.getClientRects().length&&!e.disabled&&(!'+JSON.stringify(label||'')+'||e.textContent.trim().startsWith('+JSON.stringify(label||'')+')));if(!b)return false;b.click();return true})()'});return !!found.result.value;};
        const capture=async(name,selector)=>{let active=false;for(let i=0;i<60&&!active;i++){const r=await command('Runtime.evaluate',{expression:'!![...document.querySelectorAll('+JSON.stringify(selector)+')].find(e=>e.getClientRects().length)'});active=!!r.result.value;if(!active)await delay(150);}if(!active){results.push({route:name,width,height,status:'failed',error:'Detail did not become visible'});return false;}await command('Runtime.evaluate',{expression:'window.scrollTo(0,0);document.fonts.ready',awaitPromise:true});await delay(200);const s=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});const file=width+'x'+height+'-'+name+'.png';await writeFile(path.join(out,file),Buffer.from(s.data,'base64'));results.push({route:name,width,height,filename:file,status:'captured'});return true;};
        if(route==='nutrition'){
          if(await click('button[aria-label^="Open food diary"]')&&await capture('nutrition-diary','[data-diary-view="true"]'))await click('[data-diary-view="true"] button','Nutrition');else results.push({route:'nutrition-diary-open',width,height,status:'failed',error:'Diary could not be opened'});
          if(await click('.fm-actions button','Saved foods')&&await capture('nutrition-library','[data-library-view="true"] .nutrition-detail-header')){
            if(await click('[role="tab"]','Recipes'))await capture('nutrition-recipes','[role="tab"][aria-selected="true"].is-current');
            await click('.nutrition-detail-header button');
          }else results.push({route:'nutrition-library-open',width,height,status:'failed',error:'Library could not be opened'});
          if(await click('.fm-card-heading button','Expand')){await capture('nutrition-micronutrients','.nutrition-micros-screen');await click('.nutrition-micros-screen header button');}else results.push({route:'nutrition-micronutrients',width,height,status:'failed',error:'Micronutrient detail could not be opened'});
        }else if(await click('.academic-directory .detail-glass:first-of-type button.detail-list-row')){
          if(await capture('course-overview','.course-detail-screen[data-figma-node="10:1076"]')){
            for(const [name,node] of [['Topics','27:2543'],['Notes','27:2597'],['Resources','27:2640']]){
              if(await click('.course-detail-screen button',name))await capture('course-'+name.toLowerCase(),'.course-detail-screen[data-figma-node="'+node+'"]');else results.push({route:'course-'+name.toLowerCase(),width,height,status:'failed',error:'Course tab unavailable'});
            }
          }
        }else results.push({route:'course-details',width,height,status:'skipped',reason:'No visible course in sample workspace'});
      }
      // Capture the actual habit cards and tasks in the integrated workspace,
      // not just the separate legacy habits screen.
      if(route==='my-tasks'){
        for(const tab of ['Habits','Tasks']){
          const selected=await command('Runtime.evaluate',{expression:`(()=>{const b=[...document.querySelectorAll('.v2-segments button')].find(b=>b.textContent.trim()===${JSON.stringify(tab)});if(!b)return false;b.click();return true})()`});
          if(!selected.result.value){results.push({route:'my-tasks-'+tab.toLowerCase(),width,height,status:'failed',error:'Tab not found'});continue;}
          await delay(350);
          const active=await command('Runtime.evaluate',{expression:`document.querySelector('.v2-segments button[aria-pressed="true"]')?.textContent.trim()===${JSON.stringify(tab)}`});
          if(!active.result.value){results.push({route:'my-tasks-'+tab.toLowerCase(),width,height,status:'failed',error:'Tab did not activate'});continue;}
          const extra=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
          const file=width+'x'+height+'-my-tasks-'+tab.toLowerCase()+'.png';
          await writeFile(path.join(out,file),Buffer.from(extra.data,'base64'));
          results.push({route:'my-tasks-'+tab.toLowerCase(),width,height,filename:file,status:'captured'});
        }
      }

      } catch(error) { results.push({route,width,height,status:'failed',error:error.message}); console.error(route+' '+width+': '+error.message); }
      await writeFile(path.join(out,'capture-report.json'),JSON.stringify(results,null,2));
    }
  }
  if(refinement){
    console.log('Refinement capture report: '+out);
    if(results.some(r=>r.status==='failed'))process.exitCode=1;
  } else if((homeOnly||academicsOnly)&&!results.some(r=>r.route===(homeOnly?'home':'academics')&&r.status==='captured')){
    const route=homeOnly?'home':'academics';
    const error=results.find(r=>r.route===route)?.error||'No screenshot was captured.';
    await writeFile(path.join(out,route+'-fidelity-report.json'),JSON.stringify({status:'blocked',error,geometry:null,assertions:null},null,2));
    console.error('BLOCKED: '+error+' — geometry checks were not run.');
    console.log('Report folder: '+out);
    process.exitCode=1;
  } else if(homeOnly){
    // Check the real rendered R9 DOM, not a screenshot mockup or prebuilt bundle.
    const r=await command('Runtime.evaluate',{expression:`(()=>{const q=s=>document.querySelector(s), rect=s=>{const e=q(s);if(!e)return null;const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom};};const home=q('.fm-home'),nav=q('.one-tabbar');return JSON.stringify({figmaNode:home?.dataset.figmaNode,viewport:[innerWidth,innerHeight],content:rect('.fm-home'),greeting:rect('.fm-greeting'),metricRing:rect('.fm-metric-ring'),metricCount:home?.querySelectorAll('.fm-metric').length,agenda:rect('.fm-agenda'),nutrition:rect('.fm-nutrition'),macroChart:rect('.fm-macro-body > svg'),weight:rect('.fm-weight'),actions:rect('.fm-actions'),dock:rect('.one-tabbar'),tabOrder:nav?[...nav.querySelectorAll('button')].map(e=>e.getAttribute('aria-label')):[],assetLoads:[...document.querySelectorAll('.v2-brandbar img,.one-tabbar img')].map(e=>({src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0})),scrollWidth:document.documentElement.scrollWidth})})()`});
    const g=JSON.parse(r.result.value);const near=(a,b)=>Math.abs(a-b)<=2;
    const assertions={correctFrame:g.figmaNode==='10:664',contentWidth:near(g.content?.width,350),ringSize:near(g.metricRing?.width,52)&&near(g.metricRing?.height,52),fourRings:g.metricCount===4,macroChart:near(g.macroChart?.width,91)&&near(g.macroChart?.height,91),dockSize:near(g.dock?.width,358)&&near(g.dock?.height,64),tabOrder:g.tabOrder.join(',')==='Academics,Financials,Home,Training,Calendar',assets:g.assetLoads.length>0&&g.assetLoads.every(x=>x.loaded),dockGlyphs:await checkDockGlyphs(),horizontalFit:g.scrollWidth<=g.viewport[0]+1,actionsAboveDock:g.actions?.bottom<=g.dock?.y};
    await writeFile(path.join(out,'home-fidelity-report.json'),JSON.stringify({geometry:g,assertions},null,2));
    console.log('Home fidelity report: '+out);
    for(const [key,pass] of Object.entries(assertions))console.log((pass?'PASS ':'FAIL ')+key);
    if(results.some(x=>x.status==='failed')||Object.values(assertions).some(x=>!x))process.exitCode=1;
  } else if(academicsOnly){
    const r=await command('Runtime.evaluate',{expression:`(()=>{const q=s=>document.querySelector(s),rect=s=>{const e=q(s);if(!e)return null;const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom}};return JSON.stringify({figmaNode:q('.fm-academics')?.dataset.figmaNode,viewport:[innerWidth,innerHeight],content:rect('.fm-academics'),week:rect('.fm-week'),weekDays:document.querySelectorAll('.fm-week button').length,metricRing:rect('.fm-academics .fm-metric-ring'),metricCount:document.querySelectorAll('.fm-academics .fm-metric').length,exam:rect('.fm-exam'),courses:rect('.fm-courses'),timer:rect('.fm-study-tile'),chart:rect('.fm-study-chart svg'),tasks:rect('.fm-academic-tasks'),dock:rect('.one-tabbar'),assetLoads:[...document.querySelectorAll('.v2-brandbar img,.one-tabbar img')].map(e=>({src:e.getAttribute('src'),loaded:e.complete&&e.naturalWidth>0})),scrollWidth:document.documentElement.scrollWidth})})()`});
    const g=JSON.parse(r.result.value),near=(a,b)=>Math.abs(a-b)<=2;
    const assertions={correctFrame:g.figmaNode==='7:345',contentWidth:near(g.content?.width,350),weekDays:g.weekDays===7,weekHeight:near(g.week?.height,28),fourRings:g.metricCount===4,ringSize:near(g.metricRing?.width,57)&&near(g.metricRing?.height,57),chartSize:near(g.chart?.width,140)&&near(g.chart?.height,43),dockSize:near(g.dock?.width,358)&&near(g.dock?.height,64),assets:g.assetLoads.length>0&&g.assetLoads.every(x=>x.loaded),dockGlyphs:await checkDockGlyphs(),horizontalFit:g.scrollWidth<=g.viewport[0]+1,tasksAboveDock:g.tasks?.bottom<=g.dock?.y};
    await writeFile(path.join(out,'academics-fidelity-report.json'),JSON.stringify({geometry:g,assertions},null,2));
    for(const [key,pass] of Object.entries(assertions))console.log((pass?'PASS ':'FAIL ')+key);
    if(results.some(x=>x.status==='failed')||Object.values(assertions).some(x=>!x))process.exitCode=1;
  } else {
  // Functional checks run only in the disconnected, fresh browser profile.
  if(refinement) { console.log('Combined screenshot pass finished.'); } else {
  const checks=[];
  const evaluate=async(expression)=>{const r=await command('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
  const wait=async(expression)=>{for(let i=0;i<80;i++){if(await evaluate(expression))return;await delay(125);}throw Error('Timed out: '+expression);};
  const click=async(label,scope='document')=>{const expr=`(()=>{const root=${scope};const b=[...root.querySelectorAll('button')].find(b=>!b.disabled&&b.getClientRects().length&&(b.textContent.trim()===${JSON.stringify(label)}||b.getAttribute('aria-label')===${JSON.stringify(label)}));if(!b)return false;b.scrollIntoView({block:'center'});b.click();return true})()`;await wait(expr);};
  const dialog="document.querySelector('[role=dialog]')";
  const fill=async(name,value)=>{const expr=`(()=>{const e=${dialog}?.querySelector('[name='+${JSON.stringify(name)}+']');if(!e)return false;const proto=e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value===${JSON.stringify(value)}})()`;await wait(expr);};
  const capture=async(name)=>{await delay(200);const geometry=await evaluate(`(()=>{const d=${dialog};if(!d)return null;const r=d.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,clientWidth:d.clientWidth,scrollWidth:d.scrollWidth,viewport:innerWidth,height:innerHeight}})()`);if(!geometry||geometry.left < -1||geometry.right>geometry.viewport+1||geometry.top < -1||geometry.bottom>geometry.height+1||geometry.scrollWidth>geometry.clientWidth+2)throw Error('Mobile dialog exceeds viewport: '+JSON.stringify(geometry));const s=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(out,'390x844-'+name+'.png'),Buffer.from(s.data,'base64'));};
  const step=async(name,fn)=>{try{await fn();checks.push({name,status:'passed'});console.log('PASS '+name);}catch(e){checks.push({name,status:'failed',error:e.message});console.error('FAIL '+name+': '+e.message);throw e;}};
  if(!process.argv.includes('--nutrition-only'))try {
    await command('Page.navigate',{url:origin+'/#financials'});
    await wait(`!!document.querySelector('[data-screen="financials"]')&&!!document.querySelector('.fm-finance[data-figma-node]')&&document.body.innerText.includes('sample workspace')`);
    const accountsScreen = "document.querySelector('.finance-account-screen')";
    const accountFrame = id=>`(${accountsScreen})?.dataset.figmaNode===${JSON.stringify(id)}`;
    const accountFill=async(name,value)=>{await wait(`(()=>{const e=(${accountsScreen})?.querySelector('[name='+${JSON.stringify(name)}+']');if(!e)return false;e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value===${JSON.stringify(value)}})()`);};
    const accountCapture=async(name)=>{await delay(200);await wait(`innerWidth===390&&innerHeight===844&&document.documentElement.scrollWidth<=391&&!!(${accountsScreen})`);const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(out,'390x844-'+name+'.png'),Buffer.from(shot.data,'base64'));};
    await step('Accounts empty state via Financials',async()=>{await click('Accounts ›');await wait(accountFrame('21:1835'));await wait(`(${accountsScreen}).innerText.includes('No accounts yet')&&(${accountsScreen}).querySelector(':scope > button:last-child').disabled`);await accountCapture('qa-accounts-empty');});
    await step('Create two isolated accounts',async()=>{for(const [name,kind,amount] of [['QA Cash','Cash','100'],['QA Bank','Card','200']]){await click('+ Add account',accountsScreen);await wait(accountFrame('21:1881'));await accountFill('name',name);await accountFill('kind',kind);await accountFill('amount',amount);await accountCapture('qa-account-editor-'+kind);await click('Save account',accountsScreen);await wait(accountFrame('21:1835'));await wait(`!!(${accountsScreen}).querySelector(${JSON.stringify('[aria-label="Edit '+name+'"]')})`);}await accountCapture('qa-accounts-populated');});
    await step('Edit opening balance and preserve account identity',async()=>{const accountId=await evaluate(`JSON.parse(sessionStorage.getItem('adp-preview-document-v1:finance:')).accounts.find(a=>a.name==='QA Bank').id`);await click('Edit QA Bank',accountsScreen);await wait(accountFrame('21:1881'));await accountFill('amount','250');await click('Save account',accountsScreen);await wait(accountFrame('21:1835'));await wait(`(${accountsScreen}).querySelector('[aria-label="Edit QA Bank"]').innerText.includes('250,00')`);await wait(`JSON.parse(sessionStorage.getItem('adp-preview-document-v1:finance:')).accounts.find(a=>a.name==='QA Bank').id===${JSON.stringify(accountId)}`);await accountCapture('qa-accounts-edited');});
    await step('Cancel account edit and reject invalid opening balance',async()=>{await click('Edit QA Bank',accountsScreen);await wait(accountFrame('21:1881'));await accountFill('amount','1000000001');await wait(`!(${accountsScreen}).querySelector('form').checkValidity()`);await click('Save account',accountsScreen);await wait(accountFrame('21:1881'));await accountFill('amount','999');await click('Cancel',accountsScreen);await wait(accountFrame('21:1835'));await wait(`(${accountsScreen}).querySelector('[aria-label="Edit QA Bank"]').innerText.includes('250,00')`);});
    await step('Account persistence after reload',async()=>{await command('Page.reload');await wait(`!!document.querySelector('.fm-finance')`);await click('Accounts ›');await wait(accountFrame('21:1835'));await wait(`(${accountsScreen}).querySelector('[aria-label="Edit QA Bank"]')?.innerText.includes('250,00')&&!!(${accountsScreen}).querySelector('[aria-label="Edit QA Cash"]')`);await accountCapture('qa-accounts-reloaded');await click('‹ Financials',accountsScreen);await wait(`!!document.querySelector('.fm-finance')`);});
    await step('Create sample expense',async()=>{await click('Add transaction');await wait(`!!${dialog}`);await fill('amount','24.80');await fill('category','QA groceries');await fill('note','QA expense');await capture('qa-transaction-create');await click('Save',dialog);await wait(`!${dialog}&&document.body.innerText.includes('QA expense')`);});
    await step('Edit sample expense',async()=>{await wait(`(()=>{const b=[...document.querySelectorAll('.fm-finance button')].find(b=>b.textContent.includes('QA expense'));if(!b)return false;b.click();return true})()`);await wait(`!!${dialog}`);await fill('amount','25.50');await capture('qa-transaction-edit');await click('Save',dialog);await wait(`!${dialog}&&document.body.innerText.includes('25,50')`);});
    await step('Delete confirmation and cancel',async()=>{await wait(`(()=>{const b=[...document.querySelectorAll('.fm-finance button')].find(b=>b.textContent.includes('QA expense'));if(!b)return false;b.click();return true})()`);await click('Delete transaction…',dialog);await wait(`!!${dialog}&&${dialog}.innerText.includes('Removing this entry')`);await capture('qa-delete-confirmation');await click('Cancel',dialog);await wait(`!!${dialog}&&!!${dialog}.querySelector('[name=amount]')`);});
    await step('Confirm sample deletion',async()=>{await click('Delete transaction…',dialog);await click('Delete transaction',dialog);await wait(`!${dialog}&&!document.body.innerText.includes('QA expense')`);});
  }catch(e){checks.push({name:'Remaining dependent finance checks',status:'not completed',error:e.message});}
  // Only the rebuilt source has the R7 custom-range controls. Test independently
  // of finance so a finance failure cannot hide a nutrition regression.
  if(process.argv.includes('--source')&&!process.argv.includes('--finance-only'))try {
    await command('Page.navigate',{url:origin+'/#nutrition'});
    await wait(`!!document.querySelector('[data-screen="nutrition"]')&&!!document.querySelector('.one-preview-banner')&&!!document.querySelector('.fm-nutrition-dashboard')`);
    await step('Select a custom nutrition period',async()=>{
      await click('Custom');await wait(`!!document.querySelector('[aria-label="Nutrition period start"]')`);
      const range=await evaluate(`(()=>{const a=document.querySelector('[aria-label="Nutrition period start"]'),b=document.querySelector('[aria-label="Nutrition period end"]');return {start:a.value,end:b.value}})()`);
      if(Math.round((Date.parse(range.end)-Date.parse(range.start))/86400000)+1!==7)throw Error('Initial custom period must include seven dates.');
      await wait(`document.body.innerText.includes('of 7 days with logged food')`);
      const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(path.join(out,'390x844-nutrition-custom.png'),Buffer.from(shot.data,'base64'));
    });
    await step('Verify nutrient details use selected period',async()=>{
      await wait(`(()=>{const d=document.querySelector('.one-food-details');if(!d)return false;d.open=true;return d.innerText.includes('7-day period')})()`);
      await click('Day');await wait(`document.querySelector('.one-food-details')?.innerText.includes('selected day')&&!document.querySelector('[aria-label="Nutrition period start"]')`);
    });
    await step('Open saved foods and recipes',async()=>{
      await click('Saved foods');for(const name of ['Foods','Recipes']){await wait(`(()=>{const b=[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(name)}));if(!b)return false;b.click();return true})()`);await wait(`document.querySelector('[role=tab][aria-selected=true]')?.textContent.trim().startsWith(${JSON.stringify(name)})`);}
    });
  }catch(e){checks.push({name:'Remaining dependent nutrition checks',status:'not completed',error:e.message});}
  // R8: exercise the real task and calendar editors, and log measured steps.
  if(process.argv.includes('--source')&&!process.argv.includes('--finance-only')&&!process.argv.includes('--nutrition-only')){
    const setField=async(selector,value)=>await wait(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)return false;const proto=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value===${JSON.stringify(value)}})()`);
    const clickSelector=async(selector)=>await wait(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)return false;e.scrollIntoView({block:'center'});e.click();return true})()`);
    const goto=async(route)=>{await command('Page.navigate',{url:origin+'/#'+route});await wait(`!!document.querySelector('[data-screen="${route}"]')&&!!document.querySelector('.one-preview-banner')`);};
    try{
      await goto('my-tasks');
      await step('Create an academic task',async()=>{
        await clickSelector('[aria-label="Add task"]');await wait(`!!${dialog}`);
        await setField('[role=dialog] input[placeholder="What needs to get done?"]','QA mobile task');
        await capture('qa-task-create');await click('Save task',dialog);await wait(`!${dialog}`);
        await click('Tasks','document.querySelector(".one-content .v2-segments")');
        await wait(`!!document.querySelector('[aria-label="Complete QA mobile task"]')`);
      });
      await step('Complete task and filter completed records',async()=>{
        await clickSelector('[aria-label="Complete QA mobile task"]');
        await wait(`document.querySelector('[aria-label="Reopen QA mobile task"]')?.getAttribute('aria-checked')==='true'`);
        await click('Completed','document.querySelector(".one-content")');
        await wait(`!!document.querySelector('[aria-label="Reopen QA mobile task"]')`);
        await clickSelector('[aria-label="Reopen QA mobile task"]');
        await wait(`!document.querySelector('[aria-label="Reopen QA mobile task"]')`);
      });
    }catch(e){checks.push({name:'Remaining dependent task checks',status:'not completed',error:e.message});}
    try{
      await goto('home');await goto('my-tasks');
      await step('Record actual daily steps without marking the goal complete',async()=>{
        await click('Overview','document.querySelector(".one-content .v2-segments")');
        await clickSelector('[aria-label="Log actual daily steps"]');
        await wait(`!!document.querySelector('.my-steps-target [aria-label="Daily steps"]')`);
        await setField('.my-steps-target [aria-label="Daily steps"]','4321');
        await click('Save steps','document.querySelector(".my-steps-target")');
        await wait(`document.querySelector('.my-steps-target [aria-label="Saved daily steps"]')?.getAttribute('aria-valuenow')==='4321'`);
        await click('Overview','document.querySelector(".one-content .v2-segments")');
        await wait(`document.querySelector('[aria-label="Log actual daily steps"]')?.textContent.replace(/[^0-9/]/g,'').includes('4321/10000')`);
      });
    }catch(e){checks.push({name:'Remaining dependent habit checks',status:'not completed',error:e.message});}
    try{
      await goto('calendar');
      await step('Create a calendar event and verify its agenda entry',async()=>{
        await click('⚙ Prefs','document.querySelector(".fm-calendar-actions")');
        await click('Agenda','document.querySelector(".fm-calendar-options")');
        await click('⚙ Prefs','document.querySelector(".fm-calendar-actions")');
        const future=new Date(Date.now()+90*86400000).toISOString().slice(0,10);
        await setField('[aria-label="Jump to date"]',future);
        await click('Create','document.querySelector(".planner-tools")');await wait(`!!${dialog}`);
        await setField('[role=dialog] input[placeholder="What are you making time for?"]','QA calendar event');
        await wait(`document.querySelector('[role=dialog] input[type=date]')?.value===${JSON.stringify(future)}`);
        await wait(`(()=>{const f=[...document.querySelectorAll('[role=dialog] .field')].find(x=>x.querySelector('span')?.textContent==='Start time'),e=f?.querySelector('input');if(!e)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'03:15');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value==='03:15'})()`);
        // The start and end controls are separate labelled fields.
        await wait(`(()=>{const f=[...document.querySelectorAll('[role=dialog] .field')].find(x=>x.querySelector('span')?.textContent==='End time'),e=f?.querySelector('input');if(!e)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'03:45');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return e.value==='03:45'})()`);
        await capture('qa-calendar-create');await click('Save event',dialog);await wait(`!${dialog}&&!![...document.querySelectorAll('.planner-agenda-event')].find(b=>b.textContent.includes('QA calendar event'))`);
      });
    }catch(e){checks.push({name:'Remaining dependent calendar checks',status:'not completed',error:e.message});}
  }
  await writeFile(path.join(out,'mobile-interaction-report.json'),JSON.stringify(checks,null,2));
  if(checks.some(c=>c.status!=='passed'))process.exitCode=1;
  console.log('Saved screenshots and capture report to '+out);
  if(results.some(r=>r.status==='failed'))process.exitCode=1;
  }
  }
} finally {ws?.close();child.kill();await new Promise(resolve=>{if(child.exitCode!==null)resolve();else{child.once('exit',resolve);setTimeout(resolve,2000).unref();}});await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});}
