import {clickWave} from "./click-sound.mjs?v=5";
import {advance,initial,stageSettings,clamp,HOLD_SECONDS,SWITCHES} from "./physics.mjs";
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(["stageNumber","streak","best","stageLabel","stageName","stageFeel","plateBrand","switchList","collection","backChallenge","difficulty","hint","scene","switch","rocker","meterMarker","meterValue","targetBand","stateDot","stateText","gestureNote","statusPanel","statusTitle","statusDetail","time","holdBar","result","resultIcon","resultTitle","resultDetail","resultButton","sound","soundIcon","soundText","soundTest","soundMessage","clickMedia","returnMedia","startMedia","reset"].map(id=>[id,$(id)]));
const pad=n=>String(n).padStart(2,"0");
function setText(el,value){if(el.textContent!==value)el.textContent=value}
function setAttr(el,key,value){if(el.getAttribute(key)!==value)el.setAttribute(key,value)}
let record={best:1,muted:false};try{record={...record,...JSON.parse(localStorage.getItem("hanoshi-record")||"{}")}}catch{}
record.muted=false; // Sound begins ON for every fresh game.
let level=1,streak=0,physics=initial(),mode="ready",input=0,grip=false,pointer=null,originY=0,originInput=0,attempt=false,last=performance.now(),audio=null,near=false;
let practice=false,challengeLevel=1,challengeStreak=0;
function save(){try{localStorage.setItem("hanoshi-record",JSON.stringify(record))}catch{}}
// iOS browsers may require a completed touch gesture before audio can play.
// Unlock on genuine user interactions, and retain a failed click until
// the next gesture instead of silently dropping the effect.
let pendingClick=null,clickSequence=0,silentStarted=false,soundMessageTimer,startPlayed=false,startInFlight=false;
const clickBuffers=new Map();
function soundMessage(text){
 clearTimeout(soundMessageTimer);
 ui.soundMessage.textContent=text;ui.soundMessage.hidden=!text;
 if(text)soundMessageTimer=setTimeout(()=>{ui.soundMessage.hidden=true},3200);
}
function tryStartSound(){
 if(record.muted||startPlayed||startInFlight||pendingClick)return;
 startInFlight=true;
 try{
  ui.startMedia.currentTime=0;ui.startMedia.muted=false;
  Promise.resolve(ui.startMedia.play()).then(()=>{startPlayed=true;startInFlight=false}).catch(()=>{startInFlight=false});
 }catch{startInFlight=false}
}
function audioStart(){
 if(record.muted)return;
 try{
  const AudioCtor=window.AudioContext||window.webkitAudioContext;
  if(AudioCtor&&!audio){
   audio=new AudioCtor();
   audio.addEventListener("statechange",()=>{if(audio?.state==="running"&&pendingClick&&!pendingClick.loading)flushClick(false)});
  }
  if(audio){
   if(audio.state!=="running"){
    const resumed=audio.resume();resumed?.then(()=>{if(pendingClick&&!pendingClick.loading)flushClick(false)}).catch(()=>{});
   }
   if(!silentStarted){
    // Start one silent sample inside the user gesture to enable WebAudio on iOS.
    const silent=audio.createBufferSource();silent.buffer=audio.createBuffer(1,1,audio.sampleRate);silent.connect(audio.destination);silent.start(0);silentStarted=true;
   }
  }
 }catch{}
 if(pendingClick&&!pendingClick.loading)flushClick(true);else if(!pendingClick)tryStartSound();
}
function tone(freq,delay,dur,gain=.08,type="sine",end=freq){if(record.muted||!audio||audio.state!=="running")return;try{let t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+dur);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(gain,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+dur+.02)}catch{}}
function playWebClick(snapped){
 if(!audio||audio.state!=="running"||record.muted)return false;
 try{
  let buffer=clickBuffers.get(snapped);
  if(!buffer){const wave=clickWave(audio.sampleRate,snapped);buffer=audio.createBuffer(1,wave.length,audio.sampleRate);buffer.getChannelData(0).set(wave);clickBuffers.set(snapped,buffer)}
  const source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);source.start(0);return true;
 }catch{return false}
}
function clickPlayed(p){
 if(pendingClick!==p)return;
 pendingClick=null;
 if(p.test)soundMessage("再生しました");
}
function flushClick(gesture){
 const p=pendingClick;
 if(!p||p.loading||record.muted)return;
 if(performance.now()-p.created>8000){pendingClick=null;return}
 // Use a real audio file first, which is more dependable in iPhone webviews.
 // If file playback is blocked, use an already unlocked WebAudio context.
 if(!gesture){if(playWebClick(p.snap))clickPlayed(p);return}
 p.loading=true;
 const media=p.snap?ui.clickMedia:ui.returnMedia;
 try{
  media.pause();media.currentTime=0;media.muted=false;media.volume=1;
  const promise=media.play();
  Promise.resolve(promise).then(()=>{
   if(pendingClick===p)clickPlayed(p);
  }).catch(()=>{
   if(pendingClick!==p)return;
   p.loading=false;
   if(playWebClick(p.snap))clickPlayed(p);
   else soundMessage("試聴をタップして音を有効にしてください");
  });
 }catch{
  p.loading=false;
  if(playWebClick(p.snap))clickPlayed(p);
  else soundMessage("試聴をタップして音を有効にしてください");
 }
}
function clickSound(snapped=true,test=false){
 if(record.muted)return;
 startPlayed=true;ui.startMedia.pause();
 pendingClick={snap:snapped,test,created:performance.now(),loading:false,id:++clickSequence};
 // A failure can happen on pointermove; retry once the finger actually lifts.
 audioStart();
}
function successSound(){tone(523,0,.16,.095);tone(659,.11,.2,.075);tone(784,.22,.34,.08)}
function vibrate(ms){try{navigator.vibrate?.(ms)}catch{}}
function soundUI(){ui.sound.setAttribute("aria-pressed",String(record.muted));ui.sound.setAttribute("aria-label",record.muted?"音を出す":"音を消す");ui.soundText.textContent=record.muted?"音 OFF":"音 ON";ui.soundIcon.textContent=record.muted?"×":"♫"}
function stageUI(){
 const c=stageSettings(level);
 ui.stageNumber.textContent=practice?"練習":pad(level);
 ui.streak.innerHTML=String(practice?challengeStreak:streak)+"<small> 回</small>";
 ui.best.textContent=pad(record.best);
 ui.stageLabel.textContent=(practice?"PRACTICE · ":"STAGE ")+pad(level);
 ui.stageName.textContent=c.name+(level>SWITCHES.length?" "+level:"");
 ui.stageFeel.textContent=c.feel;
 ui.scene.dataset.switch=c.id;ui.scene.dataset.shape=c.shape;
 ui.plateBrand.textContent=c.id==="grandma"?"ON / OFF":c.id==="metal"?"METAL":c.id==="lab"?"PRECISION":"H A N O S H I";
 const rating=Math.min(5,Math.ceil(level/2));
 ui.difficulty.setAttribute("aria-label","難易度"+rating);
 [...ui.difficulty.children].forEach((e,i)=>e.classList.toggle("filled",i<rating));
 ui.targetBand.style.top=((.5-c.tolerance)*100)+"%";ui.targetBand.style.height=(c.tolerance*200)+"%";
 ui.backChallenge.hidden=!practice;
 [...ui.switchList.children].forEach((b,i)=>{b.classList.toggle("selected",practice&&i+1===level);b.setAttribute("aria-pressed",String(practice&&i+1===level))})
}
function status(title,detail,kind=""){if(ui.statusTitle.textContent!==title)ui.statusTitle.textContent=title;if(ui.statusDetail.textContent!==detail)ui.statusDetail.textContent=detail;if(ui.statusPanel.className!=="status "+kind)ui.statusPanel.className="status "+kind}
function releasePointer(){if(pointer!==null){const id=pointer;pointer=null;try{if(ui.switch.hasPointerCapture(id))ui.switch.releasePointerCapture(id)}catch{}}}
function clearAttempt(){grip=false;pointer=null;input=0;attempt=false;physics=initial();near=false;mode="ready";ui.result.hidden=true;ui.result.classList.remove("failure");ui.scene.classList.remove("on");ui.hint.innerHTML='<span class="finger">☝</span> 指でつかんで、下へゆっくり';ui.gestureNote.textContent="押しすぎないように調整しよう";status("真ん中で止めよう","緑の範囲に入れたまま3秒キープ！");stageUI();render()}
function finish(kind){
 if(mode==="success"||mode==="failed")return;
 mode=kind==="success"?"success":"failed";grip=false;input=0;releasePointer();ui.result.hidden=false;ui.result.classList.toggle("failure",kind!=="success");ui.hint.textContent=kind==="success"?"ぴたり！ 3秒間キープ成功":"チャレンジ終了";near=false;
 if(kind==="success"){
   physics.position=.5;physics.hold=HOLD_SECONDS;if(!practice){streak++;record.best=Math.max(record.best,level+1);save()}
   ui.resultIcon.textContent="✓";ui.resultTitle.textContent="お見事！";ui.resultDetail.textContent=practice?"練習成功！ 何度でも挑戦できます。":"絶妙な力加減。次のスイッチへ。";ui.resultButton.textContent=practice?"もう一度":"次のステージ";status("完全に止まった！","3秒間の半押し、成功。","good");successSound();vibrate([24,35,24]);stageUI();
 }else{
   if(!practice)streak=0;stageUI();physics.hold=0;
   const snapped=kind==="snap";physics.position=snapped?1:physics.position;ui.scene.classList.toggle("on",snapped);
   ui.resultIcon.textContent="!";ui.resultTitle.textContent=snapped?"パチッ！":"指が離れた！";ui.resultDetail.textContent=snapped?"押しすぎてスイッチが入った。":"真ん中に達しても離すと戻ります。";ui.resultButton.textContent="もう一度";
   status(snapped?"押しすぎ！":"キープが途切れた",snapped?"次は緑の範囲でそっと止めよう。":"指を離さずに3秒間キープしよう。","danger");clickSound(snapped);if(snapped)vibrate(50)
 }
 render();
}
function render(){
 const p=clamp(physics.position),inZone=mode==="success"||(grip&&Math.abs(p-.5)<=stageSettings(level).tolerance);
 const cfg=stageSettings(level);
 ui.rocker.style.setProperty("--angle",(-cfg.angle+p*cfg.angle*2)+"deg");
 ui.rocker.style.setProperty("--gloss",String(.26+p*.5));
 const lean=(p-.5)*2,capY=lean*49,capScale=1-Math.abs(lean)*.20;
 ui.rocker.style.setProperty("--lever-y",capY+"px");
 ui.rocker.style.setProperty("--lever-length",Math.abs(capY)+"px");
 ui.rocker.style.setProperty("--lever-top",Math.min(0,capY)+"px");
 ui.rocker.style.setProperty("--lever-scale",String(capScale));
 ui.meterMarker.style.top=(p*100)+"%";setText(ui.meterValue,String(Math.round(p*100)));setAttr(ui.switch,"aria-valuenow",String(Math.round(p*100)));
 setText(ui.time,physics.hold.toFixed(1));ui.holdBar.style.width=(physics.hold/HOLD_SECONDS*100)+"%";
 const dot="state-dot"+(inZone?" green":p>.88?" on":"");if(ui.stateDot.className!==dot)ui.stateDot.className=dot;setText(ui.stateText,inZone?"HALF":p>.88?"ON":grip?"調整中":"OFF");
}
function frame(now){
 let dt=Math.min(.20,Math.max(.001,(now-last)/1000));last=now;
 if(mode==="ready"||mode==="playing"){
  // Fixed substeps keep the three-second hold timing accurate on slower devices.
  for(let remain=dt;remain>1e-6;){const step=Math.min(1/60,remain);physics=advance(physics,step,input,grip,level);remain-=step;if(physics.snapped||physics.success)break;}
  if(physics.snapped)finish("snap");else if(physics.success)finish("success");
  else if(grip){
   if(physics.inZone){if(!near){near=true;tone(440,0,.08,.025);vibrate(8)}status("そのまま！","緑の範囲に合わせて微調整。","good");setText(ui.hint,"その位置で止めて！");setText(ui.gestureNote,"緑の範囲に入っています")}
   else{near=false;if(physics.position<.5){status("もう少し押して","ゆっくり下へ。緑の範囲を狙おう。");setText(ui.hint,"もう少し下へ");}else{status("少し戻して！","押しすぎ注意。上へ少し戻そう。","danger");setText(ui.hint,"少し上へ戻して！")}setText(ui.gestureNote,"緑の範囲を目指そう")}
  }
 }else if(mode==="failed"&&!ui.scene.classList.contains("on")){physics.position*=Math.exp(-dt*9)}
 render();requestAnimationFrame(frame);
}
ui.switch.addEventListener("pointerdown",e=>{
 if(mode==="success"||mode==="failed"||pointer!==null)return;
 if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();audioStart();ui.switch.setPointerCapture(e.pointerId);pointer=e.pointerId;grip=true;mode="playing";originY=e.clientY;originInput=input;attempt=false;ui.hint.textContent="ゆっくり下へ";
});
ui.switch.addEventListener("pointermove",e=>{
 if(pointer!==e.pointerId||!grip||mode!=="playing")return;e.preventDefault();
 // Displacement rather than hardware pressure works consistently on touch screens.
 const travel=Math.max(122,ui.switch.getBoundingClientRect().height*.78)*stageSettings(level).travel;
 input=clamp(originInput+(e.clientY-originY)/travel,0,1.25);if(input>.075)attempt=true;const cfg=stageSettings(level);if(input*cfg.strength>cfg.snap+.025)finish("snap");
});
function onRelease(e){
 if(pointer!==e.pointerId)return;pointer=null;grip=false;input=0;
 if(mode!=="playing")return;if(attempt||physics.position>.075)finish("released");else clearAttempt();
}
ui.switch.addEventListener("pointerup",onRelease);ui.switch.addEventListener("pointercancel",onRelease);ui.switch.addEventListener("lostpointercapture",onRelease);
ui.switch.addEventListener("keydown",e=>{
 if(!["ArrowUp","ArrowDown","Escape"," "].includes(e.key))return;e.preventDefault();
 if(mode==="success"||mode==="failed")return;
 if(e.key==="Escape"||e.key===" "){if(grip&&attempt)finish("released");else clearAttempt();return}
 if(pointer!==null)return;audioStart();grip=true;mode="playing";input=clamp(input+(e.key==="ArrowDown"?.032:-.032),0,1.25);attempt ||= input>.075;const cfg=stageSettings(level);if(input*cfg.strength>cfg.snap+.025)finish("snap");
});

ui.resultButton.addEventListener("click",()=>{if(mode==="success"&&!practice)level++;clearAttempt();ui.switch.focus({preventScroll:true})});
ui.reset.addEventListener("click",()=>{releasePointer();practice=false;level=1;streak=0;clearAttempt()});
function showPractice(n){if(!practice){challengeLevel=mode==="success"?level+1:level;challengeStreak=streak}releasePointer();practice=true;level=n;clearAttempt();ui.collection.open=false;document.querySelector(".game").scrollIntoView({behavior:"smooth",block:"start"});}
for(const [i,item] of SWITCHES.entries()){
 const b=document.createElement("button");b.type="button";b.className="switch-choice";b.setAttribute("aria-pressed","false");
 const figure=document.createElement("span");figure.className="mini-switch "+item.shape+" "+item.id;figure.setAttribute("aria-hidden","true");figure.append(document.createElement("i"));
 const label=document.createElement("span");label.textContent=item.name;b.append(figure,label);b.addEventListener("click",()=>showPractice(i+1));ui.switchList.append(b);
}
ui.backChallenge.addEventListener("click",()=>{releasePointer();practice=false;level=challengeLevel;streak=challengeStreak;clearAttempt();ui.collection.open=false;document.querySelector(".game").scrollIntoView({behavior:"smooth",block:"start"});});
ui.sound.addEventListener("click",()=>{
 record.muted=!record.muted;save();soundUI();
 if(!record.muted){clickSound(true,true)}
 else{pendingClick=null;ui.clickMedia.pause();ui.returnMedia.pause();ui.startMedia.pause();soundMessage("")}
});
ui.soundTest.addEventListener("click",()=>{record.muted=false;save();soundUI();clickSound(true,true)});
// Touch/pointer release is important on iOS, even if snapping already ended the drag.
for(const event of ["pointerdown","pointerup","touchstart","touchend","click","keydown"]){
 document.addEventListener(event,audioStart,{capture:true,passive:true});
}

document.addEventListener("visibilitychange",()=>{if(document.hidden&&mode==="playing"){releasePointer();finish("released")}});
stageUI();soundUI();clearAttempt();tryStartSound();requestAnimationFrame(frame);
