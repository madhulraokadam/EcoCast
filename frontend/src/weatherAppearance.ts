export function weatherAppearance(code:number|null|undefined, daytime:boolean|undefined, warm:boolean){
  const raining=code!=null&&((code>=51&&code<=67)||(code>=80&&code<=82)||(code>=95&&code<=99));
  if(daytime===false) return raining?'night rainy':'night';
  if(raining) return 'rainy';
  if(daytime&&(code===0||code===1||code===2)) return 'sunny';
  return warm?'warm':'';
}
