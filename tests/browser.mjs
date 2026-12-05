import { chromium } from "@playwright/test";
import { mkdir,mkdtemp } from "node:fs/promises";
import { join,resolve } from "node:path";
import { tmpdir } from "node:os";
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { once } from "node:events";

const port=3054;
const invalidSite=createServer((_,response)=>response.end("<title>Outside trusted Cinema origin</title>"));
invalidSite.listen(port,"127.0.0.1");
await once(invalidSite,"listening");
const profile=await mkdtemp(join(tmpdir(),"galdren-connect-"));
const extension=resolve("dist");
const customBrowser=process.env.CONNECT_BROWSER;
const baseURL=process.env.CONNECT_CINEMA_ORIGIN;
let browser;
try{
  browser=await chromium.launchPersistentContext(profile,{
    ...(customBrowser?{executablePath:customBrowser}:{channel:"chromium"}),
    headless:true,bypassCSP:false,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`],
  });
  const popup=await browser.newPage();
  const id="obladinbdoeopoeddlmipcjbkaghbcjp";
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.getByRole("heading",{name:"GALDREN CONNECT"}).waitFor();
  const worker=browser.serviceWorkers().find(item=>item.url().startsWith(`chrome-extension://${id}`))??await browser.waitForEvent("serviceworker",{timeout:12000});
  if(process.env.CONNECT_LIVE!=="1"){
    await worker.evaluate(()=>{
      globalThis.fetch=async input=>{
        const url=new URL(input);
        const html=url.pathname==="/search/"?'<a href="/cinema/films/stalker/">Сталкер</a>':
          url.pathname==="/cinema/films/stalker/"?'<h1 class="lead-movie__title h-2">Сталкер</h1><span>Дата выхода:</span><span class="value">1979</span><button data-btn-modal="modal-movie-1">Смотреть фильм</button>':
          url.pathname==="/live/movies/459/bronenosec-potemkin"?'<h1>Броненосец Потёмкин</h1><link rel="canonical" href="https://www.culture.ru/live/movies/459/bronenosec-potemkin">':"";
        return new Response(html,{status:html?200:404,headers:{"Content-Type":"text/html"}});
      };
    });
  }
  await popup.getByLabel("Название фильма").fill("Сталкер");
  await popup.getByRole("button",{name:"Найти площадки"}).click();
  const result=popup.getByRole("link",{name:/Сталкер.*Мосфильм/});
  await result.waitFor({timeout:15000});
  assert.equal(await result.getAttribute("href"),"https://www.mosfilm.ru/cinema/films/stalker/");
  if(process.env.CONNECT_SCREENSHOT){
    await mkdir("artifacts",{recursive:true});
    await popup.setViewportSize({width:380,height:520});
    await popup.screenshot({path:"artifacts/connect-popup.png"});
  }
  const rejected=await browser.newPage();
  await rejected.goto(`http://127.0.0.1:${port}/`);
  const untrusted=await rejected.evaluate(id=>new Promise(resolve=>{
    if(!window.chrome?.runtime?.connect){resolve("closed");return;}
    const link=window.chrome.runtime.connect(id,{name:"galdren-connect-v1"});
    link.onDisconnect.addListener(()=>{void window.chrome.runtime.lastError;resolve("closed");});
    link.onMessage.addListener(value=>resolve(value.kind));
    setTimeout(()=>resolve("timeout"),3000);
  }),id);
  assert.equal(untrusted,"closed");
  if(baseURL){
    const cinema=await browser.newPage();
    await cinema.goto(baseURL+"/title/movie/643");
    await cinema.getByRole("button",{name:"Где посмотреть",exact:true}).click();
    await cinema.getByRole("button",{name:/^(Проверить в браузере|Расширенный поиск)$/}).click({timeout:9000});
    const connected=cinema.locator(".connect-finder");
    await connected.getByRole("link",{name:"Смотреть"}).waitFor({timeout:15000});
    assert.equal(await connected.getByRole("link",{name:"Смотреть"}).getAttribute("href"),"https://www.culture.ru/live/movies/459/bronenosec-potemkin");
  }
  console.log(`Popup and origin isolation verified${baseURL?"; Cinema integration verified":""} (${customBrowser?"Yandex":"Chromium"})`);
} finally {
  if(browser)await browser.close();
  invalidSite.close();
}
