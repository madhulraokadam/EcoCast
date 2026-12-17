import {useWeatherLanguage,weatherLanguages,type WeatherLanguage} from './weatherLanguage';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {CloudSun,ImagePlus,Play,Square} from 'lucide-react';
import {weatherState} from './HourlyDetails';
import {briefingPronunciation} from './briefingPronunciation';
import type {Place,Weather} from './data';

function forecastScript(place:Place,weather:Weather,preview:boolean,language:WeatherLanguage){
  const now=weather.current;
  const today=weather.daily.find(day=>day.date===now.time.slice(0,10));
  if(language!=='en'){
    const hindi=language==='hi';
    const city=place.name==='Pinned location'?(hindi?'मानचित्र पर चुना गया स्थान':'ನಕ್ಷೆಯಲ್ಲಿ ಆಯ್ದ ಸ್ಥಳ'):place.name;
    const condition=now.code==null?'':weatherState(now.code,now.day,weatherLanguages[language].copy).label;
    const temperature=now.temp==null?'':(hindi?`तापमान ${Math.round(now.temp)} डिग्री सेल्सियस।`:`ತಾಪಮಾನ ${Math.round(now.temp)} ಡಿಗ್ರಿ ಸೆಲ್ಸಿಯಸ್.`);
    const rain=today?.rain==null?'':(hindi?`बारिश की संभावना ${Math.round(today.rain)} प्रतिशत है।`:`ಮಳೆಯ ಸಾಧ್ಯತೆ ಶೇಕಡಾ ${Math.round(today.rain)}.`);
    const range=today?.high==null||today.low==null?'':(hindi
      ?`अधिकतम ${Math.round(today.high)} और न्यूनतम ${Math.round(today.low)} डिग्री सेल्सियस।`
      :`ಗರಿಷ್ಠ ${Math.round(today.high)} ಮತ್ತು ಕನಿಷ್ಠ ${Math.round(today.low)} ಡಿಗ್ರಿ ಸೆಲ್ಸಿಯಸ್.`);
    const intro=hindi
      ?`${city} के लिए ${preview?'नमूना':'आज का'} मौसम पूर्वानुमान।`
      :`${city} ಸ್ಥಳದ ${preview?'ಮಾದರಿ':'ಇಂದಿನ'} ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ.`;
    return [intro,condition&&condition+(hindi?'।':'.'),temperature,range,rain].filter(Boolean).join(' ');
  }
  const city=place.name==='Pinned location'?'the selected map location':place.name;
  const condition=now.code==null?'':weatherState(now.code,now.day).label.toLowerCase();
  const current=[now.temp==null?'':Math.round(now.temp)+' degrees Celsius',condition].filter(Boolean);
  const temperatures=[
    today?.high==null?'':'a high of '+Math.round(today.high),
    today?.low==null?'':'a low of '+Math.round(today.low),
  ].filter(Boolean);
  return [
    preview?'Here is a sample forecast for '+city+'.':'Here is today’s forecast for '+city+'.',
    current.length?'Right now: '+current.join(', ')+'.':'',
    temperatures.length?'Expect '+temperatures.join(' and ')+' degrees Celsius.':'',
    today?.rain==null?'':'The chance of precipitation is '+Math.round(today.rain)+' percent.',
  ].filter(Boolean).join(' ');
}

const avatarChoices = [
  {id:'arjun',name:'Arjun',tone:'Warm',voiceType:'Male',pitch:.86,locale:'en-IN',voice:/\b(?:Ravi|Prabhat|Rishi)\b/i},
  {id:'milo',name:'Milo',tone:'Bright',voiceType:'Female',pitch:1.16,locale:'en-US',voice:/\b(?:Aria|Jenny|Ava|Samantha|Zira|Michelle)\b/i},
  {id:'nia',name:'Nia',tone:'Lively',voiceType:'Female',pitch:1.32,locale:'en-GB',voice:/\b(?:Sonia|Libby|Serena|Kate)\b/i},
  {id:'leo',name:'Leo',tone:'Low',voiceType:'Male',pitch:.71,locale:'en-AU',voice:/\b(?:William|Russell|Lee)\b/i},
];

function CartoonAvatar({id}:{id:string}){
  return <span className={'cartoon-avatar cartoon-'+id} aria-hidden="true">
    <i className="cartoon-body"/><i className="cartoon-hair"/><i className="cartoon-face">
      <i className="cartoon-eyes"/><i className="cartoon-mouth"/>
    </i><i className="cartoon-fringe"/>
  </span>;
}

const avatarKey='ecocast.briefing.avatar';
const avatarTypes=['image/png','image/jpeg','image/webp'];
function savedAvatar(){
  try{return window.localStorage.getItem(avatarKey);}
  catch{return null;}
}

export function WeatherBriefing({place,weather,preview,pending}:{
  place:Place;weather:Weather|null;preview:boolean;pending:boolean;
}){
  const {t,language}=useWeatherLanguage();
  const [playing,setPlaying]=useState(false);
  const [avatar,setAvatar]=useState(savedAvatar);
  const [avatarMessage,setAvatarMessage]=useState('');
  const preset=avatarChoices.find(choice=>avatar==='preset:'+choice.id);
  const picker=useRef<HTMLDetailsElement>(null);
  const selection=useRef(0);
  const [speed,setSpeed]=useState(1);
  const [audioError,setAudioError]=useState(false);
  const [voiceNotice,setVoiceNotice]=useState('');
  const voice=useRef<SpeechSynthesisUtterance|null>(null);
  const fallbackAudio=useRef<AudioContext|null>(null);
  const script=weather?forecastScript(place,weather,preview,language):'';
  const supported=typeof window.speechSynthesis!=='undefined'&&typeof window.SpeechSynthesisUtterance!=='undefined';
  const canPlayOffline=typeof AudioContext!=='undefined';
  const canPlay=supported||canPlayOffline;

  useEffect(()=>{
    setPlaying(false);
    setAudioError(false);
    setVoiceNotice('');
    if(supported) window.speechSynthesis.getVoices();
    return ()=>{
      if(voice.current){
        voice.current=null;
        window.speechSynthesis.cancel();
      }
      if(fallbackAudio.current){
        void fallbackAudio.current.close();
        fallbackAudio.current=null;
      }
    };
  },[language,place.lat,place.lon,supported]);

  async function selectAvatar(file:File){
    const request=++selection.current;
    setAvatarMessage('');
    if(!avatarTypes.includes(file.type)||file.size>2*1024*1024){
      setAvatarMessage('Choose a PNG, JPEG, or WebP image up to 2 MB.');
      return;
    }
    const reader=new FileReader();
    reader.onload=async()=>{
      if(typeof reader.result!=='string') return;
      const image=new Image();
      image.src=reader.result;
      try{await image.decode();}
      catch{if(selection.current===request)setAvatarMessage('This image could not be opened.');return;}
      if(selection.current!==request) return;
      applyAvatar(reader.result);
    };
    reader.onerror=()=>{if(selection.current===request)setAvatarMessage('This image could not be opened.');};
    reader.readAsDataURL(file);
  }

  function applyAvatar(value:string){
    if(value!==avatar&&(voice.current||fallbackAudio.current)) stop();
    setAvatar(value);
    setVoiceNotice('');
    setAvatarMessage('');
    try{window.localStorage.setItem(avatarKey,value);}
    catch{setAvatarMessage('Your avatar selection is available for this visit only.');}
    if(picker.current) picker.current.open=false;
  }

  function resetAvatar(){
    selection.current+=1;
    if(voice.current||fallbackAudio.current) stop();
    setAvatar(null);
    setVoiceNotice('');
    setAvatarMessage('');
    try{window.localStorage.removeItem(avatarKey);}
    catch{setAvatarMessage('Browser storage is unavailable.');}
  }

  function stop(){
    if(voice.current){
      voice.current=null;
      window.speechSynthesis.cancel();
    }
    if(fallbackAudio.current){
      void fallbackAudio.current.close();
      fallbackAudio.current=null;
    }
    setPlaying(false);
    setVoiceNotice('');
  }

  async function playOffline(rate:number){
    if(!canPlayOffline){
      setVoiceNotice('No compatible voice is available in this browser.');
      return;
    }
    setPlaying(true);
    setVoiceNotice('Preparing briefing audio…');
    const variants:Record<string,string>={arjun:'+m2',milo:'+f2',nia:'+f3',leo:'+m3'};
    let context:AudioContext|undefined;
    try{
      context=new AudioContext();
      fallbackAudio.current=context;
      await context.resume();
      const {createBriefingAudio}=await import('./briefingAudio');
      if(fallbackAudio.current!==context) return;
      const spokenScript=language==='en'?script:briefingPronunciation(script,language,place.name);
      const buffer=await createBriefingAudio(context,spokenScript,language,variants[preset?.id??'arjun'],rate);
      if(fallbackAudio.current!==context) return;
      const source=context.createBufferSource();
      source.buffer=buffer;
      source.connect(context.destination);
      source.onended=()=>{if(fallbackAudio.current===context) stop();};
      setVoiceNotice('');
      source.start();
    }catch{
      if(!context||fallbackAudio.current===context){
        stop();
        setAudioError(true);
      }
    }
  }

  function play(rate:number){
    if(!canPlay||!script) return;
    setAudioError(false);
    if(!supported){
      void playOffline(rate);
      return;
    }
    const locale=language==='en'?(preset?.locale??(place.countryCode==='IN'?'en-IN':'en')):language+'-IN';
    const voices=window.speechSynthesis.getVoices().filter(item=>item.lang.toLowerCase().split(/[-_]/)[0]===language);
    const maleVoice=/\b(?:Ravi|Ryan|David|Mark|Guy|George|Daniel|Arthur|Alex|Aaron|Fred|Male)\b/i;
    const femaleVoice=/\b(?:Female|Aria|Jenny|Ava|Samantha|Zira|Michelle|Sonia|Libby|Serena|Kate|Hazel|Veena|Neerja|Natasha|Karen|Moira|Tessa|Emma|Aditi|Joanna|Salli|Ivy|Cortana|Lisa|Susan|Allison|Vani|Heera)\b/i;
    const fallback=preset?.voiceType==='Female'?femaleVoice:maleVoice;
    const voicePattern=preset?.voice??fallback;
    const preferredVoice=voices.find(item=>item.lang===locale&&voicePattern.test(item.name))
      ??voices.find(item=>voicePattern.test(item.name))
      ??voices.find(item=>item.lang===locale&&fallback.test(item.name))
      ??voices.find(item=>fallback.test(item.name))
      ??(language==='en'?undefined:voices[0]);
    if(!preferredVoice&&canPlayOffline&&(language!=='en'||!voices.length||preset?.voiceType==='Female')){
      void playOffline(rate);
      return;
    }
    if(!preferredVoice&&preset?.voiceType==='Female'){
      setVoiceNotice('No compatible voice is available in this browser.');
      return;
    }
    setVoiceNotice('');
    const spokenScript=language==='en'?script:briefingPronunciation(script,language,place.name);
    const utterance=new SpeechSynthesisUtterance(spokenScript);
    if(preferredVoice) utterance.voice=preferredVoice;
    utterance.lang=preferredVoice?.lang??locale;
    utterance.pitch=language==='en'?(preset?.pitch??1):1;
    utterance.rate=language==='en'?rate:rate*.87;
    voice.current=utterance;
    setPlaying(true);
    const finish=(failed:boolean)=>{
      if(voice.current!==utterance) return;
      voice.current=null;
      if(failed&&canPlayOffline){
        void playOffline(rate);
        return;
      }
      setPlaying(false);
      setAudioError(failed);
    };
    utterance.onend=()=>finish(false);
    utterance.onerror=()=>finish(true);
    try{window.speechSynthesis.speak(utterance);}
    catch{finish(true);}
  }

  const briefingText=script||(pending?t('Loading today’s forecast…'):t('Today’s forecast is unavailable for this location.'));
  return <section className="card weather-briefing" aria-labelledby="briefing-title">
    <div className={'briefing-stage'+(playing?' is-speaking':'')} aria-hidden="true">
      <CloudSun className="briefing-sky" size={44} strokeWidth={1.4}/>
      <div className={'briefing-avatar'+(preset?' briefing-cartoon':'')} style={{'--avatar-tempo':(.79/speed)+'s'} as CSSProperties}>
        {preset?<CartoonAvatar id={preset.id}/>:<>
          <img className={avatar?'briefing-custom-avatar':undefined} src={avatar??import.meta.env.BASE_URL+'weather-presenter.png'} alt=""/>
          {!avatar&&<img className="briefing-mouth-frame" style={{animationDuration:(.79/speed)+'s'}} src={import.meta.env.BASE_URL+'weather-presenter-speaking.png'} alt=""/>}
        </>}
      </div>
      <div className="briefing-wave"><i/><i/><i/><i/><i/></div>
    </div>
    <div className="briefing-copy">
      <h2 id="briefing-title">{t("Today’s weather briefing")}</h2>
      <p>{briefingText}</p>
      <div className="briefing-controls">
        {canPlay&&<button className="briefing-play" type="button" onClick={()=>playing?stop():play(speed)} disabled={!script}>
          {playing?<Square size={14} aria-hidden="true"/>:<Play size={14} aria-hidden="true"/>}
          {playing?t('Stop briefing'):t('Play briefing')}
        </button>}
        {canPlay&&<label className="briefing-speed">{t("Speed")}
          <select value={speed} onChange={event=>{
            const next=Number(event.target.value);
            setSpeed(next);
            if(voice.current||fallbackAudio.current){stop();play(next);}
          }}>
            {[.75,1,1.25,1.5,1.75,2].map(rate=><option value={rate} key={rate}>{rate}×</option>)}
          </select>
        </label>}
        <details className="briefing-picker" ref={picker}>
          <summary className="briefing-upload"><ImagePlus size={15} aria-hidden="true"/>{t("Choose avatar")}</summary>
          <div className="avatar-gallery" role="group" aria-label="Presenter avatars">
            {avatarChoices.map(choice=><button className="avatar-option" type="button" key={choice.id}
              aria-pressed={preset?.id===choice.id} onClick={()=>{selection.current+=1;applyAvatar('preset:'+choice.id);}}>
              <CartoonAvatar id={choice.id}/><b>{choice.name}</b><small>{choice.voiceType} · {choice.tone}</small>
            </button>)}
          </div>
          <div className="avatar-gallery-actions">
            <label className="briefing-upload">Upload my Bitmoji
              <input type="file" className="sr-only" accept={avatarTypes.join(',')} onChange={event=>{
                const file=event.currentTarget.files?.[0];
                event.currentTarget.value='';
                if(file) void selectAvatar(file);
              }}/>
            </label>
            {avatar&&<button className="briefing-reset" type="button" onClick={resetAvatar}>{t("Use default")}</button>}
          </div>
        </details>
        {voiceNotice&&<small role="status">{t(voiceNotice)}</small>}
        {avatarMessage&&<small role="status">{avatarMessage}</small>}
        {(!canPlay||audioError)&&script&&<small role="status">{t("Audio is unavailable in this browser.")}</small>}
      </div>
    </div>
  </section>;
}
