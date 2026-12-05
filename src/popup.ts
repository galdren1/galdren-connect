import { channel, sourceIds, type FromWorker, type Match } from "./protocol.js";
import { cachePrefix } from "./sources.js";
import { externalSearch } from "./external-search.js";

const element=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const form=element<HTMLFormElement>("search");
const input=element<HTMLInputElement>("title");
const yearInput=element<HTMLInputElement>("year");
const submit=element<HTMLButtonElement>("submit");
const cancel=element<HTMLButtonElement>("cancel");
const status=element("status");
const results=element("results");
const port=chrome.runtime.connect({name:channel});
let found=0,offline=0;
function active(value:boolean){submit.disabled=value;cancel.hidden=!value;status.dataset.searching=String(value);}

function append(item:Match){
  const link=document.createElement("a");
  link.href=item.url;
  link.target="_blank";
  link.rel="noopener noreferrer";
  link.className="result";
  const icon=document.createElement("span");
  icon.className="provider-mark";
  icon.textContent=item.source==="mosfilm"?"М":"К";
  icon.setAttribute("aria-hidden","true");
  const details=document.createElement("span");
  const title=document.createElement("strong");
  title.textContent=item.title;
  const source=document.createElement("small");
  source.textContent=[item.name,item.year,item.minutes&&`${item.minutes} мин`,"Бесплатно"].filter(Boolean).join(" · ");
  details.append(title,source);
  const watch=document.createElement("span");
  watch.className="watch";
  watch.textContent="Смотреть ↗";
  link.append(icon,details,watch);
  results.append(link);
}

port.onMessage.addListener((message:FromWorker)=>{
  if(message.kind==="match"){found++;append(message.item);}
  if(message.kind==="source"&&message.result.state==="offline")offline++;
  if(message.kind==="error"){active(false);status.textContent=message.message;}
  if(message.kind==="finished"){
    active(false);
    status.textContent=message.cancelled?"Поиск отменён":found?`Подтверждено: ${found}`:offline?"Часть источников сейчас недоступна.":"Подтверждённых страниц нет.";
  }
});
port.onDisconnect.addListener(()=>{
  void chrome.runtime.lastError;
  active(false);
  status.textContent="Подключение расширения закрыто. Открой окно заново.";
});
form.addEventListener("submit",event=>{
  event.preventDefault();
  const title=input.value.trim();
  if(!title){input.focus();return;}
  const year=yearInput.valueAsNumber||undefined;
  const manual=element<HTMLDetailsElement>("manual");
  manual.hidden=false;
  element("manual-links").replaceChildren(...externalSearch(title,year).map(item=>{
    const link=document.createElement("a");
    link.href=item.url;
    link.target="_blank";
    link.rel="noopener noreferrer";
    link.textContent=item.name+" ↗";
    return link;
  }));
  found=0;offline=0;results.replaceChildren();active(true);
  status.textContent="Ищем в каталогах правообладателей…";
  port.postMessage({kind:"search",input:{title,year,country:"RU"}});
});
cancel.addEventListener("click",()=>port.postMessage({kind:"cancel"}));

void chrome.runtime.sendMessage("cinema-status").then((value:{connected?:boolean}|undefined)=>{
  element("cinema-status").textContent=value?.connected?"CINEMA подключён":"Открыть GALDREN CINEMA";
  element("cinema-status").parentElement!.dataset.connected=String(Boolean(value?.connected));
}).catch(()=>{element("cinema-status").textContent="Открыть GALDREN CINEMA";});

void chrome.storage.local.get("enabledSources").then(value=>{
  const selected=Array.isArray(value.enabledSources)?value.enabledSources:sourceIds;
  for(const id of sourceIds){
    const option=element<HTMLInputElement>(id);
    option.checked=selected.includes(id);
    option.addEventListener("change",()=>{
      const enabledSources=sourceIds.filter(key=>element<HTMLInputElement>(key).checked);
      void chrome.storage.local.set({enabledSources});
    });
  }
});
element("clear").addEventListener("click",async ()=>{
  const keys=(await chrome.storage.local.getKeys()).filter(key=>key.startsWith(cachePrefix)||key.startsWith("verification:"));
  await chrome.storage.local.remove(keys);
  status.textContent="Кеш очищен.";
});
