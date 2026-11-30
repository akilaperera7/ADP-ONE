// Run with the canonical Playwright package and browser versions.
// Driver: xvfb-run -a sh -c 'openbox & exec node scripts/qa/probe-native-visibility.mjs'
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {chromium,webkit}=await import(pathToFileURL(process.env.ADP_PLAYWRIGHT).href);
const x=(...args)=>execFileSync('xdotool',args,{encoding:'utf8',timeout:5000}).trim();
const chromiumFlags=['--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'];
const cases=[
  [chromium,'protocol-default',[]],
  [chromium,'protocol-native-backgrounding',chromiumFlags],
  [chromium,'x11-tab-switch',chromiumFlags],
  [chromium,'x11-minimize',chromiumFlags],
  [webkit,'protocol-default',[]],
  [webkit,'x11-minimize',[]],
];

let failures=0;
for(const [engine,mode,ignoreDefaultArgs] of cases){
  let browser,page;
  const label=engine.name()+' '+mode;
  try{
    browser=await engine.launch({headless:false,ignoreDefaultArgs});
    const context=await browser.newContext();
    page=await context.newPage();
    const title='ADP visibility probe '+engine.name()+' '+mode;
    await page.setContent('<title>'+title+'</title><p>Visibility probe</p>');
    await page.bringToFront();
    assert.equal(await page.evaluate(()=>document.visibilityState),'visible');
    await page.evaluate(()=>{
      window.probeEvents=[];
      document.addEventListener('visibilitychange',event=>{
        window.probeEvents.push({state:document.visibilityState,trusted:event.isTrusted});
      });
    });
    let foreground;
    if(mode==='x11-tab-switch'){
      const popup=context.waitForEvent('page');
      await page.evaluate(()=>{window.open('about:blank','_blank');});
      const other=await popup;
      await other.setContent('<title>ADP visibility probe alternate tab</title>');
      const id=x('search','--onlyvisible','--name','ADP visibility probe alternate tab').split('\n');
      assert.equal(id.length,1,'one X11 window for the alternate tab');
      x('windowactivate','--sync',id[0]);
      foreground=()=>x('key','--clearmodifiers','ctrl+shift+Tab');
    }else if(mode==='x11-minimize'){
      const id=x('search','--onlyvisible','--name',title).split('\n');
      assert.equal(id.length,1,'one X11 window for the measured page');
      x('windowactivate','--sync',id[0]);
      x('windowminimize','--sync',id[0]);
      foreground=()=>{
        x('windowmap','--sync',id[0]);
        x('windowactivate','--sync',id[0]);
      };
    }else{
      const other=await context.newPage();
      await other.goto('about:blank');
      await other.bringToFront();
      foreground=()=>page.bringToFront();
    }
    const waitFor=state=>page.waitForFunction(
      state=>document.visibilityState===state&&window.probeEvents.some(event=>event.trusted&&event.state===state),
      state,{polling:100,timeout:5000});
    await waitFor('hidden');
    await foreground();
    await waitFor('visible');
    assert.deepEqual(await page.evaluate(()=>window.probeEvents),[
      {state:'hidden',trusted:true},{state:'visible',trusted:true},
    ]);
    console.log('PASS '+label);
  }catch(error){
    failures++;
    const observation=await page?.evaluate(()=>({state:document.visibilityState,events:window.probeEvents})).catch(()=>undefined);
    console.error('FAIL '+label,error.message,observation);
  }finally{
    await browser?.close();
  }
}
process.exitCode=failures?1:0;
