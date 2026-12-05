import { describe,expect,it } from "vitest";
import { findMatches,sources } from "../src/sources.js";
import { request } from "../src/protocol.js";

describe("confirmed sources",()=>{
  it("uses the exact work and rejects a different year or region",()=>{
    const [studio,culture]=sources;
    const film={title:"Сталкер",year:1979,key:"movie:1398",country:"RU"};
    expect(findMatches(film,studio!)).toMatchObject([{name:"Мосфильм",url:"https://www.mosfilm.ru/cinema/films/stalker/"}]);
    expect(findMatches({...film,year:2024},studio!)).toEqual([]);
    expect(findMatches({...film,country:"US"},studio!)).toEqual([]);
    expect(findMatches({...film,key:"tv:1398"},studio!)).toEqual([]);
    expect(findMatches({title:"Броненосец Потемкин",country:"RU"},culture!)).toHaveLength(1);
  });
  it("rejects malformed or oversized page input",()=>{
    expect(request({title:"x".repeat(301),country:"RU"})).toBeNull();
    expect(request({title:"Сталкер",country:"127.0.0.1"})).toBeNull();
    expect(request({title:"Сталкер",country:"RU",key:"file:///C:/"})).toBeNull();
  });
});
