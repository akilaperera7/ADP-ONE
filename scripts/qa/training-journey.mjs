import assert from 'node:assert/strict';

// Reuses the existing disposable Worker/Chromium harness. No live accounts.
export async function verifyTraining({page,call,route,capture,ownerA,ownerB,switchOwner,variant=''}){
  const planId='agent03-plan'+variant;
  const planName='QA Training'+variant;
  const state=async(id=ownerA)=>(await call('fitness',undefined,id)).data;
  const initial=await state();
  const exercise=initial.exercises[0];
  assert.ok(exercise,'Fixture exercise catalog must be seeded');
  const plan={id:planId,name:planName,description:'Synthetic regression fixture',days:[0,1,2,3,4,5,6],cardioMinutes:0,exercises:[{id:'agent03-slot'+variant,exerciseId:exercise.id,sets:2,reps:10,weight:0,rest:120,notes:'QA exercise notes',rpe:null,rir:null}]};
  await call('fitness',{action:'save',collection:'routines',value:plan},ownerA);
  assert.equal((await state()).routines.find(r=>r.id===planId)?.name,planName,'Fixture routine must exist for owner A');
  assert.equal((await state(ownerB)).routines.some(r=>r.id===planId),false,'Fixture routine must not exist for owner B');
  await route('training');
  // Direct Worker writes bypass the mounted FitnessProvider. A hash-only route does not refresh its data.
  await page.reload();
  await page.getByRole('heading',{name:'Training',exact:true}).waitFor();
  await capture('agent03-training');
  // Select our exact fixture plan rather than relying on whichever routine is featured.
  await route('training-tools?routine='+encodeURIComponent(planId));
  await page.getByRole('heading',{name:planName,exact:true}).waitFor();
  await capture('agent03-plan');
  await page.getByRole('button',{name:'Start workout',exact:true}).click();
  const weight=page.getByRole('textbox',{name:exercise.name+', set 1, weight kg',exact:true});
  const reps=page.getByRole('textbox',{name:exercise.name+', set 1, reps',exact:true});
  if(variant){
    await weight.scrollIntoViewIfNeeded();await weight.click();
    const rect=await weight.boundingBox(),view=page.viewportSize();
    assert.ok(rect&&rect.x>=-1&&rect.x+rect.width<=view.width+1&&rect.y>=-1&&rect.y+rect.height<=view.height+1,'Weight input must be reachable');
    assert.equal(await weight.evaluate(el=>document.activeElement===el),true);
    await capture('agent02-weight-focused','current');
  }
  await weight.fill('40');await reps.fill('8');
  const completed=page.getByRole('checkbox',{name:exercise.name+', set 1, complete',exact:true});
  await completed.click();
  assert.equal(await completed.getAttribute('aria-checked'),'true');
  await page.getByLabel('Rest timer',{exact:true}).waitFor();
  await capture('agent03-active-workout');
  await page.getByRole('button',{name:'Skip',exact:true}).click();
  // Establish a confirmed active revision before deliberately entering an invalid field.
  // This makes the reload test independent of the autosave debounce/initial POST timing.
  await page.getByText('All changes saved',{exact:true}).waitFor({timeout:20000});
  const activeBeforeReload=(await state()).workouts.filter(w=>w.templateId===planId&&w.status==='active');
  assert.equal(activeBeforeReload.length,1);
  await page.getByRole('button',{name:'Workout options',exact:true}).click();
  await page.getByText('Show optional RPE and RIR',{exact:true}).click();
  await page.keyboard.press('Escape');
  const rpe=page.getByRole('textbox',{name:exercise.name+', set 1, RPE',exact:true});
  await rpe.fill('11');
  assert.equal(await rpe.getAttribute('aria-invalid'),'true');
  await page.reload();
  await rpe.waitFor();
  assert.equal(await rpe.inputValue(),'11','Invalid optional value must survive reload and remain editable');
  await rpe.fill('8');
  assert.equal(await weight.inputValue(),'40');
  assert.equal(await reps.inputValue(),'8');
  await page.getByRole('button',{name:'Finish workout',exact:true}).click();
  if(variant){
    const confirm=page.getByRole('button',{name:'Finish and save',exact:true});
    await confirm.scrollIntoViewIfNeeded();
    await capture('agent02-finish-confirmation','current');
  }
  await page.getByRole('button',{name:'Finish and save',exact:true}).click();
  await page.getByRole('heading',{name:'Workout complete',exact:true}).waitFor({timeout:20000});
  await capture('agent03-workout-completion');
  const finished=(await state()).workouts.filter(w=>w.templateId===planId);
  assert.equal(finished.length,1,'Completion must not duplicate the session');
  assert.equal(finished[0].status,'completed');
  assert.equal(finished[0].id,activeBeforeReload[0].id,'Reload/finish must reuse the original workout identity');
  const sets=finished[0].exercises.flatMap(e=>e.sets).filter(s=>s.completed);
  assert.equal(sets.length,1);
  assert.equal(sets[0].weight*sets[0].reps,320);
  assert.equal(sets[0].rpe,8);
  await page.getByRole('button',{name:'View workout history',exact:true}).click();
  await page.getByText(planName,{exact:true}).first().waitFor();
  await capture('agent03-history');
  await route('progress');
  await page.getByRole('heading',{name:'Progress',exact:true}).waitFor();
  for(const label of ['Week','30D','90D','6M','1Y','All']){
    await page.getByRole('tab',{name:label,exact:true}).click();
    await page.getByText('Muscle distribution',{exact:true}).waitFor();
    await capture('agent03-progress-'+label.toLowerCase());
  }
  await switchOwner(ownerB);
  assert.equal((await state(ownerB)).workouts.some(w=>w.id===finished[0].id),false);
  await route('training');
  await page.getByRole('heading',{name:'Training',exact:true}).waitFor();
  assert.equal(await page.getByText(planName,{exact:true}).count(),0);
  await switchOwner(ownerA);
  await route('training');
  await route('training-tools?routine='+encodeURIComponent(planId));
  await page.getByRole('heading',{name:planName,exact:true}).waitFor();
  await page.getByRole('button',{name:'Start workout',exact:true}).click();
  await page.getByText('All changes saved',{exact:true}).waitFor({timeout:20000});
  await page.getByRole('button',{name:'Workout options',exact:true}).click();
  await page.getByRole('button',{name:'Discard this session',exact:true}).click();
  await page.getByRole('button',{name:'Discard session',exact:true}).click();
  await page.getByRole('heading',{name:'Training',exact:true}).waitFor();
  assert.deepEqual((await state()).workouts.filter(w=>w.templateId===planId).map(w=>w.id),[finished[0].id]);
  console.log('PASS synthetic Training: start, rest, reload with invalid effort, finish, volume inputs, history, six periods, profile isolation, discard');
}
