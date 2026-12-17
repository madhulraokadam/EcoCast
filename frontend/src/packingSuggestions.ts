import type {Weather} from './data';

export function packingSuggestions(day:Weather['daily'][number],t:(text:string)=>string=(text)=>text){
  const suggestions:{item:string;reason:string}[]=[];
  const snow=[71,73,75,77,85,86].includes(day.code);
  const rain=(day.code>=51&&day.code<=67)||(day.code>=80&&day.code<=82);
  const thunder=day.code>=95&&day.code<=99;
  if(day.low!=null&&day.low<=5){
    suggestions.push({item:'Insulated jacket',reason:t('Forecast low of {value}').replace('{value}',Math.round(day.low)+'°C')});
  }else if(day.low!=null&&day.low<=15){
    suggestions.push({item:'Light jacket',reason:t('Forecast low of {value}').replace('{value}',Math.round(day.low)+'°C')});
  }
  if(snow) suggestions.push({item:'Waterproof boots',reason:t('Snow is in the forecast')});
  if(thunder) suggestions.push({item:'Rain jacket',reason:t('Thunderstorms are in the forecast')});
  else if(rain||(!snow&&day.rain!=null&&day.rain>=40)){
    suggestions.push({item:'Umbrella',reason:rain?t('Rain is in the forecast'):t('{value}% chance of precipitation').replace('{value}',String(Math.round(day.rain)))});
  }
  if(day.high!=null&&day.high>=30){
    suggestions.push({item:'Lightweight clothing',reason:t('Forecast high of {value}').replace('{value}',Math.round(day.high)+'°C')});
  }
  return suggestions;
}
export function tripPackingSuggestions(days:Weather['daily'],t?:(text:string)=>string){
  const packing=new Map<string,{item:string;reason:string;date:string}>();
  for(const day of days){
    for(const suggestion of packingSuggestions(day,t)){
      if(!packing.has(suggestion.item)) packing.set(suggestion.item,{...suggestion,date:day.date});
    }
  }
  if(packing.has('Insulated jacket')) packing.delete('Light jacket');
  if(packing.has('Rain jacket')) packing.delete('Umbrella');
  return [...packing.values()];
}
