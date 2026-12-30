import { chromium, devices } from '@playwright/test';
const b = await chromium.launch();
const aus='/tmp/bilder'; import fs from 'fs'; fs.mkdirSync(aus,{recursive:true});
const faelle=[["geburt","/person/p_friedrich",p=>p.getByRole("button",{name:/ändern$/}).first().click()],
["partnerschaft","/person/p_friedrich",p=>p.locator('[data-knopf="Partnerschaft"]').first().click()],
["hinzu","/person/p_friedrich",async p=>{await p.getByRole("button",{name:/Verwandte|Person hinzufügen|Hinzufügen/}).first().click()}],
["suche","/person/p_friedrich",p=>p.locator('header button:visible').first().click()],
["schaubild","/faecher",p=>p.getByRole("button",{name:/Schaubild wählen/}).click()],
["ansicht","/faecher",p=>p.getByRole("button",{name:"Ansicht",exact:true}).click()],
["person","/person/p_friedrich",null],["start","/",null],["mehr","/mehr",null],["luecken","/luecken",null],["kalender","/geburtstage",null],["bearbeiten","/person/p_friedrich/bearbeiten?abschnitt=leben",null],["anzeige","/anzeige",null],["einstellungen","/einstellungen",null],["baum","/baum",null]];
await Promise.all([["handy",{...devices["Pixel 7"]}],["pc",{viewport:{width:1366,height:768}}]].map(async([n,g])=>{
 const c=await b.newContext({...g,locale:"de-AT"}); await c.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await c.addInitScript(()=>{sessionStorage.setItem("beispiel","1");localStorage.setItem("anzeige",JSON.stringify({groesse:"sehrgross",fassung:2}))});
 await Promise.all(faelle.map(async([name,s,tu])=>{const p=await c.newPage();p.setDefaultTimeout(15000);await p.goto("http://localhost:4173/stammbaum/#"+s);await p.waitForTimeout(1800);
  try{if(tu){await tu(p);await p.waitForTimeout(500)}
  const r=await p.evaluate(()=>{const d=document.querySelector('[role=dialog]');if(!d)return "kein Dialog";const R=d.getBoundingClientRect();return {breite:Math.round(R.width),rollt:d.scrollWidth-d.clientWidth,titel:d.textContent.slice(0,40),aus:[...d.querySelectorAll('*')].filter(e=>e.checkVisibility()&&!e.closest('svg,.sr-only')&&!e.classList.contains('sr-only')&&e.getBoundingClientRect().right>R.right+1).slice(0,5).map(e=>e.tagName+e.textContent.slice(0,20))}});
  if(tu)console.log(n,name,JSON.stringify(r));}catch(e){console.log(n,name,"FEHLER",e.message.slice(0,120))}
  await p.screenshot({path:`${aus}/${n}-${name}.png`});}));
}));
await b.close();
