import {useState} from 'react';
import {ChevronLeft,ChevronRight,Cloud,CloudLightning,CloudRain,CloudSun,Moon,Sun,Sunrise,Sunset} from 'lucide-react';
import {Line,LineChart,XAxis,YAxis} from 'recharts';
import type {Weather} from './data';
import {useWeatherLanguage,weatherLanguages} from './weatherLanguage';

export const weatherState = (code:number|null|undefined,day=true,copy=weatherLanguages.en.copy) => {
  if(code==null) return {Icon:Cloud,label:copy.unavailable};
  if(code===0) return {Icon:day?Sun:Moon,label:copy.clear};
  if(code<3) return {Icon:day?CloudSun:Cloud,label:copy.partly};
  if(code===3) return {Icon:Cloud,label:copy.overcast};
  if(code<50) return {Icon:Cloud,label:copy.fog};
  if(code<71) return {Icon:CloudRain,label:copy.rain};
  if(code<78 || code===85 || code===86) return {Icon:Cloud,label:copy.snow};
  if(code<95) return {Icon:CloudRain,label:copy.showers};
  return {Icon:CloudLightning,label:copy.storm};
};
const clock = (stamp:string)=>{
  const hour=Number(stamp.slice(11,13));
  return (hour%12||12)+':'+stamp.slice(14,16)+(hour<12?' AM':' PM');
};
const value = (reading:number|null|undefined,unit='',digits=0) =>
  reading==null?'—':Number(reading.toFixed(digits))+unit;
const direction = (degrees:number|null|undefined) =>
  degrees==null?'':' '+['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];

export function HourlyDetails({weather,pending,preview}:{weather:Weather|null;pending:boolean;preview:boolean}){
  const [date,setDate]=useState('');
  const {language,copy,t}=useWeatherLanguage();
  const dateLabel=new Intl.DateTimeFormat(language,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
  const days=weather?.daily??[];
  const selectedIndex=Math.max(0,days.findIndex(item=>item.date===date));
  const day=days[selectedIndex];
  const hours=weather?.hourly?.filter(hour=>hour.time.slice(0,10)===day?.date)??[];
  const hourlyPoints=hours.map(hour=>({...weatherState(hour.code,hour.day!==0,copy),time:hour.time,temp:hour.temp,event:false}));
  const timeline=[...hourlyPoints];
  if(day?.sunrise) timeline.push({time:day.sunrise,label:copy.sunrise,Icon:Sunrise,temp:null,event:true});
  if(day?.sunset) timeline.push({time:day.sunset,label:copy.sunset,Icon:Sunset,temp:null,event:true});
  timeline.sort((a,b)=>a.time.localeCompare(b.time));
  const width=timeline.length*84;
  return <section className="hourly-details hourly-page" id="hourly-details" aria-labelledby="hourly-details-title">
    <div className="hourly-sky">
    <div className="hourly-page-header">
      <div><h2 id="hourly-details-title">{copy.ahead}</h2><p>{preview?copy.sample+' · '+copy.local:copy.local}</p></div>
      {day&&<div className="hourly-date-control">
        <button type="button" aria-label={t("Previous forecast day")} disabled={selectedIndex===0} onClick={()=>setDate(days[selectedIndex-1].date)}><ChevronLeft size={18}/></button>
        <select aria-label={t("Detailed forecast date")} value={day.date} onChange={event=>setDate(event.target.value)}>
          {days.map(item=><option key={item.date} value={item.date}>{dateLabel.format(new Date(item.date+'T12:00:00Z'))}</option>)}
        </select>
        <button type="button" aria-label={t("Next forecast day")} disabled={selectedIndex===days.length-1} onClick={()=>setDate(days[selectedIndex+1].date)}><ChevronRight size={18}/></button>
      </div>}
    </div>
    {hours.length?<div className="hourly-scroll" tabIndex={0} role="region" aria-label="Hourly conditions timeline" key={day?.date}>
      <div style={{width}}>
        <div className="hourly-strip">
          {timeline.map(({time,label,Icon,temp,event})=><div key={time+':'+label} className={event?'solar-event':''} title={label}>
            <time dateTime={time}>{clock(time)}</time><Icon size={25} aria-hidden="true"/><b>{event?label:value(temp,'°C')}</b><span className={event?'sr-only':'hourly-condition-label'}>{event?'':label}</span>
          </div>)}
        </div>
        {hours.some(hour=>hour.temp!=null)&&<div aria-hidden="true"><LineChart width={width} height={65} data={timeline} margin={{top:6,right:0,bottom:6,left:0}}>
          <XAxis dataKey="time" hide padding={{left:42,right:42}}/>
          <YAxis hide domain={['dataMin - 1','dataMax + 1']}/>
          <Line dataKey="temp" stroke="#9de9dc" strokeWidth={2} dot={{r:2.5,fill:'#e4fffa'}} connectNulls isAnimationActive={false}/>
        </LineChart></div>}
      </div>
    </div>:<p className="empty">{pending?t('Loading hourly weather…'):t('Hourly readings are unavailable for this date.')}</p>}
    </div>
    {hours.length>0&&<section className="hourly-readings" aria-labelledby="hourly-readings-title">
    <h2 id="hourly-readings-title">{copy.readings}</h2>
    <div className="hourly-reading-list" key={day?.date}>
      <div className="hourly-reading-columns" aria-hidden="true">
        <span>{copy.time}</span><span>{copy.conditions}</span><span>{copy.temperature}</span><span>{copy.chance}</span>
      </div>
      {hours.map(hour=>{
        const {Icon,label}=weatherState(hour.code,hour.day!==0,copy);
        const measurements=[
          [copy.feels,value(hour.feels,'°C')],
          [t('Rain amount'),value(hour.amount,' mm',1)],
          [t('Cloud cover'),value(hour.cloud,'%')],
          [t('Dew point'),value(hour.dew,'°C')],
          [copy.humidity,value(hour.humidity,'%')],
          [copy.wind,value(hour.wind,' km/h')+(hour.wind!=null?direction(hour.direction):'')],
          [t('Sea-level pressure'),value(hour.pressure,' hPa',1)],
        ];
        return <details className="hourly-reading" key={hour.time}>
          <summary>
            <time dateTime={hour.time}>{clock(hour.time)}</time>
            <span className="hourly-reading-condition"><Icon size={17} aria-hidden="true"/>{label}</span>
            <strong><span className="sr-only">{t("Temperature")} </span>{value(hour.temp,'°C')}</strong>
            <span><span className="sr-only">{t("Rain chance")} </span>{value(hour.rain,'%')}</span>
            <ChevronRight className="hourly-reading-arrow" size={16} aria-hidden="true"/>
          </summary>
          <dl className="hourly-reading-details">
            {measurements.map(([name,reading])=><div key={name}><dt>{name}</dt><dd>{reading}</dd></div>)}
          </dl>
        </details>;
      })}
    </div></section>}
  </section>;
}
