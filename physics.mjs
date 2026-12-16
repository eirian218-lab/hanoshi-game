export const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const HOLD_SECONDS=3;
// Each switch has its own spring feel, travel and visual body.
export const SWITCHES=[
 {id:"standard",name:"標準スイッチ",feel:"素直なバネ",shape:"rocker",tolerance:.083,strength:1,drift:.025,snap:.82,stiffness:110,travel:1,angle:16},
 {id:"wide",name:"新築のおうちのスイッチ",feel:"軽く押せる幅広タイプ",shape:"rocker",tolerance:.074,strength:.96,drift:.033,snap:.81,stiffness:122,travel:.98,angle:13},
 {id:"grandma",name:"おばあちゃんちのスイッチ",feel:"昔ながらの小さなレバー。バネにクセあり",shape:"toggle",tolerance:.064,strength:.91,drift:.042,snap:.79,stiffness:87,travel:1.12,angle:51},
 {id:"hall",name:"階段の細長スイッチ",feel:"少しの動きで反応する細長タイプ",shape:"rocker",tolerance:.058,strength:.94,drift:.045,snap:.77,stiffness:128,travel:.92,angle:18},
 {id:"bath",name:"お風呂場の防水スイッチ",feel:"柔らかいカバーと重いバネ",shape:"rocker",tolerance:.054,strength:.86,drift:.047,snap:.78,stiffness:82,travel:1.15,angle:14},
 {id:"metal",name:"工場の金属スイッチ",feel:"硬い金属レバー。切り替わりが速い",shape:"toggle",tolerance:.050,strength:.95,drift:.052,snap:.75,stiffness:142,travel:1,angle:54},
 {id:"hotel",name:"ホテルの黒いスイッチ",feel:"滑らかだけど中央が狭い",shape:"rocker",tolerance:.047,strength:.96,drift:.054,snap:.75,stiffness:120,travel:.98,angle:12},
 {id:"red",name:"昭和の赤いスイッチ",feel:"小さな赤いシーソー",shape:"rocker",tolerance:.044,strength:.93,drift:.056,snap:.74,stiffness:135,travel:.94,angle:20},
 {id:"lab",name:"研究室の精密スイッチ",feel:"細かい微調整が試される",shape:"toggle",tolerance:.041,strength:.89,drift:.057,snap:.735,stiffness:125,travel:1.08,angle:55},
 {id:"master",name:"職人の特注スイッチ",feel:"わずかな揺れを読み取ろう",shape:"rocker",tolerance:.038,strength:.91,drift:.06,snap:.73,stiffness:135,travel:1.06,angle:16}
];
export function stageSettings(level){
 const i=Math.max(0,Math.floor(level)-1);
 const item=SWITCHES[Math.min(i,SWITCHES.length-1)];
 const extra=Math.max(0,i-SWITCHES.length+1);
 return {...item,tolerance:Math.max(.032,item.tolerance-extra*.0008),drift:Math.min(.065,item.drift+extra*.0006)};
}
export function initial(){return {position:0,velocity:0,hold:0,elapsed:0}}
export function advance(s,dt,input,grip,level){
 const cfg=stageSettings(level);dt=clamp(dt,0,.036);
 // Static pressure alone no longer guarantees a clear; the slow spring sway
 // is visible on the meter and can be countered with small movements.
 const elapsed=s.elapsed+dt;
 const drift=grip?cfg.drift*(Math.sin(elapsed*1.74+level)*.80+Math.sin(elapsed*3.35+level*.31)*.20):0;
 const target=grip?clamp(input*cfg.strength+drift,0,1):0;
 const damp=2*Math.sqrt(cfg.stiffness)*.92;
 const velocity=s.velocity+(cfg.stiffness*(target-s.position)-damp*s.velocity)*dt;
 const position=clamp(s.position+velocity*dt,0,1);
 const inZone=grip&&Math.abs(position-.5)<=cfg.tolerance;
 const hold=inZone?Math.min(HOLD_SECONDS,s.hold+dt):0;
 return {position,velocity,hold,elapsed,inZone,snapped:grip&&position>=cfg.snap,success:hold>=HOLD_SECONDS};
}
