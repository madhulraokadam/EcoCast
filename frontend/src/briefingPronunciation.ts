const hindiNumbers = (
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस '+
  'बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस '+
  'चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ '+
  'साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी '+
  'अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ'
).split(' ');
const kannadaUnits='ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು'.split(' ');
const kannadaTeens='ಹತ್ತು ಹನ್ನೊಂದು ಹನ್ನೆರಡು ಹದಿಮೂರು ಹದಿನಾಲ್ಕು ಹದಿನೈದು ಹದಿನಾರು ಹದಿನೇಳು ಹದಿನೆಂಟು ಹತ್ತೊಂಬತ್ತು'.split(' ');
const kannadaTens=['ಇಪ್ಪತ್ತು','ಮೂವತ್ತು','ನಲವತ್ತು','ಐವತ್ತು','ಅರವತ್ತು','ಎಪ್ಪತ್ತು','ಎಂಬತ್ತು','ತೊಂಬತ್ತು'];
const kannadaStems=['ಇಪ್ಪತ್ತ','ಮೂವತ್ತ','ನಲವತ್ತ','ಐವತ್ತ','ಅರವತ್ತ','ಎಪ್ಪತ್ತ','ಎಂಬತ್ತ','ತೊಂಬತ್ತ'];
const kannadaEndings=['','ೊಂದು','ೆರಡು','ಮೂರು','ನಾಲ್ಕು','ೈದು','ಾರು','ೇಳು','ೆಂಟು','ೊಂಬತ್ತು'];

const cityNames:Record<string,[string,string]>={
  Bengaluru:['बेंगलुरु','ಬೆಂಗಳೂರು'], Bangalore:['बेंगलुरु','ಬೆಂಗಳೂರು'],
  'New Delhi':['नई दिल्ली','ನವದೆಹಲಿ'], Tokyo:['टोक्यो','ಟೋಕಿಯೊ'],
  London:['लंदन','ಲಂಡನ್'], 'New York':['न्यूयॉर्क','ನ್ಯೂಯಾರ್ಕ್'],
  Srinagar:['श्रीनगर','ಶ್ರೀನಗರ'], Mumbai:['मुंबई','ಮುಂಬೈ'],
  Mysuru:['मैसूरु','ಮೈಸೂರು'], Chennai:['चेन्नई','ಚೆನ್ನೈ'],
  Hyderabad:['हैदराबाद','ಹೈದರಾಬಾದ್'], Kolkata:['कोलकाता','ಕೋಲ್ಕತ್ತಾ'],
};

function kannadaNumber(value:number){
  if(value<10) return kannadaUnits[value];
  if(value<20) return kannadaTeens[value-10];
  if(value===100) return 'ನೂರು';
  const index=Math.floor(value/10)-2;
  const unit=value%10;
  if(unit===0) return kannadaTens[index];
  if(unit===3||unit===4) return kannadaTens[index]+' '+kannadaUnits[unit];
  return kannadaStems[index]+kannadaEndings[unit];
}

export function briefingPronunciation(text:string,language:'hi'|'kn',place:string){
  const name=cityNames[place]?.[language==='hi'?0:1];
  const localized=name&&text.startsWith(place)?name+text.slice(place.length):text;
  return localized.replace(/-?\d+/g,raw=>{
    const value=Number(raw);
    const magnitude=Math.abs(value);
    if(magnitude>100) return raw;
    const number=language==='hi'?hindiNumbers[magnitude]:kannadaNumber(magnitude);
    return (value<0?(language==='hi'?'शून्य से नीचे ':'ಸೊನ್ನೆಗಿಂತ ಕಡಿಮೆ '):'')+number;
  });
}
