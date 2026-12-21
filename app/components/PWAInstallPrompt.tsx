'use client';

import {useEffect,useState} from 'react';

type BeforeInstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
type PromptMode='install'|'notifications'|'ios-install'|'ios-unsupported';
const INSTALL_KEY='msa_pwa_install_required_v2';
const NOTIFICATIONS_DISMISSED_KEY='provenra_notifications_dismissed_v1';

function isIOSDevice(){
 const ua=navigator.userAgent.toLowerCase();
 return /iphone|ipad|ipod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}
function supportsIOSWebPush(){
 const match=navigator.userAgent.match(/OS (\d+)[._](\d+)/i);
 if(!match)return true;
 const major=Number(match[1]),minor=Number(match[2]);
 return major>16||(major===16&&minor>=4);
}
function isStandalone(){
 return window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
}
function applicationServerKey(value:string):ArrayBuffer{
 const padded=value+'='.repeat((4-value.length%4)%4);
 const raw=window.atob(padded.replace(/-/g,'+').replace(/_/g,'/'));
 const bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes.buffer as ArrayBuffer;
}

export default function PWAInstallPrompt(){
 const [installEvent,setInstallEvent]=useState<BeforeInstallPromptEvent|null>(null);
 const [show,setShow]=useState(false);
 const [ios,setIos]=useState(false);
 const [standalone,setStandalone]=useState(false);
 const [iosPushSupported,setIosPushSupported]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [recoveryRequired,setRecoveryRequired]=useState(false);
 const [loggedIn,setLoggedIn]=useState(false);
 const [mode,setMode]=useState<PromptMode>('install');


 useEffect(()=>{
  const handler=(event:Event)=>{
   event.preventDefault();
   setInstallEvent(event as BeforeInstallPromptEvent);
  };
  const installedHandler=()=>{
   localStorage.setItem(INSTALL_KEY,'1');
   setShow(false);
   setInstallEvent(null);
  };
  window.addEventListener('beforeinstallprompt',handler);
  window.addEventListener('appinstalled',installedHandler);
  return()=>{
   window.removeEventListener('beforeinstallprompt',handler);
   window.removeEventListener('appinstalled',installedHandler);
  };
 },[]);

 useEffect(()=>{
  if(loggedIn&&!standalone&&!ios&&installEvent&&localStorage.getItem(INSTALL_KEY)!=='1'){
   setMode('install');
   setShow(true);
  }
 },[loggedIn,standalone,ios,installEvent]);

 useEffect(()=>{
  let cancelled=false;
  let cleanupListeners=()=>{};
  const setup=async()=>{
   try{
    const authResponse=await fetch('/api/auth/me',{cache:'no-store'});
    const authData=await authResponse.json();
    const userLoggedIn=Boolean(authData.user);
    if(cancelled)return;
    setLoggedIn(userLoggedIn);

    const onIOS=isIOSDevice();
    const installed=isStandalone();
    const iosPushOK=supportsIOSWebPush();
    setIos(onIOS);
    setStandalone(installed);
    setIosPushSupported(iosPushOK);

    if('serviceWorker' in navigator){
     const hadController=Boolean(navigator.serviceWorker.controller);
     sessionStorage.removeItem('provenra_sw_reload_pending_v1');
     const onControllerChange=()=>{
      if(!hadController||sessionStorage.getItem('provenra_sw_reload_pending_v1')==='1')return;
      sessionStorage.setItem('provenra_sw_reload_pending_v1','1');
      window.location.reload();
     };
     if(hadController)navigator.serviceWorker.addEventListener('controllerchange',onControllerChange);
     const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
     void registration.update().catch(()=>{});
     const checkForUpdate=()=>{
      if(document.visibilityState==='visible')void registration.update().catch(()=>{});
     };
     document.addEventListener('visibilitychange',checkForUpdate);
     cleanupListeners=()=>{
      document.removeEventListener('visibilitychange',checkForUpdate);
      navigator.serviceWorker.removeEventListener('controllerchange',onControllerChange);
     };
    }

    if(userLoggedIn){
     if(!installed){
      if(localStorage.getItem(INSTALL_KEY)==='1')return;
      setMode(onIOS?'ios-install':'install');
      if(onIOS)setShow(true);
      return;
     }
     // Push notifications are enabled only from the installed PWA.
     if(onIOS&&!iosPushOK){
      setMode('ios-unsupported');
      setShow(true);
      return;
     }
     if('Notification' in window&&'PushManager' in window&&Notification.permission==='granted'){
        const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.getSubscription();
      if(sub){
       const response=await fetch('/api/push/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...sub.toJSON(),isStandalone:true})});
       if(response.ok)return;
      }
     }
     if(localStorage.getItem(NOTIFICATIONS_DISMISSED_KEY)==='1')return;
     setMode('notifications');
     setShow(true);
     return;
    }

    // Visitors can browse normally; installation is offered only after sign-in.
    return;
   }catch{
    if(!cancelled){
     setMode('install');
     setShow(false);
    }
   }
  };
  void setup();
  return()=>{cancelled=true;cleanupListeners()};
 },[]);

 const complete=()=>{setShow(false);setInstallEvent(null);};
 const dismissNotifications=()=>{
  localStorage.setItem(NOTIFICATIONS_DISMISSED_KEY,'1');
  setRecoveryRequired(false);
  setMessage('');
  setShow(false);
 };
 const install=async()=>{
  if(!installEvent)return;
  setBusy(true);
  try{
   await installEvent.prompt();
   const choice=await installEvent.userChoice;
   if(choice.outcome==='accepted'){localStorage.setItem(INSTALL_KEY,'1');complete();}
  }catch{
   setMessage('Installation could not be started. Use your browser menu to install the app.');
  }finally{setBusy(false);setInstallEvent(null);}
 };

 const enableNotifications=async()=>{
  setBusy(true);
  setMessage('');
  setRecoveryRequired(false);
  try{
   const standaloneNow=isStandalone();
   if(!standaloneNow){
    setStandalone(false);
    setMessage('PROVENRA is not detecting this window as the installed app. Close this window and open PROVENRA from its Home Screen icon, then enable notifications again.');
    return;
   }
   setStandalone(true);
   if(ios&&!iosPushSupported){
    setMode('ios-unsupported');
    setMessage('Web Push on iPhone requires iOS 16.4 or later. Update iOS to enable notifications.');
    return;
   }
   if(!('Notification' in window)||!('PushManager' in window)||!('serviceWorker' in navigator)){
    setMessage('Notifications are not supported by this installed app on this device.');
    return;
   }
   if(Notification.permission==='denied'){
    setRecoveryRequired(true);
    return;
   }
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted'){
    if(permission==='denied')setRecoveryRequired(true);
    else setMessage('Notifications were not allowed. You can enable them later from your browser or device settings.');
    return;
   }
   const reg=await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_,reject)=>window.setTimeout(()=>reject(new Error('PROVENRA is taking too long to start its notification service. Close and reopen the installed app, then try again.')),12000))
   ]);
   if(!reg.active)throw new Error('The notification service is not active yet. Close and reopen PROVENRA, then try again.');
   const config=await fetch('/api/push/config',{cache:'no-store'}).then(async response=>{
    if(!response.ok)throw new Error('Could not load notification settings.');
    return response.json();
   });
   if(!config.publicKey)throw new Error('Notifications are not configured on the server yet.');
   let sub=await reg.pushManager.getSubscription();
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationServerKey(config.publicKey)});
   const response=await fetch('/api/push/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...sub.toJSON(),isStandalone:true})});
   if(!response.ok){
    const result=await response.json().catch(()=>null);
    throw new Error(result?.error||`Could not save notification registration (HTTP ${response.status}). Please try again.`);
   }
   complete();
  }catch(error){
   setMessage(error instanceof Error?error.message:'Could not enable notifications.');
  }finally{setBusy(false);}
 };

 if(!show)return null;
 const iosInstallMode=mode==='ios-install';
 const unsupportedMode=mode==='ios-unsupported';
 const closeAllowed=!loggedIn||mode==='install'||iosInstallMode||unsupportedMode;

 return <div className="pwaInstallOverlay">
  <div className="pwaInstallCard" role="dialog" aria-modal="true" aria-label="PROVENRA install and notification prompt">
   {closeAllowed&&<button className="pwaInstallClose" type="button" aria-label="Close" onClick={complete}>×</button>}
   <div className="pwaInstallIcon"><img src="/images/provenra-app-icon-v2.svg" alt="" width="56" height="56"/></div>
   <div className="pwaInstallCopy">
    <div className="eyebrow">PROVENRA</div>
    <h3>{iosInstallMode||mode==='install'?'Install the Academy':unsupportedMode?'Update iOS to Enable Notifications':'Enable Academy Notifications'}</h3>
    <p>{iosInstallMode?'To receive notifications on iPhone/iPad, install the Academy first. In Safari, tap Share, choose Add to Home Screen, then open the new app icon and sign in.':mode==='install'?'Install PROVENRA on your device for quick access to your academy.':unsupportedMode?'Push notifications on iPhone require iOS 16.4 or later and the website opened from your Home Screen.':'Allow notifications to receive new lessons and course announcements on your device.'}</p>
    {iosInstallMode&&<p className="pwaInstallHint">Safari: <b>Share → Add to Home Screen → Add</b>. If you do not see this option, open the site in Safari rather than an in-app browser.</p>}
    {recoveryRequired&&<div className="pwaInstallHint" role="status">
     <p>We couldn't enable notifications automatically.</p>
     <p>Please try the following:</p>
     <ol>
      <li>Open your device's App Settings.</li>
      <li>Select PROVENRA.</li>
      <li>Choose Storage → Clear All Data.</li>
      <li>Open PROVENRA again and sign in.</li>
      <li>Tap Enable Notifications and select Allow.</li>
     </ol>
     <p>Your courses, certificates, and account information are safely stored on our servers and will not be deleted.</p>
     <p>You will only need to sign in again.</p>
    </div>}
    {message&&!recoveryRequired&&<p className="pwaInstallHint">{message}</p>}
   </div>
   <div className="pwaInstallActions">
    {loggedIn&&mode==='install'&&installEvent&&<button className="btn primary" onClick={install} disabled={busy}>{busy?'Installing…':'Install App'}</button>}
    {loggedIn&&mode==='notifications'&&<button className="btn primary" onClick={enableNotifications} disabled={busy}>{busy?'Enabling…':'Enable Notifications'}</button>}
    {loggedIn&&mode==='notifications'&&message&&Notification.permission!=='denied'&&<button className="btn primary" onClick={enableNotifications} disabled={busy}>{busy?'Checking…':'Try Again'}</button>}
    {loggedIn&&mode==='notifications'&&<button className="btn" type="button" onClick={dismissNotifications}>Don't Show Notifications Again</button>}
    {(iosInstallMode||unsupportedMode)&&<button className="btn primary" onClick={complete}>Got it</button>}
   </div>
  </div>
 </div>;
}
