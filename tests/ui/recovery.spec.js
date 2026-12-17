import {test,expect} from '@playwright/test';

test('password recovery requests are neutral and valid links change the password on submit',async({page})=>{
 const user={id:'e9fc283c-ea78-483d-bcc9-5eae6298f0d5',email:'fixture@cuentas.nexo.invalid',aud:'authenticated'};
 const accessToken='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.'+
  Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.signature';
 const session={access_token:accessToken,refresh_token:'test-refresh',expires_in:3600,token_type:'bearer',user};
 let verified=0,updated=0;
 await page.route('**/functions/v1/nexo-recovery',route=>{
  expect(route.request().postDataJSON()).toEqual({action:'request',login:'fixture',email:'fixture@example.test'});
  return route.fulfill({json:{requested:true}});
 });
 await page.route('**/auth/v1/verify',route=>{
  verified++;
  expect(route.request().postDataJSON()).toMatchObject({type:'recovery',token_hash:'fixture-token'});
  return route.fulfill({json:session});
 });
 await page.route('**/auth/v1/user',route=>{
  updated++;
  expect(route.request().postDataJSON()).toMatchObject({password:'Fixture-New-12345'});
  return route.fulfill({json:user});
 });
 await page.route('**/auth/v1/logout*',route=>route.fulfill({status:204}));
 await page.goto('/');
 await page.getByRole('button',{name:'Olvidé mi contraseña'}).click();
 await page.getByLabel('Usuario o correo de acceso').fill('fixture');
 await page.getByLabel('Correo de recuperación',{exact:true}).fill('fixture@example.test');
 await page.getByRole('button',{name:'Pedir enlace'}).click();
 await expect(page.getByText('Si los datos coinciden con una cuenta',{exact:false})).toBeVisible();
 await page.goto('/#restablecer=fixture-token');
 await expect(page.getByRole('heading',{name:'Elige una nueva contraseña'})).toBeVisible();
 expect(verified).toBe(0);
 await page.getByLabel('Nueva contraseña',{exact:true}).fill('Fixture-New-12345');
 await page.getByLabel('Repite la contraseña',{exact:true}).fill('Fixture-Different');
 await page.getByRole('button',{name:'Guardar nueva contraseña'}).click();
 await expect(page.getByText('Las contraseñas no coinciden.',{exact:true})).toBeVisible();
 expect(verified).toBe(0);
 await page.getByLabel('Repite la contraseña',{exact:true}).fill('Fixture-New-12345');
 await page.getByRole('button',{name:'Guardar nueva contraseña'}).click();
 await expect(page.getByText('Contraseña actualizada. Ya puedes iniciar sesión.',{exact:true})).toBeVisible();
 expect(verified).toBe(1);
 expect(updated).toBe(1);
 await page.getByRole('button',{name:'Volver al acceso'}).click();
 await expect(page.getByRole('button',{name:'Entrar',exact:true})).toBeVisible();
 expect(new URL(page.url()).hash).toBe('');
});
