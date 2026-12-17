import {useWeatherLanguage} from './weatherLanguage';
import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {createClient} from '@supabase/supabase-js';
import {UserRound} from 'lucide-react';

const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase=url&&key?createClient(url,key):null;

export function Account(){
  const {t}=useWeatherLanguage();
  const dialog=useRef<HTMLDialogElement>(null);
  const [account,setAccount]=useState<string|null>(null);
  const [mode,setMode]=useState<'login'|'signup'>('login');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    const subscription=supabase?.auth.onAuthStateChange((_event,session)=>setAccount(session?.user.email??null));
    return ()=>subscription?.data.subscription.unsubscribe();
  },[]);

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
      if(error) setMessage(error.message);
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
    <button className="account-trigger" onClick={()=>{setMessage('');dialog.current?.showModal();}}>
      <UserRound size={15} aria-hidden="true"/>{account?t("Account"):t("Sign in")}
    </button>
    <dialog className="account-dialog" ref={dialog} aria-labelledby="account-title">
      <h2 id="account-title">{account?t("Your account"):mode==='signup'?t("Create account"):t("Sign in to EcoCast")}</h2>
      {account?<><p>{account}</p><button className="account-submit" disabled={busy} onClick={signOut}>{t("Sign out")}</button></>:
        <form key={mode} onSubmit={submit}>
          <label>{t("Email")}<input name="email" type="email" autoComplete="email" required disabled={busy}/></label>
          <label>{t("Password")}<input name="password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?6:undefined} required disabled={busy}/></label>
          <button className="account-submit" disabled={!supabase||busy}>{busy?t("Please wait…"):mode==='signup'?t("Create account"):t("Sign in")}</button>
          {supabase&&<button type="button" disabled={busy} onClick={()=>{setMode(mode==='login'?'signup':'login');setMessage('');}}>{mode==='login'?t("Create account"):t("Back to sign in")}</button>}
        </form>}
      <p role="status">{message||(!supabase?t("Sign-in is unavailable until Supabase Auth is configured."):'')}</p>
      <button onClick={()=>dialog.current?.close()}>{t("Close")}</button>
    </dialog>
  </>;
}
