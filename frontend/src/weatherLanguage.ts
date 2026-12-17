import {createContext,useContext} from 'react';
import {translate} from './siteTranslations';

const english={clear:'Clear skies',partly:'Partly cloudy',overcast:'Overcast',fog:'Foggy',rain:'Rain',snow:'Snow',showers:'Showers',storm:'Thunderstorms',unavailable:'Unavailable',current:'Current weather',sample:'Sample conditions',feels:'Feels like',humidity:'Humidity',wind:'Wind',uv:'UV Index',chance:'Rain chance',forecast:'Weather Forecast',sunrise:'Sunrise',sunset:'Sunset',time:'Time',conditions:'Conditions',temperature:'Temperature',readings:'Hourly readings',ahead:'The day ahead',local:'Local time'};
type WeatherCopy=Record<keyof typeof english,string>;
export const weatherLanguages={
  en:{name:'English',copy:english},
  hi:{name:'हिन्दी',copy:{clear:'साफ़ आसमान',partly:'आंशिक बादल',overcast:'बादल छाए हैं',fog:'कोहरा',rain:'बारिश',snow:'बर्फ़बारी',showers:'बौछारें',storm:'आंधी और गरज',unavailable:'उपलब्ध नहीं',current:'वर्तमान मौसम',sample:'नमूना मौसम',feels:'महसूस होता है',humidity:'आर्द्रता',wind:'हवा',uv:'यूवी सूचकांक',chance:'बारिश की संभावना',forecast:'मौसम का पूर्वानुमान',sunrise:'सूर्योदय',sunset:'सूर्यास्त',time:'समय',conditions:'मौसम',temperature:'तापमान',readings:'प्रति घंटे का विवरण',ahead:'आज का मौसम',local:'स्थानीय समय'}},
  kn:{name:'ಕನ್ನಡ',copy:{clear:'ತಿಳಿ ಆಕಾಶ',partly:'ಭಾಗಶಃ ಮೋಡ',overcast:'ಮೋಡ ಕವಿದಿದೆ',fog:'ಮಂಜು',rain:'ಮಳೆ',snow:'ಹಿಮಪಾತ',showers:'ಮಳೆಯ ತುಂತುರು',storm:'ಗುಡುಗು ಸಹಿತ ಮಳೆ',unavailable:'ಲಭ್ಯವಿಲ್ಲ',current:'ಪ್ರಸ್ತುತ ಹವಾಮಾನ',sample:'ಮಾದರಿ ಹವಾಮಾನ',feels:'ಅನುಭವವಾಗುವ ತಾಪಮಾನ',humidity:'ತೇವಾಂಶ',wind:'ಗಾಳಿ',uv:'ಯುವಿ ಸೂಚ್ಯಂಕ',chance:'ಮಳೆಯ ಸಾಧ್ಯತೆ',forecast:'ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ',sunrise:'ಸೂರ್ಯೋದಯ',sunset:'ಸೂರ್ಯಾಸ್ತ',time:'ಸಮಯ',conditions:'ಹವಾಮಾನ',temperature:'ತಾಪಮಾನ',readings:'ಗಂಟೆಗಂಟೆಯ ವಿವರ',ahead:'ದಿನದ ಮುನ್ಸೂಚನೆ',local:'ಸ್ಥಳೀಯ ಸಮಯ'}},
} satisfies Record<string,{name:string;copy:WeatherCopy}>;
export type WeatherLanguage=keyof typeof weatherLanguages;
export const WeatherLanguageContext=createContext<WeatherLanguage>('en');
export function useWeatherLanguage(){
  const language=useContext(WeatherLanguageContext);
  return {language,copy:weatherLanguages[language].copy,t:(text:string)=>translate(language,text)};
}
