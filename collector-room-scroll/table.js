import { fitCase, openingFilm } from "./opening.js";
import { roomAudio } from "../near-shelf/room-audio.js";
const $ = (id) => document.getElementById(id);
const elem = (tag, cls, value) =>
  Object.assign(document.createElement(tag), {
    className: cls || "",
    textContent: value || "",
  });
const button = (label, fn) => {
  const b = elem("button", "", label);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const sound = roomAudio(() => false);
let previousCue = 0;
function cue(kind) {
  if (motion.matches) return;
  const now = performance.now();
  if (kind === "rub" && now - previousCue < 85) return;
  previousCue = now;
  sound.cue(kind);
}
const narrow = matchMedia("(max-width:680px)");
const course = window.KOTOBA_COURSE;
const dye=window.KotobaRestoration;
const stateNames={untouched:"Not started",partial:"In progress",restored:"Completed"};
const stress = new URLSearchParams(location.search).get("capacity") === "100";
const requestedBand = new URLSearchParams(location.search).get("band");
if(new URLSearchParams(location.search).has("unavailable")){
  const notice=document.querySelector(".home-deck");
  notice.hidden=false;notice.textContent="This lesson is unavailable in this edition. Choose a scroll below.";
}
let band = stress ? "N5" : course.bands.includes(requestedBand) ? requestedBand : "Foundation";
const bands = course.bands;
const bandLessons = band => KotobaScroll.band(band);
let lessons=bandLessons(band);
const pilot = l => window.KotobaN1?.lessons[l.id];
const label = (i) => pilot(lessons[i]) ? `第${lessons[i].id}課　${lessons[i].title}` : `Lesson ${lessons[i].number}, ${lessons[i].title}`;
const padded = (n) => String(n).padStart(2, "0");
const nativeLesson = id => KotobaScroll.href(id);
const statuses = {"Recommended next":"▸", "Review due":"↻", "Completed":"✓", "In progress":"◐", "Not started":"○"};
const slots=[], boxes=[], mounts=[], cases=[];
let state={}, phase="shelf", held=null, aimed=0, ready=false, token=0;
const rect = el => el.getBoundingClientRect();
const setPhase = value => {phase=value; document.body.dataset.phase=value;};
const say = message => {$("announcement").textContent=message;};
const recommendedByBand = new Map();
function progress(lesson) {
  if (state.done?.[lesson.id])
    return CourseCore.due(state.done[lesson.id]) ? "Review due" : "Completed";
  if (dye.material(state,lesson.id)==="partial") return "In progress";
  return recommendedByBand.get(lesson.band) === lesson.id
    ? "Recommended next"
    : "Not started";
}
const stateJa = {"Recommended next":"次のおすすめ","Review due":"復習の時期","Completed":"学習済み","In progress":"学習中","Not started":"未学習"};
function describe(lesson) {
  const base=stateNames[dye.material(state,lesson.id)], advice=progress(lesson);
  if(pilot(lesson))return base===advice?stateJa[base]:stateJa[base]+"・"+stateJa[advice];
  return base===advice?base:base+" · "+advice;
}
function countLevels() {
  const ledger=$("collectionLedger"),list=ledger.querySelector("dl");
  list.replaceChildren();
  for(const [i,level] of bands.entries()){
    const group=course.lessons.filter(l=>l.band===level),count=dye.tally(group,state);
    const number=count+" / "+group.length,row=elem("div");
    row.append(elem("dt","",level),elem("dd","",number));list.append(row);
    const caption=boxes[i]?.querySelector(".box-count");
    if(caption){caption.textContent=number;caption.title=count+" of "+group.length+" scrolls completed";}
    if(level===band){
      $("currentCount").textContent=number;
      ledger.querySelector("summary").setAttribute("aria-label",level+", "+count+" of "+group.length+" complete. Completion counts for all six levels");
    }
  }
}
function readState() {
  state=dye.read();countLevels();
  for(const level of bands)
    recommendedByBand.set(level,CourseCore.recommend(course.lessons,state,level)?.id);
  const unfinished = course.lessons.some(lesson => !state.done?.[lesson.id]);
  const target = unfinished && KotobaScroll.lesson(CourseCore.resumeId(course.lessons,bands,state));
  const start = $("start");
  if(target){
    start.href=nativeLesson(target.id);
    const name=(target.band==="Foundation"?"":target.band+" ")+"lesson "+target.number;
    const practiced=course.lessons.some(l=>dye.material(state,l.id)!=="untouched");
    if(dye.material(state,target.id)==="partial")start.textContent="Resume "+name;
    else if(practiced)start.textContent="Continue to "+name;
    else start.textContent=target.id===1?"Start my first lesson":"Start "+name;
  } else {
    start.href="learn.html?sandbox=1#review";
    start.textContent="Open my review";
  }
  const deck = document.querySelector(".home-deck");
  if (!new URLSearchParams(location.search).has("unavailable")) {
    let finishedToday = false;
    try {
      const stamp = Number(localStorage.getItem("kotoba-scroll-finished-sandbox-v1"));
      finishedToday = stamp > 0 && new Date(stamp).toDateString() === new Date().toDateString();
    } catch { /* The course is available without storage. */ }
    deck.textContent = finishedToday ? "You finished today’s Daily Scroll." :
      target && dye.material(state,target.id) === "partial" ? "Your lesson is open at your saved place." :
      "Learn Japanese, one scroll at a time.";
  }
  const review = $("due-review");
  const dueLessons = course.lessons.filter(l => state.done?.[l.id] && CourseCore.due(state.done[l.id])).length;
  let dueItems = 0;
  try {
    const learner = JSON.parse(localStorage.getItem("kotoba-learner-sandbox-v1"));
    if (learner?.version === 1 && learner.items) dueItems = KotobaLearnerCore.due(learner).length;
  } catch { /* An unreadable record is not evidence of due practice. */ }
  review.hidden = !(dueLessons || dueItems);
  review.href = (dueItems ? "learn.html" : "reference.html") + "?sandbox=1#review";
  const count = dueItems || dueLessons;
  const kind = dueItems ? "item" : "lesson";
  review.textContent = count === 1 ? "Review one due " + kind : "Review " + count + " due " + kind + "s";
  // Learners from the earlier course page keep their progress there (kotoba-550-v1). Point them back to it
  // instead of greeting them as new; nothing is copied or overwritten.
  const earlier = $("earlier-progress");
  let earlierDone = 0, earlierNext = null;
  try {
    const old = JSON.parse(localStorage.getItem("kotoba-550-v1"));
    if (old?.version === 1 && old.done) {
      earlierDone = course.lessons.filter(l => old.done[l.id]).length;
      if (earlierDone) earlierNext = CourseCore.resumeId(course.lessons, bands, old);
    }
  } catch { /* An unreadable earlier record is left as it is. */ }
  const roomPracticed = course.lessons.some(l => dye.material(state, l.id) !== "untouched");
  earlier.hidden = !earlierDone || roomPracticed;
  if (earlierDone) {
    earlier.href = "../course.html" + (earlierNext ? "#lesson-" + earlierNext : "");
    earlier.textContent = "Continue your earlier course (" + earlierDone + (earlierDone === 1 ? " lesson" : " lessons") + " completed)";
  }
  slots.forEach((slot,i)=>{
    const s=progress(lessons[i]);slot.setAttribute("aria-label",label(i)+". "+describe(lessons[i]));
    const mount=mounts[i];if(mount?.image&&!mount.node.hidden)colour(i,mount.image);
    slot.querySelector(".mark").textContent=s==="Not started"?"":statuses[s];
  });
  if(ready && slots.length) detail();
  if($("finder").open)showResults();
}
function syncShelf(){
  if(!narrow.matches || !boxes.length) return;
  const distance = node => Math.abs(rect(node).left+rect(node).width/2-innerWidth/2);
  const nearest=boxes.reduce((a,b)=>distance(a)<distance(b)?a:b);
  [...$("levelStops").children].forEach((stop,i)=>stop.setAttribute("aria-current",String(boxes[i]===nearest)));
}
function panTo(i, behavior = motion.matches ? "instant" : "smooth") {
  const pan = $("pan");
  const b = rect(boxes[i]);
  pan.scrollTo({
    left: pan.scrollLeft + b.x + b.width / 2 - innerWidth / 2,
    behavior,
  });
}
async function buildShelf() {
  const descriptors = await (await fetch("../collector-room-light/art/cases/cases.json")).json();
  for(const [i,desc] of descriptors.entries()){
    const {bounds:[x,y,r,b],label:[cx,cy]}=desc;
    const slot=elem("a","box-slot");
    slot.href=urlFor(bands[i]);
    slot.setAttribute("aria-label",bands[i]+" — browse scrolls");
    slot.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
      e.preventDefault();openBox(null,{level:bands[i]});
    };
    Object.assign(slot.style, {
      left: (100 * x) / 1672 + "%",
      top: (100 * y) / 941 + "%",
      width: (100 * (r - x)) / 1672 + "%",
      height: (100 * (b - y)) / 941 + "%",
    });
    const skin=elem("span","case-object"), img=new Image();
    img.alt=""; img.src="../collector-room-study/assets/case-"+i+".webp";
    const word=elem("span","case-name",bands[i]);
    word.style.left=(100*(cx-x)/(r-x))+"%";word.style.top=(100*(cy-y)/(b-y))+"%";
    const count=elem("span","box-count");count.id="case-count-"+i;
    slot.setAttribute("aria-describedby",count.id);
    skin.append(img,word);slot.append(skin,count);$("shelfBoxes").append(slot);boxes.push(slot);cases.push(fitCase(slot,i,desc));
    const stop=button(bands[i],()=>panTo(i));stop.setAttribute("aria-label","Show "+bands[i]+" box");$("levelStops").append(stop);
  }
  if(narrow.matches)panTo(0,"instant");syncShelf();
}
const rail=$("rail"), layer=$("objects");
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

const cut=i=>KotobaScroll.binding(lessons[i].number);
const surface=(i,pose)=>dye.art(pose,dye.material(state,lessons[i].id));
function colour(i,pose) {
  const m=mounts[i],condition=dye.material(state,lessons[i].id);
  if(m.image===pose && m.sprite.dataset.dye===condition)return;
  m.image=pose;m.sprite.dataset.dye=condition;
  m.sprite.style.backgroundImage='url('+dye.art(pose,condition)+')';
}
function warmRack(centre) {
  const paths=new Set();
  for(let i=Math.max(0,centre-14); i<Math.min(lessons.length,centre+15); i++)
    paths.add(surface(i,'rack-'+cut(i)));
  return [...paths].map(preload);
}
let geometry,frame=0;
const activeMoves=new Map();
const prefetched=new Map();
function preload(path) {
  if(!prefetched.has(path)){
    const img=new Image();img.src=path;
    prefetched.set(path,img.decode().catch(()=>{}));
  }
  return prefetched.get(path);
}
function warm(i) {
  if(i<0||i>=lessons.length)return;
  const index=cut(i);
  preload(surface(i,'hero-'+index));
  for(let n=1;n<=5;n++)preload(surface(i,'angle-'+index+'-'+n));
}
function buildRail(){
  lessons.forEach((l,i)=>{
    const slot=button("",()=>{if(!ignoreClick)select(i);});
    slot.className="place";slot.dataset.lesson=l.id;slot.tabIndex=i===0?0:-1;
    const tag=elem("span","rail-label"),heading=elem("span","rail-heading");
    heading.append(elem("span","mark"),elem("span","order",padded(l.number)));
    if(l.railAction)heading.append(elem("span","rail-action",l.railAction));
    tag.append(heading,elem("span","rail-topic",l.railTopic));
    slot.append(tag);$("slots").append(slot);slots.push(slot);
    slot.onpointerenter=e=>{if(e.pointerType!=="touch"&&!dragging&&!pointerDown)aim(i);};
    slot.onfocus=()=>{if(phase==="browse")aim(i);};
    slot.onkeydown=e=>{
      const page=Math.max(1,Math.floor(geometry.rail.width/geometry.step)-1);
      const next={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:lessons.length-1,PageDown:i+page,PageUp:i-page}[e.key];
      if(next===undefined)return;
      e.preventDefault();const j=clamp(next,0,lessons.length-1);reveal(j);slots[j].focus({preventScroll:true});aim(j);
    };
    const node=elem("div","mount");node.dataset.lesson=l.id;
    const sprite=elem("div","image"), cast=elem("div","cast"), inscription=elem("span","inscription");
    inscription.lang=slot.lang=pilot(l)?"ja":"en";
    const name=elem("span","mount-word",l.label);
    inscription.append(name,elem("span","mount-number",padded(l.number)));
    sprite.append(inscription);node.append(cast,sprite);layer.append(node);
    mounts.push({node,sprite,cast,pose:null,image:"",thick:cut(i)%2===0});

  });
  const allUnits=[...new Set(lessons.map(l=>l.unit))];
  for(const u of allUnits){
    const unitName=window.KotobaN1?.units[u.n]?.title || u.title;
    let group=$("jumpUnit");
    if(band==="Foundation"){
      const chapter=KotobaFoundation.chapterFor(u.n);
      let section=group.querySelector('[data-chapter="'+chapter+'"]');
      if(!section){
        section=document.createElement("optgroup");section.dataset.chapter=chapter;
        section.label="Chapter "+chapter+" · "+KotobaFoundation.chapters[chapter-1].title;
        group.append(section);
      }
      group=section;
    }
    group.append(new Option(band==="N1"?"第"+u.n+"単元　"+unitName:"Unit "+u.n+" · "+u.title,u.n));
  }
}
function measure(){
  const room=rect($("room"));
  const localBox=node=>{
    const box=rect(node);
    return new DOMRect(box.x-room.x,box.y-room.y,box.width,box.height);
  };
  const r=localBox(rail),hero=localBox($("specimen"));
  if(!r.width)return;
  const step=rect(slots[0]).width;
  const rackHeight=r.height-rect(slots[0].querySelector(".rail-label")).height-5;
  geometry={rail:r,step,hero,rackHeight,offset:rail.scrollLeft,rollWidth:Math.min(rackHeight,step*3.04)};
  rail.style.setProperty("--rack-centre",rackHeight/2+"px");
  rail.style.setProperty("--rack-height",rackHeight+"px");
  rail.style.setProperty("--saddle-width",geometry.rollWidth+"px");
  rail.style.setProperty("--saddle-height",geometry.rollWidth*.6545+"px");
}
function stored(i,raise=false){
  const {rail:r,step,rackHeight}=geometry;
  const lift=raise?Math.min(17,r.height*.09):0;
  return {x:r.left+(i+.5)*step-geometry.offset,y:r.top+rackHeight/2-lift,
    w:Math.min(rackHeight,step*2.45),angle:raise?95:101,turn:raise?.06:0,height:raise?.13:0};
}
function inspected(){
  const r=geometry.hero;
  return {x:r.x+r.width*.49,y:r.y+r.height*.52,
    w:Math.min(r.width*.99,r.height*2.40),angle:-8,turn:1,height:1};
}
function currentTarget(i){return held===i?inspected():stored(i,hover===i);}
function draw(i,p,free){
  const m=mounts[i],last=m.pose,depth=held===i?5:free?4:hover===i?2:1;
  if(!m.node.hidden && last && m.depth===depth && Object.keys(p).every(k=>last[k]===p[k]))return;
  m.pose=p;m.depth=depth;m.node.hidden=false;
  const index=cut(i),phaseStep=clamp(Math.round(p.turn*6),0,6);
  const key=phaseStep===0?'rack-'+index:phaseStep===6?'hero-'+index:'angle-'+index+'-'+phaseStep;
  const sine=.76*(1-p.turn)+.24*p.turn,cosine=Math.sqrt(1-sine*sine);
  const radius=m.thick?.101:.076,aspect=m.thick?.326:.225;
  const width=p.w*(cosine*.97+2*radius*sine+.045),height=p.w*aspect;
  const x=p.x-width/2,y=p.y-height/2,r=geometry.rail;
  // The wrapper is painted at its displayed resolution, including high-density displays.
  // Position the clip on the stationary unrotated parent. The hit area stays on the rail.
  const clipped=!free&&held!==i;
  m.node.style.clipPath=clipped?'inset(0 '+Math.max(0,innerWidth-r.right)+'px 0 '+Math.max(0,r.left)+'px)':'none';
  m.node.style.zIndex=String(depth);
  const style=m.sprite.style;
  style.width=width+'px';style.height=height+'px';
  style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+p.angle+'deg)';
  colour(i,key);
  const text=m.sprite.firstElementChild;
  const left=(.074*cosine+.0225+radius*sine*.02)*p.w;
  text.style.left=left+'px';text.style.top=(.5-.085*radius/aspect)*height+'px';
  text.style.width=p.w*.348*cosine+'px';
  text.style.fontSize=Math.max(4,p.w*radius*.64)+'px';
  text.style.opacity=String(.86+.1*p.height);
  const cast=m.cast.style;
  cast.width=width*.91+'px';cast.height=height*.61+'px';
  cast.transform='translate3d('+(x+width*.046+3+p.height*8)+'px,'+(y+height*.31+3+p.height*15)+'px,0) rotate('+p.angle+'deg)';
  cast.filter='blur('+(2.1+p.height*8.3)+'px)';cast.opacity=String(.54-p.height*.13);
}
const easeOut=t=>1-Math.pow(1-t,2.5);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function flight(from,to,t,entering,distance) {
  const p={};const mix=(a,b,v)=>a+(b-a)*v;
  const compact=narrow.matches,dir=compact?.48:1;
  const enteringFromSlot=entering&&from.height<.36;
  const leavingDesk=!entering&&from.height>.45;
  const e=easeOut(t);
  for(const k of Object.keys(to))p[k]=mix(from[k],to[k],e);
  if(enteringFromSlot){
    // First clear the saddle on its own axis. The opening silhouette stays readable
    // while the returning object's head clears the inspection area at its rear.
    const across=smooth((t-.14)/.86),broadside=smooth((t-.24)/.72);
    p.x=mix(from.x,to.x,across)+Math.sin(Math.PI*t)*Math.min(54,geometry.step*.60)*dir;
    p.y=mix(from.y,to.y,across)-Math.sin(Math.PI*t)*distance*.85;
    p.w=mix(from.w,to.w,broadside);p.turn=mix(from.turn,to.turn,broadside);
    p.angle=mix(from.angle,to.angle,smooth((t-.14)/.82))-Math.sin(t*Math.PI)*3;
  }else if(leavingDesk){
    const home=smooth((t-.055)/.945),fold=easeOut(clamp(t/.68,0,1));
    p.x=mix(from.x,to.x,home)-Math.sin(Math.PI*t)*Math.min(94,geometry.step*1.0)*dir;
    p.y=mix(from.y,to.y,home)-Math.sin(Math.PI*t)*Math.min(34,geometry.rail.height*.15);
    p.w=mix(from.w,to.w,fold);p.turn=mix(from.turn,to.turn,fold);
    p.angle=mix(from.angle,to.angle,fold);p.height=mix(from.height,to.height,home);
  }
  return p;
}
function paint(now=performance.now()){
  frame=0;if(!geometry||layer.hidden)return;
  geometry.offset=rail.scrollLeft;
  const first=Math.floor(geometry.offset/geometry.step)-1;
  const last=first+Math.ceil(geometry.rail.width/geometry.step)+3;
  for(let i=0;i<mounts.length;i++){
    const m=mounts[i],move=activeMoves.get(i);
    if(!move&&i!==held&&(i<first||i>last)){if(!m.node.hidden)m.node.hidden=true;continue;}
    const target=currentTarget(i);
    if(move && i!==held) target.x=clamp(target.x,geometry.rail.left-geometry.step,geometry.rail.right+geometry.step);
    if(!move){draw(i,target,false);continue;}
    const t=clamp((now-move.start)/move.duration,0,1);
    if(t>=1){activeMoves.delete(i);draw(i,target,false);continue;}
    const p=move.arc?flight(move.from,target,t,i===held,move.arc):{};
    if(!move.arc){const e=easeOut(t);for(const k of Object.keys(target))p[k]=move.from[k]+(target[k]-move.from[k])*e;}
    draw(i,p,true);
  }
  if(activeMoves.size)requestPaint();
}
function requestPaint(){if(!frame)frame=requestAnimationFrame(paint);}
function move(i,duration,arc=0,from=null){
  if(i===null||i===undefined||!geometry)return;
  const start=from||mounts[i].pose||stored(i);
  if(motion.matches){activeMoves.delete(i);requestPaint();return;}
  activeMoves.set(i,{from:{...start},start:performance.now(),duration,arc});requestPaint();
}
function reveal(i,align=false){
  const x=i*geometry.step,step=geometry.step,r=geometry.rail,current=rail.scrollLeft;
  if(align||x<current)rail.scrollLeft=x;
  else if(x+step>current+r.width)rail.scrollLeft=x+step-r.width;
}
let hover=null;
function aim(i){
  if(phase!=="browse")return;
  const old=hover;
  if(old!==null&&old!==i){delete slots[old].dataset.aim;if(old!==held)move(old,100);}
  slots[aimed].tabIndex=-1;aimed=i;slots[i].tabIndex=0;
  hover=i;slots[i].dataset.aim="yes";warm(i);
  if(i!==old&&i!==held){move(i,95);cue("rub");}
  $("hoverLabel").textContent=padded(lessons[i].number)+"  "+lessons[i].title;
  if(held===null)detail();
}
function clearHover(){
  if(hover===null)return;
  const old=hover;delete slots[old].dataset.aim;hover=null;
  if(old!==held)move(old,105);
  $("hoverLabel").textContent="";
}
let displayedID=null;
function detail(){
  const l=lessons[held??aimed],s=progress(l);
  if(displayedID!==l.id){
    $("legend").querySelector(".description").scrollTop=0;
    displayedID=l.id;
  }
  $("folio").textContent=band+" · Scroll "+padded(l.number)+(band==="Foundation"?" · Path "+l.pathPosition+" of "+lessons.length:"");
  $("word").textContent=l.label;
  $("word").classList.toggle("long",l.label.length>10);
  const sample=l.sample;
  $("reading").textContent=band==="Foundation" ? [sample.jp || sample.kana, sample.reading || sample.romaji].filter(Boolean).join(" · ") : "";
  $("meaning").textContent=band==="Foundation" ? sample.en : "";
  $("lessonTitle").textContent=l.goal;
  const siblings=lessons.filter(lesson=>lesson.unit.n===l.unit.n);
  const completed=siblings.filter(lesson=>state.done?.[lesson.id]).length;
  const unitStatus=completed===siblings.length ? " · Unit complete" : " complete";
  $("unitTitle").textContent="Unit "+l.unit.n+" · "+l.unit.title+" · "+completed+"/"+siblings.length+unitStatus;
  if(band==="Foundation"){
    const chapter=KotobaFoundation.chapterFor(l.unit.n), guide=document.createElement("a");
    guide.textContent="Chapter "+chapter+" guide & checkpoint";
    guide.href="foundation.html?sandbox=1&scroll="+l.id+"#chapter-"+chapter;
    $("unitTitle").prepend(guide,document.createTextNode(" · "));
  }
  $("lessonStatus").textContent=statuses[s]+" "+describe(l);
  const study=$("study");study.href=nativeLesson(l.id);study.textContent=state.done?.[l.id]?"Review lesson":dye.material(state,l.id)==="partial"?"Resume lesson":s==="Recommended next" && Object.keys(state.done||{}).length?"Start Next Lesson":"Start lesson";
  const ja=window.KotobaN1?.lessons[l.id];
  $("legend").lang=$("word").lang=ja?"ja":"en";
  if(ja){
    $("folio").textContent=band+"　第"+l.number+"巻";
    $("unitTitle").textContent="第"+l.unit.n+"単元　"+KotobaN1.units[l.unit.n].title+"　"+completed+"／"+siblings.length+"課完了";
    $("lessonStatus").textContent=statuses[s]+" "+describe(l);
    study.textContent=state.done?.[l.id]?"復習する":dye.material(state,l.id)==="partial"?"続きから学ぶ":"この課を開く";
  }
  const final=$("level-final");
  const completedLevel=lessons.every(row=>state.done?.[row.id]);
  final.hidden=!completedLevel;
  final.href="final-review.html?sandbox=1&band="+band+"&scroll="+l.id+"&from=collection";
  final.textContent=ja?(completedLevel?"全課完了 · N1総合復習へ":"N1総合復習"):band+" Final Review";
  final.classList.toggle("level-complete",completedLevel);
  $("restow").textContent=ja?"巻物を戻す":"Return scroll";
  $("restow").hidden=held===null;
  $("previous").disabled=(held??aimed)===0;$("next").disabled=(held??aimed)===lessons.length-1;
  measure();
}
function select(i,options={}){
  if(!geometry||i<0||i>=lessons.length)return;
  const old=held;
  const oldOffset=rail.scrollLeft;
  if(options.reveal)reveal(i,options.align);
  geometry.offset=rail.scrollLeft;
  const incoming=options.from || ((mounts[i].node.hidden || Math.abs(rail.scrollLeft-oldOffset)>1) && !activeMoves.has(i) ? stored(i) : null);
  if(!options.quiet){sound.activate();cue("extract");}
  if(old!==null&&old!==i){slots[old].setAttribute("aria-pressed","false");}
  if(hover!==null)delete slots[hover].dataset.aim;hover=null;
  slots[aimed].tabIndex=-1;held=i;aimed=i;slots[i].tabIndex=0;slots[i].setAttribute("aria-pressed","true");
  if(old!==i){if(old!==null)move(old,238,23);move(i,options.duration||343,33,incoming);}
  warm(i);warm(i+1);warm(i-1);detail();range();savePosition();
  if(old!==i && !options.quiet && rect($("folio")).top<0)
    $("folio").scrollIntoView({block:"start",behavior:"instant"});
  if(!options.quiet)say(label(i)+". "+(pilot(lessons[i])?describe(lessons[i]):progress(lessons[i])));
}
function release(){
  if(held===null)return;const old=held;held=null;slots[old].setAttribute("aria-pressed","false");
  move(old,260,18);hover=null;detail();savePosition();say("Scroll "+lessons[old].number+" returned.");
}
function range(){
  if(!geometry)return;
  const {step,rail:r}=geometry;
  const a=clamp(Math.floor((rail.scrollLeft+step*.24)/step),0,lessons.length-1);
  const b=clamp(Math.ceil((rail.scrollLeft+r.width-step*.24)/step),a+1,lessons.length);
  $("range").textContent=padded(a+1)+"–"+padded(b)+" / "+lessons.length;
  const selected=held??aimed;
  $("jumpUnit").value=lessons[selected>=a && selected<b ? selected : a].unit.n;
}
function savePosition(){
  if(phase!=="browse")return;
  const view={band,id:lessons[held??aimed].id,lifted:held!==null,offset:rail.scrollLeft/geometry.step};
  try{sessionStorage.setItem("collector-room-scroll-position-"+band,JSON.stringify(view));history.replaceState({...history.state,table:view},"");}catch{}
}
let pointerDown=null,dragging=false,ignoreClick=false,persistTimer;
rail.onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button===0){pointerDown={x:e.clientX,offset:rail.scrollLeft,id:e.pointerId};ignoreClick=false;}};
rail.onpointermove=e=>{
  if(!pointerDown||e.pointerId!==pointerDown.id)return;
  const dx=e.clientX-pointerDown.x;
  if(!dragging&&Math.abs(dx)<5)return;
  if(!dragging){dragging=true;rail.setPointerCapture(e.pointerId);rail.classList.add("dragging");clearHover();}
  rail.scrollLeft=pointerDown.offset-dx;
};
function endDrag(){
  if(dragging){ignoreClick=true;setTimeout(()=>{ignoreClick=false;},0);}
  dragging=false;pointerDown=null;rail.classList.remove("dragging");savePosition();
}
window.addEventListener("pointerup",endDrag);rail.onpointercancel=endDrag;
rail.onpointerleave=()=>{if(!dragging)clearHover();};
rail.addEventListener("wheel",e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  const old=rail.scrollLeft;rail.scrollLeft+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?rail.clientWidth:1);
  if(rail.scrollLeft!==old)e.preventDefault();
},{passive:false});
rail.onscroll=()=>{if(!geometry||phase!=="browse")return;range();requestPaint();clearTimeout(persistTimer);persistTimer=setTimeout(savePosition,90);};
$("jumpUnit").onchange=()=>select(lessons.findIndex(l=>String(l.unit.n)===$("jumpUnit").value),{reveal:true,align:true});
$("previous").onclick=()=>select((held??aimed)-1,{reveal:true});$("next").onclick=()=>select((held??aimed)+1,{reveal:true});
$("restow").onclick=release;
const table=$("table"),opening=$("opening");
let film=null, pending=null;
function shelfEnabled(enabled){
  for(const id of ["pan","home","levelStops"])$(id).inert=!enabled;
}
function changeBand(level){
  if(level===band&&slots.length)return;
  clearTimeout(persistTimer);cancelAnimationFrame(frame);frame=0;
  activeMoves.clear();held=null;hover=null;aimed=0;geometry=null;
  band=level;lessons=bandLessons(level);slots.length=0;mounts.length=0;
  $("slots").replaceChildren();layer.replaceChildren();
  $("jumpUnit").replaceChildren();$("unitFilter").replaceChildren();
  $("progressFilter").selectedIndex=0;$("query").value="";
  buildRail();readState();
}
function getPosition(){
  try{
    const v=history.state?.table;
    if(v?.band===band&&lessons.some(l=>l.id===v.id))return v;
    for(const prefix of ["collector-room-scroll"]){
      const saved=JSON.parse(sessionStorage.getItem(prefix+"-position-"+band)||"null");
      if(saved?.band===band&&lessons.some(l=>l.id===saved.id))return saved;
    }
  }catch{}
  return null;
}
function displayCollection(target,view){
  table.hidden=false;layer.hidden=false;table.inert=true;
  const n1=band==="N1";
  $("back").textContent=n1?"‹ 棚に戻る":"‹ All levels";
  $("replay").textContent=n1?"箱を見る":"View case";
  $("previous").setAttribute("aria-label",n1?"前の巻物":"Inspect previous scroll");
  $("next").setAttribute("aria-label",n1?"次の巻物":"Inspect next scroll");
  $("railControls").querySelector(".sr").textContent=n1?"単元を選ぶ":"Jump to unit";
  $("collectionLedger").querySelector(".count-verb").textContent=n1?" 巻完了":" complete";
  $("collectionName").textContent=band;table.setAttribute("aria-label",band+" scroll collection");
  activeMoves.clear();cancelAnimationFrame(frame);frame=0;held=null;hover=null;
  for(const n of slots){delete n.dataset.aim;n.tabIndex=-1;n.setAttribute("aria-pressed","false");}
  measure();
  aimed=target??Math.max(0,lessons.findIndex(l=>l.id===view?.id));
  rail.scrollLeft=Number.isFinite(view?.offset)?view.offset*geometry.step:0;
  if(target!=null && lessons[aimed].id!==view?.id)reveal(aimed,true);
  if(target!=null||view?.lifted!==false){held=aimed;slots[aimed].setAttribute("aria-pressed","true");}
  slots[aimed].tabIndex=0;
  geometry.offset=rail.scrollLeft;detail();range();paint();warm(aimed);
  $("railHint").textContent=n1?(narrow.matches?"巻物を左右にスワイプ":"左右にスクロールして巻物を選ぶ"):narrow.matches?"Swipe the scrolls":"Drag or scroll through the collection";
}
function urlFor(level){
  const url=new URL(location.href);
  for(const key of ["band","collection","capacity","scroll"])url.searchParams.delete(key);
  if(level)url.searchParams.set("band",level);
  return url;
}
async function openBox(target=null,{level=band,replay=false,instant=false,historyOpen=false}={}){
  if (!ready) {
    await roomReady;
    if (!ready) {
      if (target !== null) location.assign(nativeLesson(bandLessons(level)[target].id));
      return;
    }
  }
  if(phase==="browse"&&!replay&&!historyOpen&&level===band){if(target!==null)select(target,{reveal:true});return;}
  if(pending){if(target!==null){pending.target=target;finishNow();}return;}
  if(replay)savePosition();
  changeBand(level);
  const run=++token,view=getPosition(),index=bands.indexOf(level),slot=boxes[index];
  // A tap on a partially visible case keeps the actual shelf position as the first frame.
  // A search or replay can target a case outside the current view.
  const bounds=rect(slot);
  if(narrow.matches&&(bounds.right<=0||bounds.left>=innerWidth))panTo(index,"instant");
  const arrival=target??Math.max(0,lessons.findIndex(l=>l.id===view?.id));
  // A cold connection may finish the lid before the paper, rail and desk are
  // decoded. Hold the covered frame in that case. Skip always remains immediate.
  let artReady=false;
  Promise.all([
    preload(surface(arrival,'hero-'+cut(arrival))),
    preload("../collector-room-fidelity/art/worktable.webp"),
    ...warmRack(arrival)
  ]).then(()=>{artReady=true;});
  pending={target};const request=pending;
  const cover=()=>{
    if(run!==token)return;
    displayCollection(request.target,view);
    setPhase("reveal");
  };
  const finish=()=>{
    if(run!==token)return;
    film=null;pending=null;opening.hidden=true;table.inert=false;
    document.querySelector("header").inert=false;
    const returning=request.target!==null || (historyOpen && held!==null && view?.id);
    setPhase("browse");savePosition();$(returning?"study":"back").focus({preventScroll:true});
    say(band+" collection, "+lessons.length+" lessons.");
  };
  if(!historyOpen&&!replay){
    try{history.pushState({fromShelf:true,table:{band,id:lessons[target??Math.max(0,lessons.findIndex(l=>l.id===view?.id))].id,
      lifted:target!==null||view?.lifted!==false,offset:view?.offset||0}},"",urlFor(level));}catch{}
  }
  shelfEnabled(false);document.querySelector("header").inert=true;
  table.hidden=true;layer.hidden=true;table.inert=true;
  setPhase("focus");opening.hidden=false;
  request.skip=()=>{cover();finish();};
  if(instant){request.skip();return;}
  $("skipCase").focus({preventScroll:true});
  sound.activate();cue("box");
  // Use the stable rail if the close-up surfaces fail to load. Skip is active while decoding.
  try{await Promise.all(cases[index].assets.map(img=>img.decode()));}
  catch{if(pending===request)request.skip();return;}
  if(pending!==request||run!==token)return;
  film=openingFilm({slot,caseArt:cases[index],reduced:motion.matches,deskReady:()=>artReady,cover,finish});
}
function finishNow(){if(film)film.skip();else pending?.skip();}
function shelf(){
  $("collectionLedger").open=false;
  ++token;film?.cancel();film=null;pending=null;
  clearTimeout(persistTimer);cancelAnimationFrame(frame);frame=0;activeMoves.clear();
  if(hover!==null)delete slots[hover].dataset.aim;
  hover=null;held=null;opening.hidden=true;table.hidden=true;layer.hidden=true;
  setPhase("shelf");shelfEnabled(true);document.querySelector("header").inert=false;table.inert=false;
  const box=boxes[bands.indexOf(band)];box?.focus({preventScroll:true});syncShelf();
}
function closeBox(){
  if(phase==="shelf")return;
  savePosition();
  if(history.state?.fromShelf){history.back();return;}
  shelf();try{history.replaceState(null,"",urlFor(null));}catch{}
}
window.addEventListener("popstate",()=>{
  if(!ready)return;
  const wanted=history.state?.table?.band??new URLSearchParams(location.search).get("band");
  shelf();
  if(bands.includes(wanted))openBox(null,{level:wanted,instant:true,historyOpen:true});
});
motion.addEventListener("change",()=>{if(motion.matches&&pending)finishNow();});
$("skipCase").onclick=finishNow;
$("back").onclick=closeBox;$("replay").onclick=()=>openBox(null,{replay:true});
$("pan").onscroll=syncShelf;
document.querySelector(".brand").onclick=e=>{if(phase!=="shelf"){e.preventDefault();closeBox();}};
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape"||document.querySelector("dialog[open]"))return;
  const menu=$("tools");
  if(menu.open || $("audio-settings").open){
    const active=$("audio-settings").open?$("audio-settings"):menu;
    active.open=false;active.querySelector("summary").focus();return;
  }
  const ledger=$("collectionLedger");
  if(ledger.open){
    ledger.open=false;ledger.querySelector("summary").focus();return;
  }
  if(phase==="browse"&&held!==null)release();
  else if(phase!=="shelf")closeBox();
});
document.addEventListener("click",e=>{
  const menu=$("tools"), ledger=$("collectionLedger");
  if(menu.open&&!menu.contains(e.target)&&!e.target.closest("dialog"))menu.open=false;
  const audio=$("audio-settings");
  if(audio.open&&!audio.contains(e.target))audio.open=false;
  if(ledger.open&&!ledger.contains(e.target))ledger.open=false;
});
$("study").addEventListener("click",savePosition);window.addEventListener("pagehide",savePosition);
function showResults() {
  const q = $("query").value.normalize("NFKC").trim().toLowerCase(),
    unit = $("unitFilter").value,
    status = $("progressFilter").value;
  const scope=phase==="shelf"?bands:[band];
  const matches=scope.flatMap(level=>bandLessons(level)).filter(l=>
    (!unit || String(l.unit.n)===unit) &&
    (status==="All lessons" || (status==="Recommended next" && recommendedByBand.get(l.band)===l.id) ||
      progress(l)===status || stateNames[dye.material(state,l.id)]===status) &&
    (!q || (/^\d+$/.test(q)?l.number===Number(q):/^id\s*\d+$/.test(q)?l.id===Number(q.slice(2).trim()):l.terms.includes(q)))
  );
  $("resultsCount").textContent =
    `${matches.length} ${matches.length === 1 ? "lesson" : "lessons"}`;
  $("results").replaceChildren(
    ...matches.map(l => {
      const li = elem("li");
      const b = button(`${padded(l.number)}   ${l.title}`, () => {
        $("finder").close();
        $("tools").open=false;
        openBox(bandLessons(l.band).indexOf(l),{level:l.band});
      });
      b.append(elem("small", "", `${l.band} · Unit ${l.unit.n} · ${describe(l)}`));
      li.append(b);
      return li;
    }),
  );
}
$("indexButton").onclick = () => {
  const unitFilter=$("unitFilter"), value=unitFilter.value;
  unitFilter.replaceChildren(new Option("Every unit",""));
  for(const u of course.units.filter(u=>phase==="shelf" || u.band===band)){
    const title=window.KotobaN1?.units[u.n]?.title || u.title;
    unitFilter.append(new Option(u.n+". "+title,u.n));
  }
  if([...unitFilter.options].some(o=>o.value===value))unitFilter.value=value;
  showResults();
  $("finder").showModal();
  $("query").focus();
};
$("finder").addEventListener("keydown", event => {
  if (event.key !== "Escape" || event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  $("finder").close();
  $("indexButton").focus();
});
$("query").oninput = showResults;
$("unitFilter").onchange = showResults;
$("progressFilter").onchange = showResults;

let resizeFrame;
const deskSize=new ResizeObserver(()=>{
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{
    if(phase==="browse"){
      measure();
      if(held!==null)reveal(held);
      geometry.offset=rail.scrollLeft;
      range();requestPaint();
    }else if(phase==="shelf")syncShelf();
  });
});
deskSize.observe($("room"));
deskSize.observe($("specimen"));
$("study").addEventListener("click",event=>{
  const i=held??aimed;
  if(motion.matches || event.metaKey || event.ctrlKey || event.shiftKey)return;
  // Keep the visible bindings in their real desk positions until the opening paper occludes them.
  const pick = j => {
    const {pose,sprite,image}=mounts[j],{number,label}=lessons[j];
    const room=rect($("room"));
    return {x:pose.x+room.x,y:pose.y+room.y,angle:pose.angle,w:parseFloat(sprite.style.width),h:parseFloat(sprite.style.height),
      image,word:label,number,dye:dye.material(state,lessons[j].id)};
  };
  if(!mounts[i]?.pose)return;
  const rack=mounts.flatMap((m,j)=>j!==i && m.pose && !m.node.hidden &&
    m.pose.x>=geometry.rail.left-geometry.step && m.pose.x<=geometry.rail.right+geometry.step?[pick(j)]:[]);
  try{sessionStorage.setItem("kotoba-open-binding",JSON.stringify({...pick(i),id:lessons[i].id,rack,
    left:geometry.rail.left,right:geometry.rail.right,width:innerWidth,height:innerHeight,at:Date.now()}));}catch{}
});
window.addEventListener("pageshow",readState);window.addEventListener("storage",e=>{if(e.key===null || e.key===dye.key || e.key==="kotoba-scroll-finished-sandbox-v1" || e.key==="kotoba-learner-sandbox-v1")readState();});
const roomReady=buildShelf().then(()=>{
  buildRail();readState();ready=true;
  warmRack(0);preload(surface(0,'hero-'+cut(0)));
}, () => {
  // Navigation can cancel the room-art request. A failed request on an open
  // page still leaves the real lesson and finder available.
  readState();
  const notice = document.querySelector(".home-deck");
  const reload = elem("a", "", "Reload the shelf");
  reload.href = location.href;
  notice.replaceChildren("The shelf could not load. ", reload);
});
await roomReady;
const restored=history.state?.table?.band;
if(bands.includes(restored)||stress||requestedBand||new URLSearchParams(location.search).has("collection"))
  {
    const level=bands.includes(restored)?restored:band;
    const wanted=Number(new URLSearchParams(location.search).get("scroll"));
    const target=history.state?.table? -1 : bandLessons(level).findIndex(l=>l.id===wanted);
    openBox(target>=0?target:null,{level,instant:true,historyOpen:true});
  }

if (new URLSearchParams(location.search).get('open') === 'finder') {
  $('tools').open = true;
  $('indexButton').click();
}
