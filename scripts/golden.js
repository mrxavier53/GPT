import {readFileSync as read} from "node:fs";
import {runInNewContext} from "node:vm";
import {information} from "../src/layouts/pages.js";

const text=path=>read(path,"utf8");
const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
function fragment(source,start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a);
  if(a<0 || b<0) throw Error(`Missing shared markup: ${start}`);
  return source.slice(a,b+end.length);
}

// Assemble public documents from the same artwork, controls and catalogue
// as Classic and the study. Never copy diagnostic or server files into dist.
export function goldenFiles() {
  const classic=text("public/index.html"), study=text("prototype/index.html");
  const template=text("src/layouts/golden.html");
  const css=text("prototype/study.css");
  const files=new Map();
  const asset=(name,body)=>files.set(`dist/assets/golden/${name}`,body);
  for(const name of ["theme.js","render.js","backends.js"]) asset(name,text(`prototype/${name}`));
  for(const name of ["golden.js","golden.css"]) asset(name,text(`src/layouts/${name}`));
  for(const mode of ["pearl","obsidian"]) for(const shape of ["wide","tall"]){
    const name=`art/${mode}-${shape}.webp`;
    asset(name,read(`prototype/${name}`));
  }
  const base=fragment(css,":root {","/* Study layout */");
  asset("material.css",base.replaceAll(".art",".satin").replaceAll('"/art/','"./art/')
    .replace("canvas,main,","#material canvas,")+"\n"+fragment(css,"button { position:relative","#switch:active { --press:.977 }"));
  // Embedded shader source also works under the manager preview's connect-src 'none'.
  const shaders=["satin.frag","satin.wgsl"].map(file=>
    `<script type="text/plain" id="${file}">${text("prototype/"+file)}</script>`).join("\n");
  const common={shaders,switch:fragment(study,'<button id="switch"','</button>'),artwork:""};
  function page(id,fields){
    const parts={...common,controls:"",home:"/golden/",...fields};
    files.set(`dist/${id}/index.html`,template.replace(/\{\{(\w+)\}\}/g,(_,key)=>parts[key]));
  }
  files.set("dist/classic/index.html",classic);
  for(const [id,[title,description,sections]] of Object.entries(information)){
    page(id,{title:escape(title)+" · Legendary Labs",description:escape(description),
      content:`<article><a href="/golden/">← Legendary Labs</a><h1>${escape(title)}</h1>
      <p class="lead">${escape(description)}</p>
      ${sections.map(([name,copy])=>`<h2>${escape(name)}</h2><p>${escape(copy)}</p>`).join("")}
      <a href="/golden/#projects">Browse projects →</a></article>`});
  }
  const catalogue=JSON.parse(text("docs/catalogue.json"));
  const scope={window:{}};
  runInNewContext(text("public/sites/tools/shared/catalog.js"),scope,{timeout:1000});
  const tools=scope.window.LXT_TOOLS;
  const cards=new Map([...classic.matchAll(/<a class="project-card [^"]+" href="([^"]+)">[\s\S]*?<\/a>/g)].map(m=>[m[1],m[0]]));
  const rows=type=>catalogue.filter(r=>r.type===type);
  const projects=catalogue.filter(r=>["game","utility","collection"].includes(r.type)).map(r=>{
    const card=cards.get(r.route);
    if(!card) throw Error(`Missing project ${r.id}`);
    return `<li data-kind="${r.type}" data-name="${escape(r.name)}" class="${card.includes("project-card wide")||card.includes("arcade wide")?"feature":""}">${card}</li>`;
  }).join("\n");
  const directory=rows("tool").map(r=>{
    const tool=tools.find(t=>`tool:${t.id}`===r.id);
    if(!tool || !/^\/sites\/tools\/[\w-]+\/$/.test(r.route)) throw Error(r.id);
    return `<a data-kind="tool" data-name="${escape(r.name)}" data-category="${escape(r.category)}" href="${r.route}">
      <small>${escape(r.category)} ↗</small><strong>${escape(r.name)}</strong><span>${escape(tool.desc)}</span></a>`;
  }).join("\n");
  const categories=[...new Set(rows("tool").map(r=>r.category))].sort();
  const description=`${rows("game").length} games, ${rows("tool").length} tools and ${rows("utility").length} standalone utilities. Built to run in your browser.`;
  page("golden",{title:"Legendary Labs · Games & tools by LXT Studios",description,home:"",
    artwork:fragment(classic,"<style>","</style>"),
    controls:`<button id="musicBtn" aria-pressed="false">Music off</button><button id="qualityBtn" aria-haspopup="dialog">Graphics</button>
      <button id="share" aria-label="Copy page link">Share ↗</button>`,
    content:`${fragment(classic,'<audio id="bgMusic"','</audio>').replace('preload="auto"','preload="none"')}
    <div id="shareStatus" role="status"></div>
    ${fragment(classic,'<svg width="0"','</svg>')}
    ${fragment(classic,'<dialog id="graphics"','</dialog>')}
    <section class="intro" id="entryCard">
      <div><span class="eyebrow">LXT Studios &nbsp; / &nbsp; Golden</span>
      <h1>Legendary<br><em>Labs.</em></h1><p>${description}</p>
      <div class="actions"><a href="#projects">Explore projects ↓</a><a href="/sites/tools/">Open tools ↗</a></div></div>
      ${fragment(classic,'<figure id="stage"','</figure>')}
    </section>
    <section id="projects" aria-label="Project library">
      <div class="heading"><h2>Projects</h2><input type="search" id="search" placeholder="Search games, tools, utilities" aria-label="Search projects"></div>
      <div class="filters" role="group" aria-label="Filter projects">
        <button data-filter="all" aria-pressed="true">All</button><button data-filter="game">Games</button>
        <button data-filter="utility">Utilities</button><button data-filter="tool">Tools</button>
        <select id="category" aria-label="Tool category"><option value="">All categories</option>${categories.map(c=>`<option>${escape(c)}</option>`).join("")}</select>
        <span role="status" id="count"></span>
      </div>
      <div id="empty" hidden>No projects found. <button>Clear search</button></div>
      <ul class="showcase">${projects}</ul>
      <div id="directory"><h2>Tool directory</h2><div class="tools">${directory}</div></div>
    </section>`});
  return files;
}
