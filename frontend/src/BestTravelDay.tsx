import {useWeatherLanguage} from './weatherLanguage';
import {useEffect,useState} from 'react';
import {CalendarCheck} from 'lucide-react';
import {api,type Air,type Place,type Weather} from './data';

type Day=Weather['daily'][number];
const priorities={rain:'Least precipitation',mild:'Mildest weather',air:'Best air quality'};
type Priority=keyof typeof priorities;
const calendar=new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const display=(date:string)=>calendar.format(new Date(date+'T12:00:00Z'));

function daytimeAQI(air:Air|null,timezone:string){
  const byDay=new Map<string,number[]>();
  if(!air) return byDay;
  const format=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
  for(const hour of air.prediction){
    if(hour.aqi==null) continue;
    const parts=Object.fromEntries(format.formatToParts(new Date(hour.time)).map(part=>[part.type,part.value]));
    if(Number(parts.hour)<8||Number(parts.hour)>=20) continue;
    const date=[parts.year,parts.month,parts.day].join('-');
    const readings=byDay.get(date)??[];
    readings.push(hour.aqi);
    byDay.set(date,readings);
  }
  return byDay;
}

export function BestTravelDay({destination,days,timezone,onChoose}:{
  destination:Place;days:Day[];timezone:string;onChoose:(date:string)=>void;
}){
  const {t}=useWeatherLanguage();
  const [start,setStart]=useState('');
  const [end,setEnd]=useState('');
  const [priority,setPriority]=useState<Priority>('rain');
  const [air,setAir]=useState<Air|null>(null);
  const [failed,setFailed]=useState(false);
  const first=days.find(day=>day.date===start)??days[0];
  const ends=days.filter(day=>!first||day.date>=first.date);
  const last=ends.find(day=>day.date===end)??ends.at(-1);
  const range=first&&last?days.filter(day=>day.date>=first.date&&day.date<=last.date):[];

  useEffect(()=>{
    if(priority!=='air') return;
    const controller=new AbortController();
    const params=new URLSearchParams({lat:String(destination.lat),lon:String(destination.lon),hours:'48'});
    api<Air>('/aqi/predict?'+params,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setAir(result);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[destination,priority]);

  const aqi=priority==='air'?daytimeAQI(air,timezone):new Map<string,number[]>();
  const ranked=range.flatMap(day=>{
    if(priority==='rain') return day.rain==null?[]:[{day,score:day.rain,detail:Math.round(day.rain)+'% precipitation chance'}];
    if(priority==='mild'){
      if(day.high==null||day.low==null) return [];
      return [{day,score:Math.abs(day.high-22)+Math.max(0,15-day.low),
        detail:Math.round(day.low)+'–'+Math.round(day.high)+'°C forecast range'}];
    }
    const readings=aqi.get(day.date)??[];
    if(readings.length<8) return [];
    const mean=readings.reduce((sum,n)=>sum+n,0)/readings.length;
    return [{day,score:mean,detail:Math.round(mean)+' average US AQI · '+readings.length+' daytime hours'}];
  }).sort((a,b)=>a.score-b.score||a.day.date.localeCompare(b.day.date));

  return <section className="card best-trip" aria-labelledby="best-trip-title">
    <div className="card-head"><div className="heading-icon green"><CalendarCheck size={20}/></div>
      <div><h2 id="best-trip-title">{t("Find the best day to travel")}</h2><p>Compare possible arrival days in {destination.name}.</p></div>
    </div>
    {first&&last?<><div className="best-trip-controls">
      <label>{t("Earliest arrival")}<select value={first.date} onChange={event=>setStart(event.target.value)}>
        {days.map(day=><option key={day.date} value={day.date}>{display(day.date)}</option>)}
      </select></label>
      <label>{t("Latest arrival")}<select value={last.date} onChange={event=>setEnd(event.target.value)}>
        {ends.map(day=><option key={day.date} value={day.date}>{display(day.date)}</option>)}
      </select></label>
      <label>{t("Prioritize")}<select value={priority} onChange={event=>{setPriority(event.target.value as Priority);setFailed(false);}}>
        {Object.entries(priorities).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>
    {priority==='mild'&&<p className="compare-note">Prefers highs near 22°C and lows of at least 15°C.</p>}
    {priority==='air'&&<p className="compare-note">Uses the 48-hour AQI outlook. A day needs at least 8 readings between 8 AM and 8 PM local time.</p>}
    {ranked.length?<ol className="best-trip-results">
      {ranked.map(({day,detail},index)=><li key={day.date}><div><b>{display(day.date)}{index===0?' · Best match':''}</b><span>{detail}</span></div>
        <button className="compare-chip" onClick={()=>onChoose(day.date)} aria-label={'Use '+display(day.date)+' as arrival date'}>{t("Use date")}</button>
      </li>)}
    </ol>:<p className="compare-note" role="status">{priority==='air'&&!air&&!failed?'Loading the destination AQI outlook…':'There isn’t enough forecast data to rank these dates for this priority.'}</p>}
    </>:<p className="compare-note">{t("Available arrival days will appear once the destination forecast loads.")}</p>}
  </section>;
}
