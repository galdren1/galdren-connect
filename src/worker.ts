import { cinemaOrigins } from "./origins.js";
import { channel, request, sourceIds, type FromWorker, type Match } from "./protocol.js";
import { cachedMatches, sources } from "./sources.js";

const external=new Set<chrome.runtime.Port>();
let running=0;

function trusted(sender?:chrome.runtime.MessageSender){
  try{
    if(!sender?.url||sender.frameId!==0)return false;
    const origin=new URL(sender.url).origin;
    return sender.origin===origin&&cinemaOrigins.includes(origin);
  }catch{return false;}
}

function attach(port:chrome.runtime.Port){
  if(port.name!==channel){port.disconnect();return;}
  let active:AbortController|undefined;
  let connected=true;
  const send=(message:FromWorker)=>{if(connected)port.postMessage(message);};
  async function search(input:NonNullable<ReturnType<typeof request>>,controller:AbortController){
    const signal=controller.signal;
    const seen=new Set<string>();
    const config=(await chrome.storage.local.get("enabledSources")).enabledSources as unknown;
    const enabled=Array.isArray(config)?config.filter(id=>sourceIds.includes(id)):sourceIds;
    await Promise.all(sources.filter(source=>enabled.includes(source.id)).map(async source=>{
      try{
        for await(const item of cachedMatches(source,input,AbortSignal.any([signal,AbortSignal.timeout(18000)]))){
          if(seen.has(item.url))continue;
          seen.add(item.url);
          if(!signal.aborted)send({kind:"match",item});
        }
        if(!signal.aborted)send({kind:"source",result:{source:source.id,state:"done"}});
      }catch{if(!signal.aborted)send({kind:"source",result:{source:source.id,state:"offline"}});}
    }));
  }
  port.onDisconnect.addListener(()=>{
    connected=false;
    active?.abort();
    external.delete(port);
  });
  port.onMessage.addListener((message:unknown)=>{
    if(!message||typeof message!=="object")return;
    if("kind" in message&&message.kind==="cancel"){active?.abort();return;}
    if(!("kind" in message&&message.kind==="search"&&"input" in message)||active)return;
    const input=request(message.input);
    if(!input){send({kind:"error",message:"Уточни название и страну."});return;}
    if(running>=2){send({kind:"error",message:"Другой поиск ещё выполняется."});return;}
    const controller=new AbortController();
    active=controller;
    running++;
    void search(input,controller).catch(()=>{
      if(!controller.signal.aborted)send({kind:"error",message:"Поиск временно недоступен."});
    }).finally(()=>{
      active=undefined;
      running--;
      send({kind:"finished",cancelled:controller.signal.aborted});
    });
  });
  send({kind:"ready"});
}

chrome.runtime.onConnect.addListener(port=>{
  if(port.sender?.id!==chrome.runtime.id){port.disconnect();return;}
  attach(port);
});
chrome.runtime.onConnectExternal.addListener(port=>{
  if(!trusted(port.sender)||port.name!==channel){port.disconnect();return;}
  external.add(port);attach(port);
});
chrome.runtime.onMessage.addListener((message:unknown,sender,send)=>{
  if(sender.id!==chrome.runtime.id)return;
  if(message==="cinema-status")send({connected:external.size>0});
});

export type { Match };
