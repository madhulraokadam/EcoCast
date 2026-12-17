export type Place = {name:string; country:string; countryCode?:string; region?:string; lat:number; lon:number; timezone?:string};
export type Hour = {
  time:string;temp:number|null;rain:number|null;wind:number|null;
  feels?:number|null;amount?:number|null;cloud?:number|null;dew?:number|null;
  humidity?:number|null;direction?:number|null;pressure?:number|null;code?:number|null;day?:number|null;
};
export type Weather = {timezone:string; current:{time:string;temp:number|null;feels:number|null;humidity:number|null;wind:number|null;code:number;day:boolean;uv:number|null;uv_max:number|null}; hourly?:Hour[];daily:{date:string;low:number;high:number;rain:number;precipitation:number;code:number;sunrise?:string|null;sunset?:string|null}[];outlook:{date:string;temperature:number;precipitation:number;source:string}[];outlook_error?:string};
export type Air = {aqi:number|null;pollutants:Record<string,number|null>;prediction:{time:string;aqi:number|null;source:string}[];training_samples:number};
export type Climate = {source?:string;baseline:number[];recent:number[];delta:number;trend_per_decade:number;monthly:{month:number;baseline:number;recent:number;baselineRain:number;recentRain:number}[];annual:{year:number;anomaly:number;rainfall:number}[]};
export type Insights = {tips:{tone:string;icon:string;title:string;detail:string}[];goals:{id:number;name:string;score:number|null;habit:string}[]};
export const presets:Place[] = [
  {name:'Bengaluru',country:'India',countryCode:'IN',lat:12.9716,lon:77.5946},
  {name:'New Delhi',country:'India',countryCode:'IN',lat:28.6139,lon:77.209},
  {name:'Tokyo',country:'Japan',countryCode:'JP',lat:35.6762,lon:139.6503},
  {name:'London',country:'United Kingdom',countryCode:'GB',lat:51.5072,lon:-0.1276},
  {name:'New York',country:'United States',countryCode:'US',lat:40.7128,lon:-74.006},
];

const day = (offset:number) => new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
const daily = [27,28,29,27,26,28,30].map((high,i)=>({date:day(i),high,low:[18,19,20,19,18,20,21][i],rain:[20,15,30,52,38,20,12][i],precipitation:[0,0,1,3,2,0,0][i],code:[2,1,2,61,3,2,0][i],sunrise:day(i)+'T06:34',sunset:day(i)+'T18:02'}));
const hourly = daily.flatMap(day => Array.from({length:24},(_,hour)=>{
  const warmth = (1+Math.cos((hour-15)*Math.PI/12))/2;
  return {time:day.date+'T'+String(hour).padStart(2,'0')+':00',
    temp:Math.round(day.low+(day.high-day.low)*warmth),
    rain:Math.round(day.rain*(.25+.75*warmth)),
    wind:Math.round(7+9*warmth),code:day.code,day:Number(hour>=7&&hour<18),
    feels:Math.round(day.low+(day.high-day.low)*warmth+1),amount:day.precipitation/24,
    cloud:Math.round(20+40*(1-warmth)),dew:14,humidity:Math.round(55+20*(1-warmth)),direction:85,pressure:1014};
}));
const exampleYear = new Date().getFullYear()-1;
export const example = {
  weather:{timezone:'Asia/Kolkata',current:{time:day(0)+'T12:00',temp:27,feels:29,humidity:64,wind:14,code:2,day:true,uv:5,uv_max:5},daily,hourly,outlook:Array.from({length:30},(_,i)=>({date:day(i),temperature:24+Math.sin(i/3)*2+Math.sin(i/7),precipitation:Math.max(0,Math.sin(i/2)*3),source:'Illustrative data'}))} as Weather,
  air:{aqi:42,pollutants:{pm2_5:9.8,pm10:22.4,ozone:38.2,nitrogen_dioxide:12.6},prediction:Array.from({length:48},(_,i)=>({time:new Date(Date.now()+(i+1)*3600000).toISOString(),aqi:Math.round(41+Math.sin(i/6)*8),source:'Illustrative data'})),training_samples:0} as Air,
  climate:{baseline:[exampleYear-29,exampleYear-19],recent:[exampleYear-9,exampleYear],delta:1.2,trend_per_decade:.42,monthly:Array.from({length:12},(_,i)=>({month:i+1,baseline:24+Math.sin((i-1)/2)*3,recent:25.2+Math.sin((i-1)/2)*3,baselineRain:70+Math.sin((i-4)/2)*60,recentRain:80+Math.sin((i-4)/2)*63})),annual:Array.from({length:30},(_,i)=>({year:exampleYear-29+i,anomaly:i*.04+Math.sin(i)*.25,rainfall:970+Math.sin(i)*175}))} as Climate,
  insights:{tips:[{tone:'green',icon:'leaf',title:'Good conditions for a greener trip',detail:'Mild temperatures and clean air make it a good time to walk, cycle, or take public transit.'}],goals:[{id:3,name:'Good Health & Well-being',score:86,habit:'Plan outdoor exercise for the cleanest and coolest hours.'},{id:11,name:'Sustainable Cities & Communities',score:83,habit:'Replace a short car trip with a walk or a ride on public transit.'},{id:13,name:'Climate Action',score:66,habit:'Reduce energy use by shading sun-facing windows.'}]} as Insights,
};
const base = import.meta.env.VITE_API_BASE ?? '/api/v1';
export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const response = await fetch(base+path,options);
  const contentType=response.headers.get('content-type')??'';
  if(!contentType.includes('application/json')){
    throw new Error('EcoCast API returned a web page or could not be reached. HTTP '+response.status);
  }
  const data=await response.json();
  if(!response.ok) throw new Error(typeof data?.detail==='string'?data.detail:'Data service unavailable. HTTP '+response.status);
  return data as T;
}
