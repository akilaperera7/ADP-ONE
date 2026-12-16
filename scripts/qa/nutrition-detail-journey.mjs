import assert from 'node:assert/strict';

// Only invoked after the existing dedicated Nutrition journey on its disposable Worker.
// Use the same fixture oats and never connect to a hosted origin.
export async function verifyNutritionDetails({page,call,route,capture,day,ownerB}){
  const state=async()=>(await call('fitness')).data;
  const button=(root,name)=>root.getByRole('button',{name,exact:true});
  const dialog=page.getByRole('dialog');
  const total=async n=>page.waitForFunction(n=>document.querySelector('[aria-label="Daily diary totals"] strong')?.textContent===n+' kcal',n);
  const water=async n=>page.waitForFunction(n=>document.querySelector('[data-testid=hydration-total]')?.textContent===n.toLocaleString('en-US')+' ml',n);
  const openDiary=async()=>{await page.getByRole('button',{name:/^Open food diary for /}).click();await page.getByRole('heading',{name:'Food diary',exact:true}).waitFor();};
  async function reachable(control){
    await control.scrollIntoViewIfNeeded();
    await control.waitFor({state:'visible'});
    const rect=await control.boundingBox(),v=page.viewportSize();
    const contained=rect&&rect.x>=-1&&rect.x+rect.width<=v.width+1&&rect.y>=-1&&rect.y+rect.height<=v.height+1;
    const modal=contained?null:await control.evaluate(el=>{
      const host=el.closest('[role="dialog"],[role="alertdialog"]');
      if(!host)return null;
      const style=getComputedStyle(host);
      return {rect:host.getBoundingClientRect().toJSON(),state:host.getAttribute('data-state'),detail:host.getAttribute('data-mobile-detail'),position:style.position,top:style.top,left:style.left,transform:style.transform,translate:style.translate,animation:style.animationName,scrollTop:host.scrollTop};
    });
    assert.ok(contained,'Control must be inside viewport after scrolling: '+JSON.stringify({rect,v,modal}));
  }
  async function focused(control,name){
    await reachable(control);await control.click();
    assert.equal(await control.evaluate(el=>document.activeElement===el),true,name+' focus');
    await capture(name,'current');
  }
  async function library(){await button(page,'Saved foods & recipes').click();await page.getByRole('tab',{name:/^Recipes/}).click();}
  try {
    for(const width of [390,320,402]){
      await page.setViewportSize({width,height:844});
      await route('nutrition');await page.reload();
      await page.getByRole('button',{name:/^Open food diary for /}).waitFor();
      const prefix='agent02-'+width, name='QA recipe '+width;
      const expand=button(page,'Expand ›');
      await expand.click();
      const micro=page.locator('.nutrition-micros-screen');
      await micro.getByRole('heading',{name:'Micronutrients',exact:true}).waitFor();
      const nutrient=label=>micro.locator('.detail-list-row').filter({has:page.getByText(label,{exact:true})}).locator('b');
      assert.match(await nutrient('Fiber').innerText(),/Not recorded/);
      assert.equal(await nutrient('Sodium').innerText(),'Not recorded');
      await capture(prefix+'-micros-empty');
      await button(micro,'‹ Nutrition').click();
      await library();
      await button(page,'New recipe').click();
      await dialog.getByRole('heading',{name:'Create recipe',exact:true}).waitFor();
      const recipeName=dialog.getByLabel('Recipe name',{exact:true});
      await focused(recipeName,prefix+'-recipe-focus');
      await recipeName.fill(name);
      await dialog.getByLabel('Number of portions',{exact:true}).fill('2');
      await dialog.getByRole('combobox',{name:'Ingredient',exact:true}).click();
      await page.getByRole('option',{name:/Fixture oats/}).click();
      await button(dialog,'Add ingredient').click();
      const amount=dialog.getByLabel('Amount (g)',{exact:true});
      await amount.fill('100');
      await dialog.getByLabel('Notes',{exact:true}).fill('Disposable recipe UI fixture');
      assert.match(await dialog.locator('.recipe-totals').innerText(),/Per portion\s+100 kcal/);
      const save=button(dialog,'Save recipe');
      await reachable(save);await capture(prefix+'-recipe-create','current');await save.click();
      await dialog.waitFor({state:'hidden'});
      const card=page.locator('.one-food-recipe-card').filter({hasText:name});
      await card.waitFor();
      const recipe=(await state()).recipes.find(r=>r.name===name);
      assert.ok(recipe);assert.equal(recipe.portions,2);assert.equal(recipe.ingredients[0].quantity,100);
      await button(card,'Log a portion').click();
      const portion=dialog.locator('fieldset input');
      await portion.fill('2');await focused(portion,prefix+'-portion-focus');
      await reachable(button(dialog,/^(Add to diary|Save entry)$/));await capture(prefix+'-portion-log','current');
      await button(dialog,/^(Add to diary|Save entry)$/).click();await dialog.waitFor({state:'hidden'});
      let entry=(await state()).entries.find(e=>e.recipeId===recipe.id);
      assert.ok(entry);assert.deepEqual([entry.quantity,entry.calories,entry.protein,entry.fiber],[2,200,10,3]);
      await button(card,'Edit '+name).click();
      await dialog.getByRole('heading',{name:'Edit recipe',exact:true}).waitFor();
      await dialog.getByLabel('Number of portions',{exact:true}).fill('4');
      await reachable(save);await capture(prefix+'-recipe-edit','current');await save.click();await dialog.waitFor({state:'hidden'});
      const after=await state();
      assert.equal(after.recipes.find(r=>r.id===recipe.id).portions,4);
      assert.deepEqual(after.entries.find(e=>e.id===entry.id),entry,'Recipe edits cannot rewrite historical entries');
      await page.reload();await openDiary();await total(200);
      await button(page,'Edit '+name).click();await portion.fill('1');
      await focused(portion,prefix+'-portion-edit-focus');
      await reachable(button(dialog,/^(Add to diary|Save entry)$/));await capture(prefix+'-portion-edit','current');await button(dialog,/^(Add to diary|Save entry)$/).click();
      await total(100);
      entry=(await state()).entries.find(e=>e.id===entry.id);
      assert.deepEqual([entry.quantity,entry.calories,entry.protein,entry.fiber],[1,100,5,1.5],'Historical portion scales its saved snapshot, not updated recipe');
      await page.reload();await openDiary();await total(100);
      await page.getByRole('tabpanel').getByRole('button',{name:'Nutrition',exact:true}).click();
      await expand.click();await micro.waitFor();
      assert.match(await nutrient('Fiber').innerText(),/^1[.,]5 g/);
      assert.equal(await nutrient('Sodium').innerText(),'Not recorded');
      await capture(prefix+'-micros-populated');
      await button(micro,'‹ Nutrition').click();
      await openDiary();
      await button(page,'Delete '+name).click();
      const alert=page.getByRole('alertdialog');
      await reachable(button(alert,'Remove'));await capture(prefix+'-portion-remove','current');
      await button(alert,'Remove').click();await total(0);
      assert.equal((await state()).entries.length,0);
      await page.getByRole('tabpanel').getByRole('button',{name:'Nutrition',exact:true}).click();
      await water(1000);
      await button(page,'Add water').click();
      for(const n of [250,500,750])await reachable(button(dialog,'+ '+n+' ml'));
      await capture(prefix+'-hydration-sheet','current');
      await button(dialog,'+ 500 ml').click();await water(1500);
      await dialog.getByText('Water entries · 3',{exact:true}).click();
      await dialog.getByRole('button',{name:/Remove water entry .*500 ml/}).click();
      await reachable(button(dialog,'Confirm removal'));await capture(prefix+'-hydration-remove','current');
      await button(dialog,'Confirm removal').click();await water(1000);
      await button(dialog,'Close').click();await dialog.waitFor({state:'hidden'});
      await page.reload();await water(1000);
      const saved=await call('hydration?date='+day()+'&expectedOwner='+ownerB);
      assert.equal(saved.totalMl,1000);assert.equal(saved.entries.length,2);
      console.log('PASS Agent 02 '+width+'px recipe create/edit, historical portion snapshot, empty/populated micronutrients, hydration add/remove/reload and focused control reachability');
    }
  } finally {await page.setViewportSize({width:390,height:844});}
}
