import {useState} from 'react';
import {Cloud,CloudLightning,CloudRain,CloudSun,Clock3,Moon,Sun,Sunrise,Sunset} from 'lucide-react';
import {Line,LineChart,XAxis,YAxis} from 'recharts';
import type {Weather} from './data';

export const weatherState = (code:number|null|undefined,day=true) => {
  if(code==null) return {Icon:Cloud,label:'Unavailable'};
  if(code===0) return {Icon:day?Sun:Moon,label:'Clear skies'};
  if(code<3) return {Icon:day?CloudSun:Cloud,label:'Partly cloudy'};
  if(code===3) return {Icon:Cloud,label:'Overcast'};
  if(code<50) return {Icon:Cloud,label:'Foggy'};
  if(code<71) return {Icon:CloudRain,label:'Rain'};
  if(code<78 || code===85 || code===86) return {Icon:Cloud,label:'Snow'};
  if(code<95) return {Icon:CloudRain,label:'Showers'};
  return {Icon:CloudLightning,label:'Thunderstorms'};
};
const dateLabel = new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const clock = (stamp:string)=>{
  const hour=Number(stamp.slice(11,13));
  return (hour%12||12)+':'+stamp.slice(14,16)+(hour<12?' AM':' PM');
};
const value = (reading:number|null|undefined,unit='',digits=0) =>
  reading==null?'—':Number(reading.toFixed(digits))+unit;
const headings=['Time','Conditions','Temp.','Feels like','Precip. chance','Precip. amount','Cloud cover','Dew point','Humidity','Wind','Sea-level pressure'];
const direction = (degrees:number|null|undefined) =>
  degrees==null?'':' '+['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];

export function HourlyDetails({weather,pending,preview}:{weather:Weather|null;pending:boolean;preview:boolean}){
  const [date,setDate]=useState('');
  const day=weather?.daily.find(item=>item.date===date)??weather?.daily[0];
  const hours=weather?.hourly?.filter(hour=>hour.time.slice(0,10)===day?.date)??[];
  const hourlyPoints=hours.map(hour=>({...weatherState(hour.code,hour.day!==0),time:hour.time,temp:hour.temp,event:false}));
  const timeline=[...hourlyPoints];
  if(day?.sunrise) timeline.push({time:day.sunrise,label:'Sunrise',Icon:Sunrise,temp:null,event:true});
  if(day?.sunset) timeline.push({time:day.sunset,label:'Sunset',Icon:Sunset,temp:null,event:true});
  timeline.sort((a,b)=>a.time.localeCompare(b.time));
  const width=timeline.length*84;
  return <section className="card hourly-details" id="hourly-details" aria-labelledby="hourly-details-title">
    <div className="card-head">
      <div className="heading-icon"><Clock3 size={20}/></div>
      <div><h2 id="hourly-details-title">Detailed Hourly Forecast</h2><p>{preview?'Sample forecast':'Weather by the hour'} · Local time</p></div>
      {day&&<select aria-label="Detailed forecast date" value={day.date} onChange={event=>setDate(event.target.value)}>
        {weather?.daily.map(item=><option key={item.date} value={item.date}>{dateLabel.format(new Date(item.date+'T12:00:00Z'))}</option>)}
      </select>}
    </div>
    {hours.length?<><div className="hourly-scroll" tabIndex={0} role="region" aria-label="Hourly conditions timeline" key={day?.date}>
      <div style={{width}}>
        <div className="hourly-strip">
          {timeline.map(({time,label,Icon,temp,event})=><div key={time+':'+label} className={event?'solar-event':''} title={label}>
            <time>{clock(time)}</time><Icon size={25} aria-hidden="true"/><b>{event?label:value(temp,'°C')}</b>
          </div>)}
        </div>
        {hours.some(hour=>hour.temp!=null)&&<div aria-hidden="true"><LineChart width={width} height={52} data={timeline} margin={{top:6,right:0,bottom:6,left:0}}>
          <XAxis dataKey="time" hide padding={{left:42,right:42}}/>
          <YAxis hide domain={['dataMin - 1','dataMax + 1']}/>
          <Line dataKey="temp" stroke="#168fc0" strokeWidth={2} dot={{r:2.5,fill:'#fff'}} connectNulls isAnimationActive={false}/>
        </LineChart></div>}
      </div>
    </div>
    <div className="hourly-table-scroll" tabIndex={0} role="region" aria-label="Scrollable hourly weather table" key={'table-'+day?.date}>
      <table>
        <caption className="sr-only">Hourly readings for {day?.date}</caption>
        <thead><tr>{headings.map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{hours.map(hour=>{
          const {Icon,label}=weatherState(hour.code,hour.day!==0);
          return <tr key={hour.time}>
            <th scope="row">{clock(hour.time)}</th><td><span className="table-condition"><Icon size={16} aria-hidden="true"/>{label}</span></td>
            <td>{value(hour.temp,'°C')}</td><td>{value(hour.feels,'°C')}</td><td>{value(hour.rain,'%')}</td>
            <td>{value(hour.amount,' mm',1)}</td><td>{value(hour.cloud,'%')}</td><td>{value(hour.dew,'°C')}</td>
            <td>{value(hour.humidity,'%')}</td><td>{value(hour.wind,' km/h')}{hour.wind!=null&&direction(hour.direction)}</td>
            <td>{value(hour.pressure,' hPa',1)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div></>:<p className="empty">{pending?'Loading hourly weather…':'Hourly readings are unavailable for this date.'}</p>}
  </section>;
}
