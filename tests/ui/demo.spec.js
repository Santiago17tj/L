import {test,expect} from '@playwright/test';
test('mobile menu scrolls independently and restores page position',async({page})=>{
 await page.setViewportSize({width:390,height:480});await page.goto('/');await page.getByRole('button',{name:'Ver simulación con datos ficticios'}).click();
 await expect(page.getByRole('heading',{name:'Resumen',exact:true})).toBeVisible();
 await page.evaluate(()=>window.scrollTo(0,120));const before=await page.evaluate(()=>window.scrollY);
 await page.getByRole('button',{name:'Abrir menú'}).click();await expect(page.locator('body')).toHaveCSS('position','fixed');
 const sidebar=page.getByRole('complementary',{name:'Menú principal'});await expect(sidebar).toBeVisible();await expect.poll(async()=>Math.round((await sidebar.boundingBox()).x)).toBe(0);
 await page.mouse.move(140,300);await page.mouse.wheel(0,600);await expect.poll(()=>sidebar.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>window.scrollY)).toBe(0);await page.screenshot({path:'test-results/menu-mobile.png'});
 await page.keyboard.press('Escape');await expect(page.locator('body')).not.toHaveCSS('position','fixed');expect(await page.evaluate(()=>window.scrollY)).toBe(before);
 await page.getByRole('button',{name:'Abrir menú'}).click();await sidebar.getByRole('button',{name:'Reportes',exact:true}).click();await expect(page.getByRole('heading',{name:'Compartir resumen'})).toBeVisible();
 await expect(sidebar).toBeHidden();
});
test('simulation CRUD and reports never write to the real server',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto('/');await page.getByRole('button',{name:'Ver simulación con datos ficticios'}).click();
 await expect(page.getByRole('heading',{name:'Resumen',exact:true})).toBeVisible();let writes=[];page.on('request',r=>{if(r.url().includes('supabase.co')&&r.method()!=='GET')writes.push(r.url())});
 await page.getByRole('button',{name:'Nuevo registro'}).click();await page.getByLabel('Nombre completo').fill('Contacto de simulación');await page.getByLabel('Teléfono',{exact:true}).fill('3000000000');await page.getByLabel('Correo electrónico').fill('simulacion@example.invalid');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Guardar registro'}).click();
 await page.getByRole('button',{name:'Personas',exact:true}).click();await page.getByLabel('Buscar personas').fill('Contacto de simulación');await expect(page.getByText('simulacion@example.invalid',{exact:true})).toBeVisible();
 page.on('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Eliminar Contacto de simulación',exact:true}).click();await expect(page.getByText('No encontramos registros para mostrar.')).toBeVisible();
 await page.getByRole('button',{name:'Reportes',exact:true}).click();await expect(page.getByRole('heading',{name:'Personas por equipo'})).toBeVisible();await expect(page.locator('.recharts-surface').first()).toBeVisible();await expect(page.locator('.report-tools pre')).toContainText('SIMULACIÓN');await expect(page.getByRole('link',{name:'WhatsApp',exact:true})).toHaveAttribute('href',/^https:\/\/wa.me\/\?text=/);
 await page.screenshot({path:'test-results/report-desktop.png',fullPage:true});await page.getByRole('button',{name:'Configuración',exact:true}).click();await expect(page.getByRole('heading',{name:'Envíos programados'})).toHaveCount(0);
 await page.getByRole('button',{name:'Salir de simulación',exact:true}).click();await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible();expect(writes).toEqual([]);
});
