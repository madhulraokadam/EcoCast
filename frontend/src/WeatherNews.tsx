import {useEffect,useState} from 'react';
import {ArrowUpRight,Newspaper,RefreshCw} from 'lucide-react';
import {api,type Place} from './data';

type Article = {title:string; url:string; source:string; published:string};

export function WeatherNews({place}:{place:Place}){
  const [articles,setArticles]=useState<Article[]|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const location=place.name==='Pinned location'?'':place.name;

  useEffect(()=>{
    const controller=new AbortController();
    api<{articles:Article[]}>('/news/weather?location='+encodeURIComponent(location),{signal:controller.signal})
      .then(({articles})=>{if(!controller.signal.aborted)setArticles(articles);})
      .catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[location,attempt]);

  return <section className="weather-news" id="news" aria-labelledby="news-title">
    <div className="section-title">
      <div className="heading-icon"><Newspaper size={20}/></div>
      <div><h2 id="news-title">Weather News</h2><p>{location?'Recent headlines for '+location:'Recent weather headlines'} · Google News</p></div>
    </div>
    {articles?.length?<div className="news-grid">
      {articles.map(article=><article className="card news-card" key={article.url}>
        <div className="news-meta">
          <span>{article.source}</span>
          <time dateTime={article.published}>{new Date(article.published).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</time>
        </div>
        <h3><a href={article.url} target="_blank" rel="noopener noreferrer">{article.title}<ArrowUpRight size={15} aria-hidden="true"/></a></h3>
      </article>)}
    </div>:<div className="card news-status" role="status">
      {failed?<><span>Weather headlines are temporarily unavailable.</span><button onClick={()=>{setFailed(false);retry(i=>i+1);}}><RefreshCw size={15}/> Retry</button></>
        :articles?<span>No recent weather headlines found{location?' for '+location:''}.</span>
        :<span>Loading weather headlines…</span>}
    </div>}
  </section>;
}
