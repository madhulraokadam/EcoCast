import {useWeatherLanguage} from './weatherLanguage';
import {useRef,useState} from 'react';
import {Music2,VolumeX} from 'lucide-react';

export function AmbientMusic(){
  const {t}=useWeatherLanguage();
  const audioRef=useRef<HTMLAudioElement>(null);
  const [playing,setPlaying]=useState(false);
  const [error,setError]=useState(false);

  async function toggleMusic(){
    const audio=audioRef.current;
    if(!audio) return;
    if(!audio.paused){
      audio.pause();
      return;
    }
    setError(false);
    try{
      await audio.play();
    }catch(playError){
      if(!(playError instanceof DOMException&&playError.name==='AbortError')) setError(true);
    }
  }

  return <div className="ambient-music">
    <audio ref={audioRef} src={import.meta.env.BASE_URL+'ambient-weather.wav'} preload="none" loop
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
      onError={()=>{setPlaying(false);setError(true);}}/>
    <button type="button" aria-label="Background music" aria-pressed={playing} onClick={toggleMusic}>
      {playing?<Music2 size={15} aria-hidden="true"/>:<VolumeX size={15} aria-hidden="true"/>}{t("Music")}
    </button>
    {error&&<span className="music-error" role="status">{t("Music unavailable. Try again.")}</span>}
  </div>;
}
