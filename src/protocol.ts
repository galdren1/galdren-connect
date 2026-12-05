export const channel="galdren-connect-v1";
export const sourceIds=["mosfilm","culture"] as const;
export type SourceId=typeof sourceIds[number];
export type Request={title:string;original?:string;key?:string;year?:number;minutes?:number;country:string};
export type Match={source:SourceId;name:string;title:string;url:string;access:"free";country:string};
export type SourceState={source:SourceId;state:"done"|"offline"};
export type FromWorker={kind:"ready"}|{kind:"match";item:Match}|{kind:"source";result:SourceState}
  |{kind:"finished";cancelled?:boolean}|{kind:"error";message:string};
export type ToWorker={kind:"search";input:Request}|{kind:"cancel"};

export function request(value:unknown):Request|null{
  if(!value||typeof value!=="object")return null;
  const {title,original,key,year,minutes,country}=value as Partial<Request>;
  if(typeof title!=="string"||!title.trim()||title.length>300||
    (original!==undefined&&(typeof original!=="string"||original.length>300))||
    (key!==undefined&&(typeof key!=="string"||!/^(movie|tv):[1-9]\d{0,9}$/.test(key)))||
    (year!==undefined&&(!Number.isInteger(year)||year<1880||year>2100))||
    (minutes!==undefined&&(!Number.isInteger(minutes)||minutes<1||minutes>1500))||
    typeof country!=="string"||!/^[A-Z]{2}$/.test(country))return null;
  return {title:title.trim(),original,key,year,minutes,country};
}
