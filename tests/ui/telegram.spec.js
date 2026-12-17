import {test,expect} from '@playwright/test';
import fs from 'node:fs';
test('Telegram setup verifies, saves paused, tests and activates only on confirmation',async({page})=>{
 test.skip(process.env.TEST_REAL_ADMIN!=='1','Requires local administrator credentials; Telegram and writes are mocked');
 let state={configured:false},sent=0,saves=0;
 await page.route('**/rest/v1/rpc/nexo_telegram_state',r=>r.fulfill({json:state}));
 await page.route('**/rest/v1/rpc/nexo_telegram_save',r=>{const b=r.request().postDataJSON();saves++;state={configured:true,destination:b.p_destination,bot_username:b.p_username,enabled:b.p_enabled,send_time:b.p_time,manual_status:b.p_enabled?state.manual_status:null};return r.fulfill({json:null})});
 await page.route('**/functions/v1/nexo-telegram',r=>{const b=r.request().postDataJSON();if(b.action==='verify')return r.fulfill({json:{bot:{username:'nexo_mock_bot'}}});if(b.action==='discover')return r.fulfill({json:{chats:[{id:'123',name:'Chat de prueba',type:'private'}],notice:''}});if(b.action==='destination')return r.fulfill({json:{chat:{id:'123',name:'Chat de prueba'}}});expect(b.action).toBe('test_report');expect(b.confirm).toBe(true);sent++;state.manual_status='Aceptado por el proveedor';return r.fulfill({json:{status:state.manual_status}})});
 await page.setViewportSize({width:1440,height:1000});await page.goto('/#telegram');
 await page.getByLabel('Usuario o correo',{exact:true}).fill('adminnexo@example.invalid');await page.getByLabel('Contraseña',{exact:true}).fill(fs.readFileSync('.nexo-access.txt','utf8').match(/Contraseña inicial: (\S+)/)[1]);await page.getByRole('button',{name:'Entrar',exact:true}).click();
 const box=page.locator('#telegram');await expect(box.getByRole('heading',{name:'Conectar Telegram'})).toBeVisible();
 const manual=box.getByRole('button',{name:'Enviar reporte de prueba ahora'}),daily=box.getByRole('button',{name:'Activar reporte diario'});await expect(manual).toBeDisabled();await expect(daily).toBeDisabled();
 await box.getByLabel('Token de Telegram',{exact:true}).fill('123456:'+('A'.repeat(35)));await box.getByRole('button',{name:'Comprobar bot',exact:true}).click();await expect(box.getByRole('link',{name:'Abrir mi bot y pulsar Iniciar'})).toHaveAttribute('href',/nexo_mock_bot/);
 await box.getByRole('button',{name:'Buscar mis chats de Telegram'}).click();await box.getByRole('button',{name:'Chat de prueba · 123'}).click();await expect(box.getByRole('button',{name:'Guardar conexión en pausa'})).toBeDisabled();await box.getByLabel('Tengo permiso',{exact:false}).check();await box.getByRole('button',{name:'Guardar conexión en pausa'}).click();await expect(box.getByText('Conectado · envío diario en pausa',{exact:true})).toBeVisible();await expect(box.getByLabel('Token de Telegram',{exact:true})).toHaveValue('');expect(sent).toBe(0);expect(saves).toBe(1);
 await box.getByLabel('Autorizo enviar ahora',{exact:false}).check();await manual.click();await expect(box.getByText('Telegram aceptó el reporte.',{exact:false})).toBeVisible();await expect(daily).toBeDisabled();expect(sent).toBe(1);
 await box.getByLabel('Autorizo enviar ahora',{exact:false}).check();await daily.click();await expect(box.getByText('Conectado · envío diario activo',{exact:true})).toBeVisible();expect(saves).toBe(2);expect(sent).toBe(1);
 await page.setViewportSize({width:390,height:844});await box.scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.screenshot({path:'test-results/telegram-mobile.png',fullPage:true});
});
