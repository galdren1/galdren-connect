import type { Match, Request, SourceId } from "./protocol.js";

type Edition={key:string;title:string;aliases:string[];year:number;minutes:number;path:string};
type Source={id:SourceId;name:string;origin:string;editions:Edition[]};
export const sources:Source[]=[
  {id:"mosfilm",name:"Мосфильм",origin:"https://www.mosfilm.ru",editions:[
    {key:"movie:593",title:"Солярис",aliases:["Solaris"],year:1972,minutes:160,path:"/cinema/films/solyaris/"},
    {key:"movie:1398",title:"Сталкер",aliases:["Stalker"],year:1979,minutes:163,path:"/cinema/films/stalker/"},
  ]},
  {id:"culture",name:"Культура.РФ",origin:"https://www.culture.ru",editions:[
    {key:"movie:643",title:"Броненосец Потёмкин",aliases:["Battleship Potemkin","Bronenosets Potyomkin"],year:1925,minutes:75,path:"/live/movies/459/bronenosec-potemkin"},
  ]},
];

const normalized=(text:string)=>text.normalize("NFKC").toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[^\p{L}\p{N}]+/gu," ").trim();

export function findMatches(input:Request,source:Source):Match[]{
  if(input.country!=="RU")return [];
  const names=[input.title,input.original??""].map(normalized).filter(Boolean);
  return source.editions.filter(item=>{
    if(input.key&&item.key!==input.key)return false;
    if(input.year&&item.year!==input.year)return false;
    if(input.key&&input.minutes&&Math.abs(item.minutes-input.minutes)>15)return false;
    return [item.title,...item.aliases].map(normalized).some(title=>names.includes(title));
  }).map(item=>({source:source.id,name:source.name,title:item.title,url:source.origin+item.path,access:"free",country:"RU"}));
}

export async function verify(match:Match,signal:AbortSignal){
  const key=`verification:${match.url}`;
  const cached=(await chrome.storage.local.get(key))[key] as {valid:boolean;until:number}|undefined;
  if(signal.aborted)signal.throwIfAborted();
  if(cached&&cached.until>Date.now())return cached.valid;
  const response=await fetch(match.url,{
    signal:AbortSignal.any([signal,AbortSignal.timeout(6000)]),
    credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
  });
  const html=response.ok?await response.text():"";
  const valid=response.ok&&(match.source==="mosfilm"?html.includes("Смотреть фильм"):html.includes("459")&&/Пот[её]мкин/i.test(html));
  await chrome.storage.local.set({[key]:{valid,until:Date.now()+(valid?6*60*60_000:10*60_000)}});
  return valid;
}
