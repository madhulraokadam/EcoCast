import {translate} from './siteTranslations';
import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AmbientMusic} from './AmbientMusic';
import {Account} from './Account';
import {useWeatherLanguage,WeatherLanguageContext,weatherLanguages} from './weatherLanguage';
import type {WeatherLanguage} from './weatherLanguage';
import {motion,AnimatePresence} from 'framer-motion';
import {Activity,ArrowLeftRight,ArrowDownRight,ArrowRight,ArrowUpRight,CalendarDays,Clock3,Cloud,CloudRain,CloudSun,Droplets,Globe2,Layers3,Leaf,LocateFixed,MapPin,RefreshCw,Search,Sun,Thermometer,Wind,X} from 'lucide-react';
import {Area,AreaChart,Bar,CartesianGrid,ComposedChart,Line,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {MapContainer,TileLayer,CircleMarker,Popup,useMap,useMapEvents} from 'react-leaflet';
import type {CircleMarker as LeafletCircleMarker} from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';
import {weatherAppearance} from './weatherAppearance';
import {WeatherNews} from './WeatherNews';
import {WeatherBriefing} from './WeatherBriefing';
import {WeatherCompare} from './WeatherCompare';
import {CarbonEmissions} from './CarbonEmissions';
import {HourlyDetails,weatherState} from './HourlyDetails';
import {outdoorWindow} from './outdoor';
import {api,example,presets,type Air,type Climate,type Insights,type Place,type Weather} from './data';

const month = (i:number,language='en') => new Date(2000,i-1,1).toLocaleDateString(language,{month:'short'});
const weekday = (day:string,language='en') => new Date(day+'T12:00').toLocaleDateString(language,{weekday:'short'});
const dateLabel = (day:string,language='en') => new Date(day+'T12:00').toLocaleDateString(language,{month:'short',day:'numeric'});
const number = (value:number|null|undefined,unit='') => value == null ? '—' : value+unit;
const signed = (value:number) => (value>0?'+':'')+value.toFixed(1);
const airBands = [
  {min:0,max:50,label:'Good',short:'Good',color:'#059669',bar:'#34d399'},
  {min:50,max:100,label:'Moderate',short:'Moderate',color:'#a16207',bar:'#facc15'},
  {min:100,max:150,label:'Unhealthy for sensitive groups',short:'Sensitive',color:'#c05a13',bar:'#fb923c'},
  {min:150,max:200,label:'Unhealthy',short:'Unhealthy',color:'#b91c1c',bar:'#f87171'},
  {min:200,max:300,label:'Very unhealthy',short:'Very high',color:'#7e22ce',bar:'#a78bfa'},
  {min:300,max:500,label:'Hazardous',short:'Hazardous',color:'#881337',bar:'#be185d'},
];

function AirQualityScale({value}:{value:number|null|undefined}){
  const {t}=useWeatherLanguage();
  const index=value==null?-1:airBands.findIndex((band,i)=>value<=band.max||i===airBands.length-1);
  const band=airBands[index];
  const fraction=value==null||!band?null:Math.max(0,Math.min(1,(value-band.min)/(band.max-band.min)));
  const position=fraction==null?null:(index+fraction)/airBands.length*100;
  return <div className="aqi-scale" style={{color:band?.color}}>
    <div className="aqi-reading"><strong>{number(value)}</strong><span>{t(band?.label??'Unavailable')}</span></div>
    <div className="aqi-bands" aria-hidden="true">
      {airBands.map(item=><span key={item.max} title={t(item.label)}>{t(item.short)}</span>)}
    </div>
    <div className="aqi-track" role="img" aria-label={band?'US AQI '+value+', '+band.label:'US AQI unavailable'}>
      {airBands.map(item=><span key={item.max} style={{background:item.bar}}/>)}
      {position!==null&&<i className="aqi-marker" style={{left:position+'%',background:band.color}}/>}
    </div>
    <div className="aqi-ticks" aria-hidden="true"><span>0</span>{airBands.map(item=><span key={item.max}>{item.max===500?'500+':item.max}</span>)}</div>
  </div>;
}

function LocationMap({place,select,weather,pending,preview}:{
  place:Place;select:(p:Place)=>void;weather:Weather|null;pending:boolean;preview:boolean;
}){
  const {t}=useWeatherLanguage();
  const {copy}=useWeatherLanguage();
  const map=useMap();
  const marker=useRef<LeafletCircleMarker>(null);
  useEffect(()=>{
    if(place.name!=='Pinned location') map.setView([place.lat,place.lon],map.getZoom());
    marker.current?.openPopup();
  },[map,place]);
  useMapEvents({click:({latlng})=>{
    const lat=Number(Math.max(-90,Math.min(90,latlng.lat)).toFixed(4));
    const lon=Number((((latlng.lng+180)%360+360)%360-180).toFixed(4));
    if(lat===place.lat&&lon===place.lon){marker.current?.openPopup();return;}
    select({name:'Pinned location',country:lat.toFixed(4)+'°, '+lon.toFixed(4)+'°',lat,lon});
  }});
  const current=weather?.current;
  const condition=current?weatherState(current.code,current.day,copy):null;
  return <CircleMarker ref={marker} center={[place.lat,place.lon]} radius={9}
    pathOptions={{fillColor:'#0284c7',color:'white',weight:3,fillOpacity:1}}>
    <Popup minWidth={195} maxWidth={270} className="map-weather-popup" closeOnClick={false}>
      <strong>{place.name}</strong>
      <small>{place.country}{preview?' · Sample forecast':''}</small>
      {current?<div className="map-current">
        {condition&&<condition.Icon size={23} aria-hidden="true"/>}
        <b>{number(current.temp==null?null:Math.round(current.temp),'°C')}</b>
        <span>{condition?.label}</span>
      </div>:<p role="status">{pending?'Loading weather at this point…':'Weather is unavailable at this point.'}</p>}
      {!!weather?.daily.length&&<div className="map-mini-forecast" aria-label="Three-day forecast">
        {weather.daily.slice(0,3).map((day,index)=>{
          const {Icon,label}=weatherState(day.code);
          return <div key={day.date}><span>{index===0?t("Today"):weekday(day.date)}</span><Icon size={16} aria-label={label}/><b>{number(day.high==null?null:Math.round(day.high),'°')} / {number(day.low==null?null:Math.round(day.low),'°')}</b></div>;
        })}
      </div>}
    </Popup>
  </CircleMarker>;
}

const tooltip = {borderRadius:12,border:'1px solid #e2edf2',boxShadow:'0 6px 24px #163a5215',fontSize:12};
const axis = {fill:'#61778a',fontSize:11};
type Section = 'overview'|'forecast'|'air'|'climate'|'hourly'|'compare';

const pages = {
  hourly:{path:import.meta.env.BASE_URL+'hourly',title:'Hourly Forecast'},
  air:{path:import.meta.env.BASE_URL+'air-quality',title:'Air Quality'},
  climate:{path:import.meta.env.BASE_URL+'climate',title:'Climate'},
  compare:{path:import.meta.env.BASE_URL+'compare',title:'Compare Weather'},
};

function pageFor(section:Section){
  return section==='overview'||section==='forecast'?null:pages[section];
}

function sectionFromPath():Section{
  const path=window.location.pathname.replace(/\/$/,'');
  if(path===pages.hourly.path) return 'hourly';
  if(path===pages.air.path) return 'air';
  if(path===pages.climate.path) return 'climate';
  if(path===pages.compare.path) return 'compare';
  return 'overview';
}

const hourlyMetrics = {
  temp:{label:'Temperature',unit:'°C',color:'#ca8a04',fill:'#facc15',Icon:Thermometer},
  rain:{label:'Rain chance',unit:'%',color:'#0284c7',fill:'#38bdf8',Icon:Droplets},
  wind:{label:'Wind',unit:' km/h',color:'#059669',fill:'#34d399',Icon:Wind},
};
type HourlyMetric = keyof typeof hourlyMetrics;

function HourlyForecast({weather,pending}:{weather:Weather|null;pending:boolean}){
  const {t,language,copy}=useWeatherLanguage();
  const [metric,setMetric]=useState<HourlyMetric>('temp');
  const [date,setDate]=useState('');
  const first=weather?.daily[0]?.date;
  const selected=weather?.daily.find(day=>day.date===date)?.date??first;
  const {label,unit,color,fill}=hourlyMetrics[metric];
  const hourFormat=new Intl.DateTimeFormat(language,{hour:'numeric',timeZone:'UTC'});
  const hours=weather?.hourly?.filter(hour=>hour.time.slice(0,10)===selected).map(hour=>{
    const clock=Number(hour.time.slice(11,13));
    return {...hour,label:hourFormat.format(Date.UTC(2000,0,1,clock))};
  });
  return <div className="hourly-view">
    <div className="hourly-toolbar">
      <div className="hourly-metrics" role="group" aria-label="Hourly weather metric">
        {(Object.entries(hourlyMetrics) as [HourlyMetric,(typeof hourlyMetrics)[HourlyMetric]][]).map(([key,option])=>
          <button key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}><option.Icon size={14}/>{t(option.label)}</button>)}
      </div>
    </div>
    {hours?.some(hour=>hour[metric]!=null)?<div className="chart hourly-chart" aria-label={label+' by local hour, '+dateLabel(selected!)}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={hours} margin={{top:10,left:-10,right:8,bottom:0}}>
          <defs><linearGradient id="hourly-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={fill} stopOpacity={.35}/><stop offset="100%" stopColor={fill} stopOpacity={.055}/></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#e7eef1" strokeDasharray="4 4"/>
          <XAxis dataKey="label" tick={axis} interval={3} axisLine={false} tickLine={false}/>
          <YAxis tick={axis} unit={metric==='wind'?'':unit} domain={metric==='rain'?[0,100]:metric==='wind'?[0,'auto']:['dataMin - 2','dataMax + 2']} tickCount={4} axisLine={false} tickLine={false}/>
          <Tooltip contentStyle={tooltip} formatter={value=>[value+unit,t(label)]}/>
          <Area type="monotone" dataKey={metric} stroke={color} fill="url(#hourly-fill)" strokeWidth={2.5} animationDuration={300}/>
        </AreaChart>
      </ResponsiveContainer>
    </div>:<div className="empty">{pending?t('Loading hourly weather…'):'Hourly weather is unavailable for this day.'}</div>}
    {weather&&<div className="day-strip" role="group" aria-label="Forecast day">
      {weather.daily.map(day=>{
        const {Icon,label}=weatherState(day.code,true,copy);
        return <button key={day.date} aria-pressed={selected===day.date} onClick={()=>setDate(day.date)}
          aria-label={dateLabel(day.date,language)+', '+label+', '+t('High temp')+' '+number(day.high,'°C')+', '+t('Low temp')+' '+number(day.low,'°C')}>
          <span>{day.date===first?t("Today"):weekday(day.date,language)}</span><Icon size={20} aria-hidden="true"/>
          <span className="day-range"><b>{number(day.high,'°')}</b><span>{number(day.low,'°')}</span></span>
        </button>;
      })}
    </div>}
  </div>;
}

function OutdoorTiming({weather,air,pending,preview}:{
  weather:Weather|null;air:Air|null;pending:boolean;preview:boolean;
}){
  const {t}=useWeatherLanguage();
  const result=weather&&air?outdoorWindow(weather,air):null;
  const best=result?.best;
  return <section className="card outdoor-card" aria-labelledby="outdoor-title">
    <div className="card-head">
      <div className="heading-icon green"><Leaf size={20}/></div>
      <div><h2 id="outdoor-title">{t("Best time to go outside")}</h2><p>{preview?t('Sample forecasts'):t('Based on hourly weather and AQI forecasts')} · {t("Next 24 hours")}</p></div>
    </div>
    {best?<div className="outdoor-result">
      <div className="outdoor-time"><CalendarDays size={20}/><div><small>{best.day} · {t("Local time")}</small><strong>{best.time}</strong></div></div>
      <div className="outdoor-metrics">
        <span><Wind size={15}/> Up to {best.aqi} US AQI</span>
        <span><Droplets size={15}/> Up to {best.rain}% rain chance</span>
        <span><Thermometer size={15}/> {best.low===best.high?best.low:best.low+'–'+best.high}°C</span>
      </div>
    </div>:<p className="outdoor-status">{pending?'Checking upcoming conditions…':result?.hasCompleteWindow?'No two-hour window meets the air quality, rain, and temperature criteria in the next 24 hours.':'Hourly weather or AQI forecasts are unavailable for this location.'}</p>}
  </section>;
}

type AirRank = {rank:number|null;total:number;expected:number;tied:boolean};

function AirQualityRank({place}:{place:Place}){
  const {t}=useWeatherLanguage();
  const [result,setResult]=useState<AirRank|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams({lat:String(place.lat),lon:String(place.lon),name:place.name});
    api<AirRank>('/aqi/rank?'+params,{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setResult(data);})
      .catch(()=>{})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[place]);
  return <div className="air-rank" role="status">
    <span><Globe2 size={15}/>{t("Tracked-city AQI rank")}</span>
    {result?.rank!=null?<><b>{result.tied?'Tied ':''}#{result.rank} of {result.total}</b><small>Highest AQI first{result.total<result.expected?' · Some readings unavailable':''}</small></>
      :<small>{loading?'Comparing current readings…':'Ranking unavailable'}</small>}
  </div>;
}

function App(){
  const [language,setLanguage]=useState<WeatherLanguage>(()=>{
    try{
      const saved=localStorage.getItem('ecocast-weather-language');
      return saved==='hi'||saved==='kn'?saved:'en';
    }catch{return 'en';}
  });
  const copy=weatherLanguages[language].copy;
  const t=(text:string)=>translate(language,text);
  useEffect(()=>{
    document.documentElement.lang=language;
    try{localStorage.setItem('ecocast-weather-language',language);}
    catch{/* The selected language remains available for this visit. */}
  },[language]);
  const [place,setPlace]=useState(presets[0]);
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<Place[]>([]);
  const [searchState,setSearchState]=useState('');
  const [searchOpen,setSearchOpen]=useState(false);
  const [section,setSection]=useState<Section>(sectionFromPath);
  const [days,setDays]=useState<'hourly'|7|30>('hourly');
  const [climateView,setClimateView]=useState<'temperature'|'rainfall'|'anomaly'>('temperature');
  const [showMap,setShowMap]=useState(false);
  const [weather,setWeather]=useState<Weather|null>(null);
  const [outlookResult,setOutlookResult]=useState<Pick<Weather,'outlook'|'outlook_error'>|null>(null);
  const [air,setAir]=useState<Air|null>(null);
  const [climate,setClimate]=useState<Climate|null>(null);
  const [insight,setInsight]=useState<Insights|null>(null);
  const [insightStatus,setInsightStatus]=useState<'idle'|'loading'|'error'>('idle');
  const [pending,setPending]=useState(true);
  const [failures,setFailures]=useState<{name:string;message:string}[]>([]);
  const [attempt,retry]=useState(0);

  function select(next:Place){
    setQuery('');setSearchOpen(false);
    if(next.lat===place.lat && next.lon===place.lon) return;
    setPlace(next);setWeather(null);setOutlookResult(null);setAir(null);setClimate(null);setInsight(null);setInsightStatus('idle');
    setFailures([]);setPending(true);
  }
  function navigate(next:Section){
    const page=pageFor(next);
    const path=page?.path??import.meta.env.BASE_URL;
    if(window.location.pathname!==path||window.location.hash) window.history.pushState(null,'',path);
    setSection(next);
    requestAnimationFrame(()=>{
      if(page) window.scrollTo({top:0});
      else document.getElementById(next)?.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }

  useEffect(()=>{
    const restore=()=>setSection(sectionFromPath());
    window.addEventListener('popstate',restore);
    return ()=>window.removeEventListener('popstate',restore);
  },[]);

  const page=pageFor(section);
  useEffect(()=>{
    document.title=page?translate(language,page.title)+' | EcoCast':'EcoCast';
  },[page,language]);

  useEffect(()=>{
    const controller=new AbortController();
    if(query.trim().length<2){setResults([]);setSearchState('');return;}
    setResults([]);setSearchState('Searching cities…');
    const timer=window.setTimeout(()=>{
      api<{results:Place[]}>('/location/search?query='+encodeURIComponent(query.trim()),{signal:controller.signal})
        .then(({results})=>{setResults(results);setSearchState(results.length?'':'No matching cities.');})
        .catch(()=>{if(!controller.signal.aborted){
          const local=presets.filter(city=>city.name.toLowerCase().includes(query.trim().toLowerCase()));
          setResults(local);setSearchState(local.length?'Preset matches':'City search unavailable. Try a preset or the map.');
        }});
    },300);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[query]);

  useEffect(()=>{
    const controller=new AbortController();
    const coords='?lat='+place.lat+'&lon='+place.lon;
    const opts={signal:controller.signal};
    setPending(true);setFailures([]);
    function read<T>(name:string,path:string,save:(data:T)=>void,query=''){
      return api<T>(path+coords+query,opts).then(data=>{if(!controller.signal.aborted)save(data);})
        .catch((error:unknown)=>{
          if(!controller.signal.aborted){
            setFailures(current=>[...current,{name,message:error instanceof Error?error.message:'Request failed'}]);
          }
        });
    }
    Promise.all([read('weather','/weather/forecast',setWeather,'&include_outlook=false'),read('air quality','/aqi/predict',setAir),read('climate','/climate/trends',setClimate)])
      .then(()=>{if(!controller.signal.aborted)setPending(false);});
    return ()=>controller.abort();
  },[place,attempt]);

  useEffect(()=>{
    if(days!==30||outlookResult) return;
    const controller=new AbortController();
    api<Weather>('/weather/forecast?lat='+place.lat+'&lon='+place.lon,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setOutlookResult(result);})
      .catch(()=>{
        if(!controller.signal.aborted)setOutlookResult({outlook:[],outlook_error:'Outlook unavailable.'});
      });
    return ()=>controller.abort();
  },[days,place,outlookResult]);

  useEffect(()=>{
    const controller=new AbortController();
    const current=weather?.current;
    if(!weather&&!air&&!climate) return;
    setInsightStatus('loading');
    const projected=air?.prediction.slice(0,12).flatMap(hour=>hour.aqi===null?[]:[hour.aqi])??[];
    api<Insights>('/insights/recommendations',{signal:controller.signal,method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({temp:current?.temp??null,humidity:current?.humidity??null,rain_prob:weather?.daily[0]?.rain??null,uv:current?.uv_max??current?.uv??0,aqi:air?.aqi??null,predicted_aqi:projected.length?Math.max(...projected):null,temp_anomaly:climate?.delta??null})})
      .then(data=>{if(!controller.signal.aborted){setInsight(data);setInsightStatus('idle');}})
      .catch(()=>{if(!controller.signal.aborted)setInsightStatus('error');});
    return ()=>controller.abort();
  },[weather,air,climate,attempt]);

  const preview=place===presets[0]&&!weather&&!air&&!climate;
  const w=weather??(preview?example.weather:null);
  const a=air??(preview?example.air:null);
  const c=climate??(preview?example.climate:null);
  const advice=insight??(preview?example.insights:null);
  const adviceLoading=insightStatus==='loading'||(pending&&insightStatus!=='error');
  const current=w?.current;
  const conditions=current?weatherState(current.code,current.day,copy):null;
  const warm=(current?.temp??0)>33||(a?.aqi??0)>100;
  const appearance=weatherAppearance(current?.code,current?.day,warm);
  const monthly=c?.monthly.map(row=>({...row,label:month(row.month,language)}));
  const outlook=outlookResult?.outlook??[];
  const chartDays=days===7?w?.daily.map(row=>({...row,label:weekday(row.date,language)})):
    outlook.map(row=>({...row,label:dateLabel(row.date,language)}));
  const tipsIcon={sun:Sun,rain:CloudRain,wind:Wind,leaf:Leaf};
  return <WeatherLanguageContext.Provider value={language}><div className={'app '+appearance}>
    {appearance.endsWith('rainy')&&<div className="weather-rain" aria-hidden="true">
      {Array.from({length:48},(_,index)=>{
        const duration=.65+(index%7)*.09;
        return <i key={index} style={{
          left:(index*37%101)+'%',
          height:(12+index%6*4)+'px',
          opacity:.36+(index%5)*.09,
          animationDuration:duration+'s',
          animationDelay:-duration*((index*17%49)/49)+'s',
        }}/>;
      })}
    </div>}
    <header className="topbar">
      <div className="top-inner">
        <button className="brand" onClick={()=>navigate('overview')} aria-label="EcoCast overview"><span className="brand-mark" aria-hidden="true">
          <span className="brand-sun"/><Cloud className="brand-cloud" size={26} strokeWidth={1.8}/><Leaf className="brand-leaf" size={14} strokeWidth={2}/>
        </span>Eco<span>Cast</span></button>
        <nav aria-label="Dashboard sections">
          {([{id:'overview',text:'Overview',Icon:Layers3},{id:'forecast',text:'Forecast',Icon:CloudSun},{id:'hourly',text:'Hourly',Icon:Clock3},{id:'air',text:'Air Quality',Icon:Wind},{id:'climate',text:'Climate',Icon:Globe2},{id:'compare',text:'Compare',Icon:ArrowLeftRight}] as const).map(({id,text,Icon})=>
            <button key={id} className={section===id?'nav-active':''} aria-current={section===id?(pageFor(id)?'page':'location'):undefined} onClick={()=>navigate(id)}><Icon size={17} aria-hidden="true"/>{t(text)}</button>)}
        </nav>
        <div className="header-utilities">
          <AmbientMusic/>
          <select className="weather-language" aria-label="Weather language" value={language} onChange={event=>setLanguage(event.target.value as WeatherLanguage)}>
            {Object.entries(weatherLanguages).map(([code,option])=><option key={code} value={code} lang={code}>{option.name}</option>)}
          </select>
          <Account/>
          <div className="header-status" data-status={preview||failures.length?'limited':pending?'loading':'live'}><span/>{preview?t("Preview mode"):pending?t("Updating data"):failures.length?t("Limited data"):t("Live data")}</div>
        </div>
      </div>
    </header>
    <main id="overview">
      {failures.length>0&&<div className="data-notice" role="status">
        <Activity size={17}/>
        <span>{failures.map(({name,message})=>name+' — '+message).join(' · ')}</span>
        {!pending&&<button onClick={()=>retry(v=>v+1)}><RefreshCw size={15}/>{t("Retry live data")}</button>}
      </div>}
      <div className="intro">
        {page?<div><h1>{t(page.title)}</h1><p>{[place.name,place.country].filter(Boolean).join(', ')}</p></div>:
          <div><h1>{place.name==='Pinned location'?'Weather at the pin':place.name}</h1><p>{place.country}{current?' · '+dateLabel(current.time.slice(0,10)):''}</p></div>}
        <div className="search-wrap" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setSearchOpen(false);}}>
          <form className="search" onSubmit={event=>{event.preventDefault();if(results[0])select(results[0]);}}><Search size={19}/><input aria-label={t("Search for a city")} placeholder={t("Search any city…")} value={query} onFocus={()=>setSearchOpen(true)} onChange={event=>{setQuery(event.target.value);setSearchOpen(true);}} onKeyDown={event=>{if(event.key==='Escape')setSearchOpen(false);}}/>{query?<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={16}/></button>:<button type="button" className="map-shortcut" aria-label="Open location map" onClick={()=>{setShowMap(true);requestAnimationFrame(()=>document.getElementById('location-map')?.scrollIntoView({behavior:'smooth',block:'center'}));}}><LocateFixed size={18}/></button>}</form>
          {searchOpen&&query.trim().length>=2&&<div className="results">{searchState&&<small role="status">{t(searchState)}</small>}{results.map(city=><button key={city.lat+':'+city.lon} onClick={()=>select(city)}><MapPin size={15}/><span>{city.name}<small>{[city.region,city.country].filter(Boolean).join(', ')}</small></span><ArrowRight size={14}/></button>)}</div>}
        </div>
      </div>
      <div className="preset-bar">{presets.map(city=><button className={place.name===city.name?'selected':''} key={city.name} onClick={()=>select(city)}>{city.name}</button>)}<button className="open-map" onClick={()=>setShowMap(v=>!v)}><LocateFixed size={15}/>{showMap?t("Hide map"):t("Pick on map")}</button>
      </div>

      {showMap&&<section className="card map-card" id="location-map"><div className="card-head"><div className="heading-icon"><MapPin size={20}/></div><div><h2>{t("Explore the map")}</h2><p>{t("Click or tap anywhere to see its temperature and forecast.")}</p></div></div><MapContainer center={[place.lat,place.lon]} zoom={7} scrollWheelZoom={false}><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"/><LocationMap place={place} select={select} weather={w} pending={pending} preview={preview}/></MapContainer></section>}

      {section==='hourly'?<HourlyDetails key={place.lat+':'+place.lon} weather={w} pending={pending} preview={preview}/>:
      section==='compare'?<WeatherCompare origin={place} weather={weather} loading={pending} onSelectOrigin={select}/>:
      section==='air'?<div className="bento air-page">
          <section className="card air-card" id="air">
            <div className="card-head"><div className="heading-icon green"><Wind size={20}/></div><div><h2>{t("Air Quality")}</h2><p>{t("Current conditions · US AQI")}</p></div></div>
            <AirQualityScale value={a?.aqi}/>
            <AirQualityRank key={place.lat+':'+place.lon+':'+attempt} place={place}/>
            <div className="pollutants">{[['PM2.5','pm2_5'],['PM10','pm10'],['O₃','ozone'],['NO₂','nitrogen_dioxide']].map(([label,key])=><div key={key}><small>{label}</small><b>{number(a?.pollutants[key])}</b><span>µg/m³</span></div>)}</div>
          </section>
        <section className="card expanded"><div className="card-head"><div className="heading-icon green"><Activity size={20}/></div><div><h2>{t("48-hour AQI outlook")}</h2><p>{preview?'Illustrative hourly values':a?.prediction.some(p=>p.source==='Random Forest')?'Random Forest with CAMS fallback where inputs are missing':'CAMS forecast where available'}</p></div></div>{a&&a.prediction.some(p=>p.aqi!==null)?<div className="chart medium"><ResponsiveContainer width="100%" height="100%"><AreaChart data={a.prediction.map(p=>({...p,label:new Intl.DateTimeFormat('en',{weekday:'short',hour:'numeric',timeZone:w?.timezone??'UTC'}).format(new Date(p.time))}))}><CartesianGrid vertical={false} stroke="#e7eef1"/><XAxis dataKey="label" tick={axis} minTickGap={30} axisLine={false} tickLine={false}/><YAxis tick={axis} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltip} formatter={(value,name,item)=>[value,'US AQI · '+item.payload.source]}/><Area type="monotone" dataKey="aqi" name="US AQI" fill="#d5f5e6" stroke="#059669" strokeWidth={2}/></AreaChart></ResponsiveContainer></div>:<div className="empty">Hourly air quality data is {pending?'loading':'unavailable'}.</div>}</section>
      </div>:
      section==='climate'?<div className="climate-page">
          <section className="card chart-card" id="climate">
            <div className="card-head"><div className="heading-icon green"><Globe2 size={20}/></div><div><h2>{t("Climate Shift")}</h2><p>{preview?t('Sample climate data'):c?.source??t('Historical baseline vs. recent decade')}</p></div>{c&&<span className="delta">{c.delta>=0?<ArrowUpRight size={15}/>:<ArrowDownRight size={15}/>} {signed(c.delta)}°C</span>}</div>
            <div className="climate-tools"><div className="legend">{c&&climateView!=='anomaly'&&<><span><i style={{background:'#93aabd'}}/>{c.baseline.join('–')}</span><span><i style={{background:'#10ae8d'}}/>{c.recent.join('–')}</span></>}{climateView==='anomaly'&&c&&<span>{signed(c.trend_per_decade)}°C per decade</span>}</div><select aria-label="Climate metric" value={climateView} onChange={event=>setClimateView(event.target.value as typeof climateView)}><option value="temperature">{t("Temperature")}</option><option value="rainfall">{t("Rainfall")}</option><option value="anomaly">{t("Annual anomalies")}</option></select></div>
            {c?<div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={climateView==='anomaly'?c.annual:monthly} margin={{top:8,left:-15,right:8,bottom:0}}><defs><linearGradient id="climate-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#37cba8" stopOpacity={.27}/><stop offset="100%" stopColor="#37cba8" stopOpacity={.03}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#e7eef1" strokeDasharray="4 4"/><XAxis dataKey={climateView==='anomaly'?'year':'label'} tick={axis} minTickGap={13} axisLine={false} tickLine={false}/><YAxis tick={axis} unit={climateView==='rainfall'?'':'°'} axisLine={false} tickLine={false} domain={['auto','auto']}/><Tooltip contentStyle={tooltip} formatter={(value,name)=>[value+(climateView==='rainfall'?' mm':'°C'),name]}/>{climateView!=='anomaly'&&<Area type="monotone" dataKey={climateView==='rainfall'?'baselineRain':'baseline'} name={t("Historical baseline")} stroke="#93aabd" strokeWidth={2} strokeDasharray="5 4" fill="transparent"/>}<Area type="monotone" dataKey={climateView==='rainfall'?'recentRain':climateView==='anomaly'?'anomaly':'recent'} name={climateView==='anomaly'?t("Anomaly"):t("Recent decade")} stroke="#10ae8d" strokeWidth={2.6} fill="url(#climate-fill)"/></AreaChart></ResponsiveContainer></div>:<div className="empty" role="status">{pending?'Loading climate archive…':<><span>{t("Climate archive unavailable.")}</span><button className="compare-chip" onClick={()=>retry(value=>value+1)}>{t("Retry climate data")}</button></>}</div>}
            {c&&<p className="chart-note">{t("{value}°C compared with the historical baseline").replace("{value}",signed(c.delta))}</p>}
          </section>
        <CarbonEmissions key={place.lat+':'+place.lon} place={place}/>
      </div>:<>
      <AnimatePresence mode="wait"><motion.div key={place.lat+':'+place.lon} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.21}}>
        <div className="overview-grid" lang={language}>
          <section className="hero">
            <div className="hero-top"><span className="hero-label"><span/> {preview?copy.sample:copy.current}</span>{a?.aqi!=null&&<button className="hero-aqi" onClick={()=>navigate('air')}>{number(a.aqi)} US AQI <ArrowRight size={13}/></button>}</div>
            <div className="hero-content"><div className="hero-location"><MapPin size={17}/>{place.name}{place.country?', '+place.country:''}</div><div className="hero-reading"><strong>{number(current?.temp==null?null:Math.round(current.temp),'°')}</strong><div><b>{conditions?.label??(pending?t("Loading weather"):t("Weather unavailable"))}</b><small>{copy.feels} {number(current?.feels==null?null:Math.round(current.feels),'°C')}</small></div></div></div>
            {conditions&&<div className="weather-art" aria-hidden="true"><conditions.Icon size={85} strokeWidth={1.35}/></div>}
            <div className="hero-metrics">{[{label:copy.humidity,value:number(current?.humidity,'%'),Icon:Droplets},{label:copy.wind,value:number(current?.wind,' km/h'),Icon:Wind},{label:copy.uv,value:number(current?.uv),Icon:Sun},{label:copy.chance,value:number(w?.daily[0]?.rain,'%'),Icon:CloudRain}].map(({label,value,Icon})=><div key={label}><Icon size={17}/><span><small>{label}</small><b>{value}</b></span></div>)}</div>
          </section>
          <section className="card chart-card" id="forecast">
            <div className="card-head"><div className="heading-icon"><CloudSun size={20}/></div><div><h2>{copy.forecast}</h2><p>{days==='hourly'?t("Hourly conditions in local time"):t("Temperature & precipitation")}</p></div><div className="segmented" aria-label="Forecast range"><button aria-pressed={days==='hourly'} onClick={()=>setDays('hourly')}>{t("Hourly")}</button><button aria-pressed={days===7} onClick={()=>setDays(7)}>{t("7 Days")}</button><button aria-pressed={days===30} onClick={()=>setDays(30)}>{t("30 Days")}</button></div></div>
            {days==='hourly'?<HourlyForecast weather={w} pending={pending}/>:<>
            <div className="legend"><span><i style={{background:'#149fda'}}/>{days===7?t("High temp"):t("Mean temp")}</span>{days===7&&<span><i style={{background:'#73bede'}}/>{t("Low temp")}</span>}<span><i style={{background:'#b8e9f7'}}/>{days===7?t("Rain chance"):t("Precipitation")}</span></div>
            {chartDays?.length?<div className="chart"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={chartDays} margin={{top:8,left:-15,right:-15,bottom:0}}><CartesianGrid vertical={false} stroke="#e7eef1" strokeDasharray="4 4"/><XAxis dataKey="label" tick={axis} minTickGap={days===30?22:4} axisLine={false} tickLine={false}/><YAxis yAxisId="temp" tick={axis} unit="°" domain={['dataMin - 3','dataMax + 2']} tickCount={5} axisLine={false} tickLine={false}/><YAxis yAxisId="rain" orientation="right" tick={axis} unit={days===7?'%':''} domain={days===7?[0,100]:[0,'auto']} tickCount={5} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltip} formatter={(value,name)=>[value+(name==='Rain chance'?'%':name==='Precipitation'?' mm':'°C'),name]}/>{days===7?<Bar yAxisId="rain" dataKey="rain" name={t("Rain chance")} fill="#d3eff9" barSize={24} radius={[5,5,0,0]}/>:<Line yAxisId="rain" type="monotone" dataKey="precipitation" name={t("Precipitation")} stroke="#72cce8" strokeWidth={2} dot={false}/>}<Line yAxisId="temp" type="monotone" dataKey={days===7?'high':'temperature'} name={days===7?t("High temp"):t("Mean temp")} stroke="#149fda" strokeWidth={2.7} dot={days===7?{r:3,strokeWidth:2,fill:'white'}:false}/>{days===7&&<Line yAxisId="temp" type="monotone" dataKey="low" name={t("Low temp")} stroke="#73bede" strokeWidth={2} strokeDasharray="5 4" dot={false}/>}</ComposedChart></ResponsiveContainer></div>:<div className="empty">{pending?t("Loading forecast…"):days===30?(outlookResult?.outlook_error??t('Loading forecast…')):t("Forecast unavailable.")}</div>}
            {days===7&&w&&<div className="day-icons">{w.daily.map(d=>{const {Icon,label}=weatherState(d.code);return <span key={d.date} title={label} aria-label={label}><Icon size={18}/></span>;})}</div>}
            {days===30&&outlook.length>0&&<p className="chart-note">Days 1–7 use Open-Meteo. Days 8–30 use the seasonal model.</p>}
            </>}
            {((days===30&&outlookResult&&!outlook.length)||(days!==30&&failures.some(failure=>failure.name==='weather')))&&
              <button type="button" className="compare-chip" onClick={()=>days===30?setOutlookResult(null):retry(value=>value+1)}>
                <RefreshCw size={14}/>{t("Retry live data")}
              </button>}
            <a className="hourly-details-link" href={pages.hourly.path} onClick={event=>{
              if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
              event.preventDefault();navigate('hourly');
            }}>{t("Detailed hourly forecast")} <ArrowRight size={15}/></a>
          </section>
          <div className="briefing-main">
            <WeatherBriefing place={place} weather={w} preview={preview} pending={pending}/>
          </div>
          <div className="briefing-side">
        <OutdoorTiming weather={w} air={a} pending={pending} preview={preview}/>
        <section className="card actions">
          <div className="section-title"><div className="heading-icon amber"><Sun size={20}/></div><div><h2>{t("Smart Actions")}</h2><p>{preview?t('Sample guidance'):weather&&air?t('Based on local weather and air quality'):t('Based on available local data')}</p></div></div>
          {advice?.tips.map(tip=>{const Icon=tipsIcon[tip.icon as keyof typeof tipsIcon]??Leaf;return <div className={'tip '+tip.tone} key={t(tip.title)}><Icon size={20}/><div><b>{t(tip.title)}</b><p>{t(tip.detail)}</p></div></div>;})}
          {!advice&&<div className="empty" role="status">{adviceLoading?t('Loading local guidance…'):<>
            <span>{t("Local guidance is unavailable.")}</span><button className="compare-chip" onClick={()=>retry(value=>value+1)}>{t("Retry Smart Actions")}</button>
          </>}</div>}
        </section>
          </div>
        </div>
        <section className="goals" id="sdgs">
          <div className="section-title"><img className="sdg-wheel" src={import.meta.env.BASE_URL+'sdg/wheel.png'} alt="" width="38" height="38"/><div><h2>{t("Sustainable Development Goals")}</h2><p>{t("Local indicators and everyday actions for three UN goals")}</p></div></div>
          <div className="goal-grid">{advice?.goals.map(goal=>
            <article className="card goal" key={goal.id}>
              <div className="goal-head">
                <img className="goal-icon" src={import.meta.env.BASE_URL+'sdg/'+goal.id+'.png'} alt="" width="84" height="84"/>
                <div><small>SDG {goal.id}</small><h3>{t(goal.name)}</h3></div>
              </div>
              <div className="progress-label">{t("Local impact score")} <b>{number(goal.score,' / 100')}</b></div>
              <progress max="100" value={goal.score??0} aria-label={goal.name+' impact score'}/>
              <details><summary>{t("Micro-habit")}</summary><p>{t(goal.habit)}</p></details>
            </article>
          )}</div>
          {!advice&&<p className="empty">{t(adviceLoading?'Impact indicators are loading.':'Impact indicators are unavailable.')}</p>}
        </section>
      </motion.div></AnimatePresence>
      <WeatherNews key={place.lat+':'+place.lon} place={place}/>
      </>}
      {preview&&<div className="data-notice" role="status"><Activity size={17}/><span>{pending?'Showing illustrative Bengaluru data while connecting.':'Showing illustrative Bengaluru data. Live services are unavailable.'}</span></div>}
      <footer><div><Leaf size={16}/> EcoCast</div><span>{t("Weather and climate data from")} <a href="https://open-meteo.com/">Open-Meteo</a> · Air quality from CAMS</span><a href="https://sdgs.un.org/goals">UN Sustainable Development Goals <ArrowUpRight size={13}/></a></footer>
    </main>
  </div></WeatherLanguageContext.Provider>;
}

createRoot(document.getElementById('root')!).render(<App/>);
