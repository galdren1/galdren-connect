import { describe,expect,it } from "vitest";
import { readMosfilmFilm } from "../src/sources/mosfilm.js";
import { externalSearch } from "../src/external-search.js";
import { request } from "../src/protocol.js";

describe("confirmed sources",()=>{
  it("uses the exact work and rejects a different year or region",()=>{
    const film={title:"Солярис",year:1972,minutes:160,key:"movie:593",country:"RU"};
    const html='<h1 class="lead-movie__title h-2">Солярис</h1><span>Дата выхода:</span><span class="value">1972</span><span>Длительность:</span><span class="value">160 мин</span><button data-btn-modal="modal-movie-1">Смотреть фильм</button>';
    expect(readMosfilmFilm(html,film)).toMatchObject({title:"Солярис",year:1972,minutes:160});
    expect(readMosfilmFilm(html,{...film,year:2002})).toBeNull();
    expect(readMosfilmFilm(html,{...film,minutes:45})).toBeNull();
    expect(readMosfilmFilm(html.replace("Смотреть фильм","Смотреть трейлер"),film)).toBeNull();
    expect(readMosfilmFilm(html,{...film,title:"Solaris",aliases:["Солярис"]})).not.toBeNull();
  });
  it("keeps manual destination searches out of the verified feed",()=>{
    const result=externalSearch('Солярис & кино',1972);
    expect(result.map(item=>new URL(item.url).hostname)).toEqual(["vkvideo.ru","rutube.ru","www.youtube.com"]);
    for (const item of result) expect([...new URL(item.url).searchParams.values()]).toEqual(["Солярис & кино 1972"]);
  });
  it("rejects malformed or oversized page input",()=>{
    expect(request({title:"x".repeat(301),country:"RU"})).toBeNull();
    expect(request({title:"Сталкер",country:"127.0.0.1"})).toBeNull();
    expect(request({title:"Сталкер",country:"RU",key:"file:///C:/"})).toBeNull();
  });
});
