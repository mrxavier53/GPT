import {createMaterial,appearance} from "./render.js";

const root=document.documentElement;
const byId=id=>document.getElementById(id);
const home=!!byId("stage");
const menu=byId("menu");
function expand(open) {
  menu.setAttribute("aria-expanded",String(open));
  byId("links").classList.toggle("expanded",open);
}
menu.onclick=()=>expand(menu.getAttribute("aria-expanded")!=="true");
document.addEventListener("click",event=>{
  if(event.target!==menu) expand(false);
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape" && menu.getAttribute("aria-expanded")==="true"){
    expand(false);
    menu.focus();
  }
});

function library(){
  const search=byId("search"), category=byId("category");
  const items=[...document.querySelectorAll("[data-kind]")];
  const filters=[...document.querySelectorAll("[data-filter]")];
  const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const labels=Object.fromEntries(filters.map(button=>[button.dataset.filter,button.textContent]));
  const index=items.map(item=>{
    const {kind,name,category}=item.dataset;
    const copy=item.querySelector(kind==="tool"?"span":".content p")?.textContent ?? "";
    const tag=item.querySelector(".tag")?.textContent ?? "";
    return normalize(`${name} ${category||""} ${kind} ${labels[kind]||""} ${copy} ${tag}`);
  });
  let filter="all";
  function update(){
    const input=search.value.trim();
    const query=normalize(input);
    const terms=query.split(" ");
    let total=0,tools=0;
    items.forEach((item,i)=>{
      const {kind,category:group}=item.dataset;
      item.hidden=(filter!=="all" && kind!==filter) ||
        (!!category.value && group!==category.value) ||
        (!!input && (!query || !terms.every(word=>index[i].includes(word))));
      if(!item.hidden){
        total++;
        if(kind==="tool") tools++;
      }
    });
    byId("directory").hidden=!tools;
    document.querySelector(".showcase").hidden=total===tools;
    byId("count").textContent=total+(total===1?" result":" results");
    byId("empty").hidden=!!total;
    for(const button of filters) button.setAttribute("aria-pressed",String(button.dataset.filter===filter));
  }
  function choose(kind,clear=false){
    filter=kind;
    category.value="";
    if(clear) search.value="";
    update();
  }
  for(const button of filters) button.onclick=()=>choose(button.dataset.filter);
  category.onchange=()=>{filter="tool";update();};
  search.oninput=update;
  search.onkeydown=event=>{
    if(event.key==="Escape"){search.value="";update();}
    if(event.key==="Enter" || event.key==="ArrowDown"){
      event.preventDefault();
      const first=items.find(i=>!i.hidden);
      const link=first?.matches("a")?first:first?.querySelector("a");
      if(event.key==="Enter") link?.click();
      else link?.focus();
    }
  };
  byId("empty").querySelector("button").onclick=()=>{choose("all",true);search.focus();};
  function navigate(){
    const kind=new Map([["#games","game"],["#tools","tool"],["#projects","all"]]).get(location.hash);
    choose(kind||"all",true);
    if(kind) byId("projects").scrollIntoView();
  }
  addEventListener("hashchange",navigate);
  for(const a of document.querySelectorAll('a[href^="#"]')){
    a.addEventListener("click",()=>{if(a.hash===location.hash) navigate();});
  }
  navigate();
}

function soundtrack(){
  const audio=byId("bgMusic"),button=byId("musicBtn");
  const preview=root.hasAttribute("data-preview");
  audio.volume=.42;
  function state(){
    button.setAttribute("aria-pressed",String(!audio.paused));
    button.textContent=audio.paused?"Music off":"Music on";
  }
  audio.onplay=audio.onpause=state;
  button.onclick=async()=>{
    if(audio.paused){
      try {await audio.play();} catch {state();return;}
    } else audio.pause();
    if(!preview) try {localStorage.setItem("legendaryLabsMusic",audio.paused?"off":"on");} catch {}
  };
  if(!preview) try {
    if(localStorage.getItem("legendaryLabsMusic")==="on") audio.play().catch(state);
  } catch {}
}

// The homepage already reads these preferences in lab.js.
let settings={quality:"Auto",still:false};
if(!home) try {
  const saved=JSON.parse(localStorage.getItem("labs.golden.visuals.v1"));
  if(LabsPerformance.valid(saved?.quality)) settings.quality=saved.quality;
  settings.still=saved?.still===true;
} catch {}
if(home){
  library();
  soundtrack();
  let timer;
  byId("share").onclick=async()=>{
    const url=new URL("/golden/"+location.hash,location.origin);
    const status=byId("shareStatus");
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent="Golden link copied";
    } catch {
      status.textContent=url.href;
    }
    clearTimeout(timer);
    timer=setTimeout(()=>{status.textContent="";},5000);
  };
}
const lab=home ? await import("/assets/lab.js") : undefined;
const shared=lab?.policy;
const animate=appearance();
animate(0,true);
const material=createMaterial(byId("material"),animate,shared?.mode??settings.quality,
  (name,warning,sampling)=>{
    root.dataset.material=name;
    lab?.setMaterialSampling(sampling);
  },shared);
material.pause(home?document.body.classList.contains("still"):!!settings.still);
addEventListener("goldenquality",({detail})=>{
  material.quality(detail.quality);
  material.pause(detail.still);
});
function sync(){
  byId("switch").setAttribute("aria-checked",root.dataset.dark);
  byId("system").textContent=GoldenTheme.explicit?"Use system theme":"Following system";
  byId("system").disabled=!GoldenTheme.explicit;
  material.update();
}
root.addEventListener("goldenchange",sync);
byId("switch").onclick=()=>GoldenTheme.select(root.dataset.dark==="true"?"pearl":"obsidian");
byId("system").onclick=()=>GoldenTheme.select(null);
sync();
