export const channel="galdren-connect-v1";
export const sourceIds=["mosfilm","culture"] as const;
export type SourceId=typeof sourceIds[number];
export type Request={title:string;original?:string;aliases?:string[];key?:string;year?:number;minutes?:number;director?:string;country:string};
export type Match={source:SourceId;name:string;title:string;url:string;access:"free";country:string;year?:number;minutes?:number};
export type SourceState={source:SourceId;state:"done"|"offline"};
export type FromWorker={kind:"ready"}|{kind:"match";item:Match}|{kind:"source";result:SourceState}
  |{kind:"finished";cancelled?:boolean}|{kind:"error";message:string};
export type ToWorker={kind:"search";input:Request}|{kind:"cancel"};

export function request(value:unknown):Request|null{
  if(!value||typeof value!=="object")return null;
  const {title,original,aliases,key,year,minutes,director,country}=value as Partial<Request>;
  if(typeof title!=="string"||!title.trim()||title.length>300||
    (original!==undefined&&(typeof original!=="string"||original.length>300))||
    (aliases!==undefined&&(!Array.isArray(aliases)||aliases.length>4||aliases.some(name=>typeof name!=="string"||name.length>300)))||
    (director!==undefined&&(typeof director!=="string"||director.length>150))||
    (key!==undefined&&(typeof key!=="string"||!/^(movie|tv):[1-9]\d{0,9}$/.test(key)))||
    (year!==undefined&&(!Number.isInteger(year)||year<1880||year>2100))||
    (minutes!==undefined&&(!Number.isInteger(minutes)||minutes<1||minutes>1500))||
    typeof country!=="string"||!/^[A-Z]{2}$/.test(country))return null;
  return {title:title.trim(),original,aliases,key,year,minutes,director,country};
}
