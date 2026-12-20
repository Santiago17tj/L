import React,{useEffect,useState} from 'react';
import {backend,listSpaces,loginEmail,membership,rpc} from './services/backend';
import {roles} from './Users';
import {RecoveryRequest,ResetPassword,VerifyRecoveryAddress} from './Recovery';

const invitationFromLocation=()=>new URLSearchParams(window.location.hash.slice(1)).get('invitar');
function recoveryFromLocation(){
 const params=new URLSearchParams(window.location.hash.slice(1));
 const reset=params.get('restablecer');
 if(reset)return {mode:'reset',token:reset};
 const verify=params.get('confirmar-correo');
 return verify?{mode:'verify',token:verify}:null;
}

export default function Access({children,onDemo,onPersonal}){
 const [session,setSession]=useState(null);
 const [loading,setLoading]=useState(Boolean(backend));
 const [invitation,setInvitation]=useState(invitationFromLocation);
 const [recoveryLink,setRecoveryLink]=useState(recoveryFromLocation);
 const [requestRecovery,setRequestRecovery]=useState(false);

 useEffect(()=>{
  if(!backend)return;
  const {data:{subscription}}=backend.auth.onAuthStateChange((_event,next)=>{
   setSession(next);
   setLoading(false);
  });
  return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  const update=()=>{
   setInvitation(invitationFromLocation());
   setRecoveryLink(recoveryFromLocation());
  };
  window.addEventListener('hashchange',update);
  return ()=>window.removeEventListener('hashchange',update);
 },[]);

 function dismissInvitation(){
  window.history.replaceState(null,'',window.location.pathname+window.location.search);
  setInvitation(null);
 }
 function dismissRecovery(){
  window.history.replaceState(null,'',window.location.pathname+window.location.search);
  setRecoveryLink(null);
  setRequestRecovery(false);
 }
 if(loading)return <main className="access" role="status">Comprobando sesión…</main>;
 if(backend&&recoveryLink?.mode==='reset')return <ResetPassword token={recoveryLink.token} onBack={dismissRecovery}/>;
 if(session?.user&&recoveryLink?.mode==='verify')return <VerifyRecoveryAddress token={recoveryLink.token} onBack={dismissRecovery}/>;
 if(backend&&requestRecovery&&!session?.user)return <RecoveryRequest onBack={()=>setRequestRecovery(false)}/>;
 if(session?.user)return <WorkspaceAccess key={session.user.id} user={session.user} invitation={invitation} onDismiss={dismissInvitation}>{children}</WorkspaceAccess>;
 return <Login onDemo={onDemo} onPersonal={onPersonal} onRecover={()=>setRequestRecovery(true)} online={Boolean(backend)} invited={Boolean(invitation)} verifying={recoveryLink?.mode==='verify'}/>;
}

function WorkspaceAccess({user,invitation,onDismiss,children}){
 const storageKey='nexo-last-space:'+user.id;
 const [spaces,setSpaces]=useState([]);
 const [legacy,setLegacy]=useState(null);
 const [selection,setSelection]=useState('');
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [loadError,setLoadError]=useState('');
 const [chooser,setChooser]=useState(false);
 const [busy,setBusy]=useState(false);
 const [preview,setPreview]=useState(undefined);
 const [spaceName,setSpaceName]=useState('');
 const [display,setDisplay]=useState(user.email?.split('@')[0]||'');

 function choose(id){
  setSelection(id);
  setChooser(false);
  try{localStorage.setItem(storageKey,id)}catch{}
 }
 async function load(preferred){
  setLoading(true);
  setLoadError('');
  try{
   const [items,original]=await Promise.all([listSpaces(user.id),membership()]);
   setSpaces(items);
   setLegacy(original);
   const valid=items.some(space=>space.id===preferred)||(preferred==='legacy'&&original);
   choose(valid?preferred:original?'legacy':items.find(space=>space.owner_id===user.id)?.id||items[0]?.id||'');
  }catch(problem){setLoadError(problem.message)}finally{setLoading(false)}
 }
 useEffect(()=>{
  let last='';
  try{last=localStorage.getItem(storageKey)||''}catch{}
  load(last);
 },[user.id]);

 useEffect(()=>{
  if(!invitation)return;
  let active=true;
  setPreview(undefined);
  rpc('nexo_cloud_invite_preview',{p_token:invitation})
   .then(value=>{if(active)setPreview(value)})
   .catch(()=>{if(active)setPreview(null)});
  return ()=>{active=false};
 },[invitation]);

 async function create(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  try{
   const id=await rpc('nexo_cloud_create',{p_name:spaceName.trim(),p_display:display.trim()});
   await load(id);
  }catch(problem){setError(problem.message)}finally{setBusy(false)}
 }

 async function accept(event){
  event.preventDefault();
  setBusy(true);
  setError('');
  try{
   const id=await rpc('nexo_cloud_invite_accept',{p_token:invitation,p_display:display.trim()});
   onDismiss();
   await load(id);
  }catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 const current=selection==='legacy'?legacy:spaces.find(space=>space.id===selection);
 const ownerSpace=spaces.find(space=>space.owner_id===user.id);

 if(invitation)return <main className="access"><form onSubmit={accept}>
  <h1>Invitación a un equipo</h1>
  {preview===undefined&&<p role="status">Comprobando invitación…</p>}
  {preview===null&&<p role="status">La invitación venció, fue revocada o ya se utilizó.</p>}
  {preview&&<><p>{preview.space} · {preview.team} · {roles[preview.role]}</p>
   <label>Tu nombre visible<input required minLength={2} maxLength={100} value={display} onChange={e=>setDisplay(e.target.value)}/></label>
   <button className="primary full" disabled={busy}>Aceptar invitación</button>
  </>}
  <p role="alert">{error}</p>
  <button className="secondary full" type="button" onClick={()=>{setError('');onDismiss()}}>Volver a mis espacios</button>
 </form></main>;

 if(loading)return <main className="access" role="status">Cargando tus espacios…</main>;
 if(loadError)return <main className="access">
  <p role="alert">{loadError}</p><button onClick={()=>load(selection)}>Reintentar</button>
  <button onClick={()=>backend.auth.signOut()}>Cerrar sesión</button>
 </main>;
 if(current&&!chooser){
  const member=selection==='legacy'?current:{...current,spaceId:current.id,user};
  return children(member,()=>setChooser(true));
 }
 return <main className="access"><form onSubmit={create}>
  <h1>Mis espacios</h1>
  <div className="space-choices">
   {legacy&&<button type="button" className="secondary full" onClick={()=>choose('legacy')}>Organización original</button>}
   {spaces.map(space=><button type="button" className="secondary full" key={space.id} onClick={()=>choose(space.id)}>
    {space.name} · {roles[space.role]}
   </button>)}
  </div>
  {!ownerSpace&&<>
   <h2>Crea tu espacio en la nube</h2>
   <label>Nombre del espacio<input required minLength={2} maxLength={80} value={spaceName} onChange={e=>setSpaceName(e.target.value)}/></label>
   <label>Tu nombre visible<input required minLength={2} maxLength={100} value={display} onChange={e=>setDisplay(e.target.value)}/></label>
   <button className="primary full" disabled={busy}>Crear espacio</button>
  </>}
  <p role="alert">{error}</p>
  <button type="button" className="secondary full" onClick={()=>backend.auth.signOut()}>Cerrar sesión</button>
 </form></main>;
}

function Login({onDemo,onPersonal,onRecover,online,invited,verifying}){
 const [signup,setSignup]=useState(false);
 const [account,setAccount]=useState('');
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');

 async function submit(event){
  event.preventDefault();
  setBusy(true);
  setMessage('');
  try{
   const email=loginEmail(account);
   if(signup){
    const {error}=await backend.functions.invoke('nexo-signup',{body:{username:account,password}});
    if(error){
     const problem=await error.context?.json?.().catch(()=>null);
     throw Error(problem?.error||'No se pudo crear la cuenta. Intenta de nuevo.');
    }
   }
   const {error}=await backend.auth.signInWithPassword({email,password});
   if(error)throw Error(signup?'La cuenta se creó. Entra con tu usuario y contraseña.':'Revisa el usuario o correo y la contraseña.');
  }catch(problem){setMessage(problem.message)}finally{setBusy(false)}
 }
 return <main className="access"><form onSubmit={submit}>
  <h1>Nexo Gestión</h1>
  <p>{verifying?'Entra a tu cuenta para confirmar el correo de recuperación.':invited?'Entra o crea una cuenta para aceptar la invitación.':'Organiza personas, equipos y actividades.'}</p>
  {online&&<>
   <h2>{signup?'Crea tu cuenta':'Entra a tu espacio'}</h2>
   <label>{signup?'Nombre de usuario':'Usuario o correo'}<input required autoComplete="username" maxLength={signup?30:254} minLength={signup?4:undefined} pattern={signup?'[a-zA-Z0-9][a-zA-Z0-9_\\-]{3,29}':undefined} value={account} onChange={e=>setAccount(e.target.value)}/></label>
   <label>Contraseña<input required minLength={signup?12:undefined} maxLength={signup?72:undefined} autoComplete={signup?'new-password':'current-password'} type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
   {signup&&<p>Usa letras sin tilde, números, guion o guion bajo. Puedes vincular un correo de recuperación en Configuración.</p>}
   <p role="alert">{message}</p>
   <button className="primary full" disabled={busy}>{busy?'Un momento…':signup?'Crear cuenta':'Entrar'}</button>
   {!verifying&&<button className="secondary full" type="button" disabled={busy} onClick={()=>{setSignup(!signup);setMessage('');setPassword('')}}>{signup?'Ya tengo cuenta':'Crear una cuenta'}</button>}
   {!signup&&!verifying&&<button className="secondary full" type="button" disabled={busy} onClick={onRecover}>Olvidé mi contraseña</button>}
  </>}
  {!invited&&!verifying&&<div className="access-personal">
   <button className="secondary full" type="button" onClick={onPersonal}>Abrir espacio personal</button>
   <p>El espacio sin cuenta se guarda en este navegador.</p>
   <button className="secondary full" type="button" onClick={onDemo}>Ver simulación con datos ficticios</button>
   <a className="secondary full" href="/manual.html" target="_blank" rel="noopener noreferrer" style={{textDecoration:'none',textAlign:'center'}}>Ver guía interactiva de uso</a>
  </div>}
 </form></main>;
}

