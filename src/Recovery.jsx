import React,{useEffect,useState} from 'react';
import {backend,recovery,recoveryClient} from './services/backend';

export function RecoverySettings(){
 const [status,setStatus]=useState(null);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');

 useEffect(()=>{
  let active=true;
  recovery('status').then(data=>{if(active)setStatus(data)})
   .catch(error=>{if(active)setMessage(error.message)});
  return ()=>{active=false};
 },[]);

 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setMessage('');
  try{
   await recovery('prepare',{email,password});
   setPassword('');
   setMessage('Abre el enlace que enviamos para confirmar tu correo.');
  }catch(error){setMessage(error.message)}finally{setBusy(false)}
 }

 return <form className="account-form" onSubmit={submit}>
  <h3>Correo de recuperación</h3>
  {status?.email&&<p>Correo verificado: <strong>{status.email}</strong></p>}
  {!status&&!message&&<p>Consultando el correo de recuperación…</p>}
  {status?.available===false&&<p>El servicio de correo está pendiente de configuración.</p>}
  {status?.available&&<>
   <p>Vincula un buzón al que puedas acceder si olvidas tu contraseña.</p>
   <label>{status.email?'Nuevo correo de recuperación':'Correo para recuperar contraseña'}
    <input required type="email" autoComplete="email" maxLength={254} value={email} onChange={event=>setEmail(event.target.value)}/>
   </label>
   <label>Contraseña actual para confirmar
    <input required type="password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)}/>
   </label>
   <button className="secondary" disabled={busy}>Enviar enlace de confirmación</button>
  </>}
  <p role="status">{message}</p>
 </form>;
}

export function RecoveryRequest({onBack}){
 const [login,setLogin]=useState('');
 const [email,setEmail]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');

 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setMessage('');
  try{
   await recovery('request',{login,email});
   setMessage('Si los datos coinciden con una cuenta, recibirás un enlace. Revisa también el correo no deseado.');
  }catch(error){setMessage(error.message)}finally{setBusy(false)}
 }
 return <main className="access"><form onSubmit={submit}>
  <h1>Recuperar contraseña</h1>
  <p>Escribe tu usuario y el correo que verificaste en Configuración.</p>
  <label>Usuario o correo de acceso
   <input required autoComplete="username" maxLength={254} value={login} onChange={event=>setLogin(event.target.value)}/>
  </label>
  <label>Correo de recuperación
   <input required type="email" autoComplete="email" maxLength={254} value={email} onChange={event=>setEmail(event.target.value)}/>
  </label>
  <p role="status">{message}</p>
  <button className="primary full" disabled={busy}>Pedir enlace</button>
  <button className="secondary full" type="button" onClick={onBack}>Volver al acceso</button>
 </form></main>;
}

export function VerifyRecoveryAddress({token,onBack}){
 const [busy,setBusy]=useState(false);
 const [verified,setVerified]=useState(false);
 const [message,setMessage]=useState('');

 async function submit(event){
  event.preventDefault();
  setBusy(true);
  try{
   await recovery('verify',{token});
   setVerified(true);
   setMessage('Correo de recuperación confirmado.');
  }catch(error){setMessage(error.message)}finally{setBusy(false)}
 }
 return <main className="access"><form onSubmit={submit}>
  <h1>Confirma tu correo de recuperación</h1>
  <p role="status">{message}</p>
  {!verified&&<button className="primary full" disabled={busy}>Confirmar correo</button>}
  <button className="secondary full" type="button" onClick={onBack}>Volver a Nexo</button>
 </form></main>;
}

export function ResetPassword({token,onBack}){
 const [client]=useState(recoveryClient);
 const [verifiedUser,setVerifiedUser]=useState(null);
 const [password,setPassword]=useState('');
 const [repeat,setRepeat]=useState('');
 const [busy,setBusy]=useState(false);
 const [done,setDone]=useState(false);
 const [message,setMessage]=useState('');

 async function submit(event){
  event.preventDefault();
  if(password!==repeat){setMessage('Las contraseñas no coinciden.');return}
  if(new TextEncoder().encode(password).length>72){setMessage('La contraseña es demasiado larga.');return}
  setBusy(true);
  setMessage('');
  try{
   let userId=verifiedUser;
   if(!userId){
    const {data,error}=await client.auth.verifyOtp({type:'recovery',token_hash:token});
    if(error||!data.user)throw Error('El enlace venció o ya se utilizó. Pide uno nuevo.');
    userId=data.user.id;
    setVerifiedUser(userId);
   }
   const {error}=await client.auth.updateUser({password});
   if(error)throw Error('No se pudo guardar la contraseña. Elige una diferente e intenta de nuevo.');
   await client.auth.signOut({scope:'global'});
   const {data}=await backend.auth.getSession();
   if(data.session?.user.id===userId)await backend.auth.signOut({scope:'local'});
   setDone(true);
   setPassword('');
   setRepeat('');
   setMessage('Contraseña actualizada. Ya puedes iniciar sesión.');
  }catch(error){setMessage(error.message)}finally{setBusy(false)}
 }
 return <main className="access"><form onSubmit={submit}>
  <h1>Elige una nueva contraseña</h1>
  {!done&&<>
   <label>Nueva contraseña<input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={password} onChange={event=>setPassword(event.target.value)}/></label>
   <label>Repite la contraseña<input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={repeat} onChange={event=>setRepeat(event.target.value)}/></label>
  </>}
  <p role="status">{message}</p>
  {!done&&<button className="primary full" disabled={busy}>Guardar nueva contraseña</button>}
  <button className="secondary full" type="button" onClick={onBack}>Volver al acceso</button>
 </form></main>;
}
