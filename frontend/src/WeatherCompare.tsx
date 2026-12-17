import {useWeatherLanguage} from './weatherLanguage';
import {useEffect,useState} from 'react';
import {ArrowLeftRight,ArrowRight,CloudSun,Luggage,MapPin,Search} from 'lucide-react';
import {api,type Place,type Weather} from './data';
import {BestTravelDay} from './BestTravelDay';
import {weatherState} from './HourlyDetails';
import {tripPackingSuggestions} from './packingSuggestions';

const srinagar:Place={name:'Srinagar',region:'Jammu and Kashmir',country:'India',lat:34.0837,lon:74.7973};
const format=(value:number|null|undefined,unit:string)=>value==null?'—':Math.round(value)+unit;

export function WeatherCompare({origin,weather,loading,onSelectOrigin}:{origin:Place;weather:Weather|null;loading:boolean;onSelectOrigin:(place:Place)=>void}){
  const {t,copy,language}=useWeatherLanguage();
  const calendar=new Intl.DateTimeFormat(language,{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
  const displayDate=(date:string)=>calendar.format(new Date(date+'T12:00:00Z'));
  const [destination,setDestination]=useState(srinagar);
  const [departureDate,setDepartureDate]=useState('');
  const [arrivalDate,setArrivalDate]=useState('');
  const [stayThrough,setStayThrough]=useState('');
  const [forecast,setForecast]=useState<Weather|null>(null);
  const [forecastError,setForecastError]=useState(false);
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<Place[]>([]);
  const [status,setStatus]=useState('');
  const [attempt,retry]=useState(0);
  const same=origin.lat===destination.lat&&origin.lon===destination.lon;
  const travelForecast=same?weather:forecast;

  useEffect(()=>{
    if(same) return;
    const controller=new AbortController();
    const params=new URLSearchParams({lat:String(destination.lat),lon:String(destination.lon)});
    api<Weather>('/weather/forecast?'+params+'&include_outlook=false',{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setForecast(data);})
      .catch(()=>{if(!controller.signal.aborted)setForecastError(true);});
    return ()=>controller.abort();
  },[destination,same,attempt]);

  useEffect(()=>{
    if(query.trim().length<2) return;
    const controller=new AbortController();
    const timer=window.setTimeout(()=>{
      api<{results:Place[]}>('/location/search?query='+encodeURIComponent(query.trim()),{signal:controller.signal})
        .then(({results})=>{if(!controller.signal.aborted){setResults(results);setStatus(results.length?'':'No matching cities.');}})
        .catch(()=>{if(!controller.signal.aborted)setStatus('City search is unavailable.');});
    },250);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[query]);

  function choose(place:Place){
    const changed=place.lat!==destination.lat||place.lon!==destination.lon;
    if(changed){setForecast(null);setForecastError(false);setDestination(place);}
    setQuery('');setStatus('');setResults([]);
  }

  const left=new Map(weather?.daily.map(day=>[day.date,day]));
  const right=new Map(travelForecast?.daily.map(day=>[day.date,day]));
  const dates=[...new Set([...left.keys(),...right.keys()])].sort();
  const destinationDays=travelForecast?.daily??[];
  const departureDays=(weather?.daily??destinationDays).filter(day=>day.date<=(destinationDays.at(-1)?.date??day.date));
  const departure=departureDays.find(day=>day.date===departureDate)??departureDays[0];
  const arrivalDays=destinationDays.filter(day=>!departure||day.date>=departure.date);
  const arrival=arrivalDays.find(day=>day.date===arrivalDate)??arrivalDays[0];
  const laterDays=arrivalDays.filter(day=>arrival&&day.date>arrival.date);
  const lastDay=laterDays.find(day=>day.date===stayThrough)??arrival;
  const stay=arrival&&lastDay?arrivalDays.filter(day=>day.date>=arrival.date&&day.date<=lastDay.date):[];
  const packing=tripPackingSuggestions(stay,t);
  const originDeparture=departure?left.get(departure.date):undefined;
  const difference=arrival?.high!=null&&originDeparture?.high!=null
    ?Math.round(arrival.high-originDeparture.high):null;

  function swapCities(){
    choose(origin);
    onSelectOrigin(destination);
  }
  const places=[{place:origin,data:weather,pending:loading},{place:destination,data:travelForecast,pending:same?loading:!forecastError}];
  return <section aria-label="Weather comparison">
    <div className="card compare-picker">
      <label htmlFor="compare-search">{t("Destination city")}</label>
      <form onSubmit={event=>{event.preventDefault();if(results[0])choose(results[0]);}}>
        <Search size={17}/><input id="compare-search" value={query} placeholder={t("Search for a destination")}
          onChange={event=>{const next=event.target.value;setQuery(next);setResults([]);setStatus(next.trim().length>=2?'Searching…':'');}}/>
      </form>
      <button type="button" className="compare-chip compare-swap" disabled={same} onClick={swapCities}><ArrowLeftRight size={15} aria-hidden="true"/>{t("Swap cities")}</button>
      {query.trim().length>=2&&<div className="compare-results">
        {status&&<p role="status">{status}</p>}
        {results.map(place=><button type="button" key={place.lat+':'+place.lon} onClick={()=>choose(place)}>
          <MapPin size={15}/><span>{[place.name,place.region,place.country].filter(Boolean).join(', ')}</span><ArrowRight size={15}/>
        </button>)}
      </div>}
    </div>

    <div className="compare-grid">
      {places.map(({place,data,pending},index)=>{
        const now=data?.current;
        const condition=now?weatherState(now.code,now.day,copy):null;
        return <section className="card compare-city" key={index}>
          <div className="card-head"><div className="heading-icon"><CloudSun size={20}/></div><div>
            <h2>{place.name}</h2><p>{index===0?t("Starting point"):t("Destination")}{place.region?' · '+place.region:''}</p>
          </div></div>
          {now?<div className="compare-current">{condition&&<condition.Icon size={27}/>}<strong>{format(now.temp,'°C')}</strong><span>{condition?.label}</span></div>
            :<p className="compare-note" role="status">{pending?t('Loading current weather…'):t('Current weather unavailable.')}</p>}
          {index===1&&!same&&forecastError&&<button className="compare-chip" onClick={()=>{setForecastError(false);retry(value=>value+1);}}>{t("Retry destination")}</button>}
        </section>;
      })}
    </div>

    {arrival&&<section className="card trip-summary" aria-label="Trip weather summary">
      <div><small>{t('Arrival in {city}').replace('{city}',destination.name)}</small><b>{displayDate(arrival.date)} · {weatherState(arrival.code,true,copy).label}</b></div>
      {difference!==null&&<div><small>{t("Arrival high vs. departure high")}</small>
        <b>{difference===0?'Same temperature':Math.abs(difference)+'°C '+(difference>0?'warmer':'cooler')}</b></div>}
      {arrival.rain!=null&&<div><small>{t("Precipitation chance on arrival")}</small><b>{format(arrival.rain,'%')}</b></div>}
    </section>}

    <BestTravelDay key={destination.lat+':'+destination.lon}
      destination={destination} days={arrivalDays} timezone={travelForecast?.timezone??'UTC'}
      onChoose={date=>setArrivalDate(date)}/>
    <div className="compare-plan">
    <section className="card packing-card" aria-labelledby="packing-title">
      <div className="card-head">
        <div className="heading-icon green"><Luggage size={20}/></div>
        <div><h2 id="packing-title">{t("What to pack")}</h2><p>{t('Based on the forecast for {city}').replace('{city}',destination.name)}</p></div>
      </div>
      <div className="trip-dates">
        <label>{t('Departure from {city}').replace('{city}',origin.name)}
          <select value={departure?.date??''} disabled={!departure} onChange={event=>setDepartureDate(event.target.value)}>
            {!departure&&<option value="">{t("No dates available")}</option>}
            {departureDays.map(day=><option value={day.date} key={day.date}>{displayDate(day.date)}</option>)}
          </select>
        </label>
        <label>{t('Arrival in {city}').replace('{city}',destination.name)}
          <select value={arrival?.date??''} disabled={!arrival} onChange={event=>setArrivalDate(event.target.value)}>
            {!arrival&&<option value="">{t("No dates available")}</option>}
            {arrivalDays.map(day=><option value={day.date} key={day.date}>{displayDate(day.date)}</option>)}
          </select>
        </label>
        <label>{t("Stay through")}
          <select value={lastDay?.date===arrival?.date?'':lastDay?.date??''} disabled={!laterDays.length} onChange={event=>setStayThrough(event.target.value)}>
            <option value="">{t("Arrival day only")}</option>
            {laterDays.map(day=><option value={day.date} key={day.date}>{displayDate(day.date)}</option>)}
          </select>
        </label>
      </div>
      <p className="compare-note">{t("Dates are limited to available forecasts.")}</p>
      <div aria-live="polite">
        {originDeparture&&<p className="packing-conditions">Departure · {weatherState(originDeparture.code,true,copy).label} · {format(originDeparture.low,'°C')} / {format(originDeparture.high,'°C')}</p>}
        {arrival&&lastDay?<>
          <p className="packing-conditions">{destination.name} · {displayDate(arrival.date)}{lastDay.date!==arrival.date?' – '+displayDate(lastDay.date):''}</p>
          {packing.length?<ul className="packing-items">{packing.map(({item,reason,date})=><li key={item}><b>{t(item)}</b><span>{reason} · {displayDate(date)}</span></li>)}</ul>
            :<p className="compare-note">{stay.some(day=>day.low==null||day.high==null||day.rain==null)?'Some forecast details are missing.':'The forecast doesn’t call for extra cold, heat, or rain gear.'}</p>}
        </>:<p className="compare-note">{places[1].pending?t('Loading the destination forecast…'):t('Packing suggestions require a destination forecast.')}</p>}
      </div>
    </section>

    <section className="card compare-table">
      <h2>{t("Daily forecast comparison")}</h2>
      <p>{t("High and low temperatures and rain chance, aligned by each city’s local date.")}</p>
      {dates.length?<div className="compare-table-scroll" tabIndex={0} role="region" aria-label="Scrollable forecast comparison">
        <table><thead><tr><th scope="col">{t("Date")}</th><th scope="col">{origin.name}</th><th scope="col">{destination.name}</th></tr></thead>
          <tbody>{dates.map(date=><tr key={date} className={stay.some(day=>day.date===date)?'compare-travel-day':undefined}>
            <th scope="row">{displayDate(date)}{date===departure?.date&&<small className="trip-date-tag">{t("Departure")}</small>}{date===arrival?.date&&<small className="trip-date-tag">{t("Arrival")}</small>}</th>
            {[left.get(date),right.get(date)].map((day,index)=>{
              const condition=day?weatherState(day.code,true,copy):null;
              return <td key={index}>{day?<div className="compare-day">
                {condition&&<condition.Icon size={17} aria-label={condition.label}/>}
                <strong>{format(day.high,'°')} / {format(day.low,'°')}</strong>
                <span>{day.rain==null?'Rain chance unavailable':format(day.rain,'%')+' rain'}</span>
              </div>:<span className="compare-note">{t("Unavailable")}</span>}</td>;
            })}
          </tr>)}</tbody>
        </table>
      </div>:<p className="compare-note" role="status">{loading||(!forecastError&&!forecast&&!same)?t('Loading forecasts…'):t('Daily forecasts unavailable.')}</p>}
    </section>
    </div>
  </section>;
}
