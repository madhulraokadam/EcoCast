import {useWeatherLanguage} from './weatherLanguage';
import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import {UserRound} from 'lucide-react';
import {api} from './data';

type AuthConfig={configured:false}|{configured:true;url:string;publishableKey:string};

export function Account(){
  const {t}=useWeatherLanguage();
  const dialog=useRef<HTMLDialogElement>(null);
  const [account,setAccount]=useState<string|null>(null);
  const [mode,setMode]=useState<'login'|'signup'>('login');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [supabase,setSupabase]=useState<SupabaseClient|null>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'missing'|'error'>('loading');
  const [attempt,retry]=useState(0);

  useEffect(()=>{
    const controller=new AbortController();
    api<AuthConfig>('/auth/config',{signal:controller.signal})
      .then(config=>{
        if(controller.signal.aborted) return;
        if(config.configured){
          setSupabase(createClient(config.url,config.publishableKey));
          setStatus('ready');
        }else setStatus('missing');
      })
      .catch(()=>{if(!controller.signal.aborted) setStatus('error');});
    return ()=>controller.abort();
  },[attempt]);

  useEffect(()=>{
    const subscription=supabase?.auth.onAuthStateChange((_event,session)=>setAccount(session?.user.email??null));
    return ()=>subscription?.data.subscription.unsubscribe();
  },[supabase]);

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!supabase||busy) return;
    const form=new FormData(event.currentTarget);
    const credentials={email:String(form.get('email')).trim(),password:String(form.get('password'))};
    setBusy(true);
    setMessage('');
    try{
      const {data,error}=mode==='signup'
        ?await supabase.auth.signUp({...credentials,options:{emailRedirectTo:window.location.origin}})
        :await supabase.auth.signInWithPassword(credentials);
      if(error){
        const explanation=error.code==='email_not_confirmed'
          ?'Confirm your email using the link Supabase sent, then sign in again.'
          :error.code==='invalid_credentials'?'The email or password is incorrect.':error.message;
        setMessage(explanation);
      }
      else if(!data.session) setMessage('Check your email for the confirmation link.');
      else dialog.current?.close();
    }catch{
      setMessage('Unable to reach the sign-in service. Try again.');
    }finally{
      setBusy(false);
    }
  }

  async function signOut(){
    if(!supabase||busy) return;
    setBusy(true);
    try{
      const {error}=await supabase.auth.signOut({scope:'local'});
      if(error) setMessage(error.message);
      else dialog.current?.close();
    }catch{
      setMessage('Could not sign out. Try again.');
    }finally{
      setBusy(false);
    }
  }

  return <>
    <button className="account-trigger" onClick={()=>{setMode('login');setMessage('');dialog.current?.showModal();}}>
      <UserRound size={15} aria-hidden="true"/>{account?t("Account"):t("Sign in")}
    </button>
    <dialog className="account-dialog" ref={dialog} aria-labelledby="account-title">
      <h2 id="account-title">{account?t("Your account"):mode==='signup'?t("Create account"):t("Sign in to EcoCast")}</h2>
      {account?<><p>{account}</p><button className="account-submit" disabled={busy} onClick={signOut}>{t("Sign out")}</button></>:
        <form key={mode} onSubmit={submit}>
          <label>{t("Email")}<input name="email" type="email" autoComplete="email" required disabled={!supabase||busy}/></label>
          <label>{t("Password")}<input name="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?6:undefined} required disabled={!supabase||busy}/></label>
          <button className="account-submit" disabled={!supabase||busy}>{busy?t("Please wait…"):mode==='signup'?t("Create account"):t("Sign in")}</button>
          {supabase&&<button type="button" disabled={busy} onClick={()=>{setMode(mode==='login'?'signup':'login');setMessage('');}}>{mode==='login'?t("Create account"):t("Back to sign in")}</button>}
        </form>}
      <p role="status">{t(message)||(
        status==='loading'?t("Please wait…"):
        status==='missing'?t("Sign-in is unavailable until Supabase Auth is configured."):
        status==='error'?t("Unable to reach the sign-in service. Try again."):'')}</p>
      {(status==='error'||status==='missing')&&<button type="button" onClick={()=>{setStatus('loading');retry(value=>value+1);}}>{t("Retry")}</button>}
      <button onClick={()=>dialog.current?.close()}>{t("Close")}</button>
    </dialog>
  </>;
}
