import {test,expect} from '@playwright/test';
import {randomBytes} from 'node:crypto';

test('two new cloud accounts can collaborate while keeping their own spaces private',async({page,browser})=>{
 test.skip(!process.env.TEST_CLOUD_PREFIX,'Creates temporary accounts in the published app');
 test.setTimeout(90000);
 const prefix=process.env.TEST_CLOUD_PREFIX;
 const password='Cloud!'+randomBytes(20).toString('hex');
 const origin=process.env.TEST_BASE_URL;
 async function register(tab,url,username){
  await tab.goto(url);
  await tab.getByRole('button',{name:'Crear una cuenta',exact:true}).click();
  await tab.getByLabel('Nombre de usuario',{exact:true}).fill(username);
  await tab.getByLabel('Contraseña',{exact:true}).fill(password);
  await tab.getByRole('button',{name:'Crear cuenta',exact:true}).click();
 }
 async function go(tab,name){
  await tab.getByRole('complementary',{name:'Menú principal'}).getByRole('button',{name,exact:true}).click();
 }
 await page.setViewportSize({width:1400,height:900});
 await register(page,origin,prefix+'-a');
 await page.getByLabel('Nombre del espacio').fill('Espacio colaborativo de prueba');
 await page.getByLabel('Tu nombre visible').fill('Titular de prueba');
 await page.getByRole('button',{name:'Crear espacio',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Resumen',exact:true})).toBeVisible({timeout:15000});
 await go(page,'Actividades');
 await page.getByRole('button',{name:'Nueva actividad'}).click();
 await page.getByLabel('Nombre de actividad').fill('Actividad compartida de prueba');
 await page.getByRole('button',{name:'Guardar actividad'}).click();
 await expect(page.getByText('Actividad compartida de prueba',{exact:true})).toBeVisible();
 await page.reload();
 await go(page,'Actividades');
 await expect(page.getByText('Actividad compartida de prueba',{exact:true})).toBeVisible();
 await go(page,'Usuarios');
 const team=page.getByLabel('Equipo de la invitación');
 await team.selectOption({label:'General'});
 await page.getByLabel('Rol de la invitación').selectOption('reader');
 await page.getByRole('button',{name:'Generar enlace de invitación'}).click();
 const invitation=await page.getByLabel('Enlace de invitación').inputValue();

 const otherContext=await browser.newContext({viewport:{width:1400,height:900}});
 try{
  const guest=await otherContext.newPage();
  await register(guest,invitation,prefix+'-b');
  await expect(guest.getByText('Espacio colaborativo de prueba · General · Lector',{exact:true})).toBeVisible();
  await guest.getByLabel('Tu nombre visible').fill('Invitado de prueba');
  await guest.getByRole('button',{name:'Aceptar invitación'}).click();
  await go(guest,'Actividades');
  await expect(guest.getByText('Actividad compartida de prueba',{exact:true})).toBeVisible();
  await guest.getByRole('button',{name:'Mis espacios',exact:true}).click();
  await guest.getByLabel('Nombre del espacio').fill('Espacio privado de prueba');
  await guest.getByRole('button',{name:'Crear espacio',exact:true}).click();
  await go(guest,'Actividades');
  await expect(guest.getByText('Actividad compartida de prueba',{exact:true})).toHaveCount(0);
  await page.reload();
  await go(page,'Usuarios');
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Retirar acceso a Invitado de prueba'}).click();
  await expect(page.getByRole('status').filter({hasText:'Acceso retirado.'})).toBeVisible();
  await guest.reload();
  await guest.getByRole('button',{name:'Mis espacios',exact:true}).click();
  await expect(guest.getByRole('button',{name:'Espacio colaborativo de prueba · Lector',exact:true})).toHaveCount(0);
 }finally{
  await otherContext.close();
 }
});
