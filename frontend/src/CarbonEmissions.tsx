import {useWeatherLanguage} from './weatherLanguage';
import {useEffect,useState} from 'react';
import {ArrowUpRight,Factory} from 'lucide-react';
import {api,type Place} from './data';

type Comparison = {area:string;country:string;period:string;cityTonnes:number;countryTonnes:number};
const format = new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
const month = new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'});

function tonnes(value:number){
  if(value>=1e6) return [format.format(value/1e6),'million tonnes CO₂'];
  return [format.format(value),'tonnes CO₂'];
}

export function CarbonEmissions({place}:{place:Place}){
  const {t}=useWeatherLanguage();
  const [comparison,setComparison]=useState<Comparison|null>(null);
  const [status,setStatus]=useState<'loading'|'empty'|'error'>('loading');
  const [attempt,retry]=useState(0);
  const pinned=place.name==='Pinned location';
  useEffect(()=>{
    if(pinned) return;
    const controller=new AbortController();
    const params=new URLSearchParams({city:place.name,lat:String(place.lat),lon:String(place.lon)});
    api<{comparison:Comparison|null}>('/climate/emissions/comparison?'+params,{signal:controller.signal})
      .then(({comparison})=>{if(!controller.signal.aborted){setComparison(comparison);setStatus('empty');}})
      .catch(()=>{if(!controller.signal.aborted)setStatus('error');});
    return ()=>controller.abort();
  },[place,pinned,attempt]);

  const percent=comparison&&comparison.countryTonnes>0?comparison.cityTonnes/comparison.countryTonnes*100:null;
  return <section className="card emissions-card" id="emissions" aria-labelledby="emissions-title">
    <div className="card-head">
      <div className="heading-icon green"><Factory size={20}/></div>
      <div><h2 id="emissions-title">{t("Carbon Emissions")}</h2><p>{t("Latest published monthly estimates · Climate TRACE")}</p></div>
    </div>
    {comparison?<div className="emissions-details">
      {[{label:comparison.area,value:comparison.cityTonnes},{label:comparison.country,value:comparison.countryTonnes}].map(item=>{
        const [amount,unit]=tonnes(item.value);
        return <div key={item.label}><h3>{item.label}</h3><strong>{amount}</strong> <span>{unit}</span></div>;
      })}
      <div><p>{month.format(new Date(comparison.period+'-01T00:00:00Z'))}{percent!==null?' · Urban area equals '+(percent>0&&percent<.01?'<0.01':format.format(percent))+'% of the national estimate':''}</p>
      <p>{t("Excludes forestry and land use.")}</p></div>
    </div>:<div className="emissions-status" role="status">
      {pinned?'Search for a city to compare its urban area with its country.':status==='error'?<>{t("Emissions estimates are temporarily unavailable.")} <button onClick={()=>{setStatus('loading');retry(value=>value+1);}}>{t("Retry")}</button></>:status==='empty'?'No matching urban area and country estimates were found.':'Checking for the latest common reporting month…'}
    </div>}
    <a className="emissions-source" href="https://climatetrace.org/data" target="_blank" rel="noopener noreferrer">{t("Climate TRACE data")} <ArrowUpRight size={14}/></a>
  </section>;
}
