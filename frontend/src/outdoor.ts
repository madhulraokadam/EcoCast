import type {Air, Weather} from './data';

const hourMs = 3_600_000;

export function outdoorWindow(weather:Weather, air:Air, now=Date.now()){
  const local = new Intl.DateTimeFormat('en-CA',{
    timeZone:weather.timezone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',hourCycle:'h23',
  });
  const display = new Intl.DateTimeFormat('en',{timeZone:weather.timezone,hour:'numeric',minute:'2-digit'});
  const calendar = new Intl.DateTimeFormat('en',{timeZone:weather.timezone,weekday:'short',month:'short',day:'numeric'});
  const weatherHours = new Map(weather.hourly?.map(hour=>[hour.time,hour]));
  const airHours = new Map(air.prediction.map(hour=>[Math.floor(Date.parse(hour.time)/hourMs)*hourMs,hour.aqi]));
  const choices = [];
  let hasCompleteWindow = false;

  for(const [start, firstAQI] of airHours){
    if(start<now || start>now+24*hourMs) continue;
    const secondAQI=airHours.get(start+hourMs);
    if(firstAQI==null||secondAQI==null) continue;
    const hours=[start,start+hourMs].map(time=>{
      const parts=local.formatToParts(time);
      const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(p=>p.type===type)?.value;
      const hour=part('hour');
      return {clock:Number(hour),forecast:weatherHours.get(part('year')+'-'+part('month')+'-'+part('day')+'T'+hour+':00')};
    });
    const [first,second]=hours;
    if(first.clock<7 || second.clock>19 || second.clock!==first.clock+1) continue;
    const a=first.forecast,b=second.forecast;
    if(a?.temp==null||b?.temp==null||a.rain==null||b.rain==null) continue;

    hasCompleteWindow=true;
    const aqi=Math.max(firstAQI,secondAQI);
    const rain=Math.max(a.rain,b.rain);
    const low=Math.round(Math.min(a.temp,b.temp));
    const high=Math.round(Math.max(a.temp,b.temp));
    if(aqi>100 || rain>55 || low<10 || high>33) continue;
    const temperaturePenalty=Math.max(Math.abs(a.temp-22),Math.abs(b.temp-22));
    choices.push({
      day:calendar.format(start),
      time:display.format(start)+'–'+display.format(start+2*hourMs),
      aqi,rain,low,high,
      score:aqi+rain*.65+temperaturePenalty*3,
      start,
    });
  }

  choices.sort((a,b)=>a.score-b.score||a.start-b.start);
  return {best:choices[0],hasCompleteWindow};
}

