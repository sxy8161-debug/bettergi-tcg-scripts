"use strict";
const assert=require("node:assert/strict"),{load,board}=require("./runtime.cjs"),native=require("./fixtures/moon-countdown-native-20261017.json");
const clone=x=>JSON.parse(JSON.stringify(x));
function replay(data=native){
  let inputs=0;
  const {T,Host}=load("moonbloom"),h=new Host({}),b=clone(data.before),s=clone(data.after),
    a=clone(data.action),m=Object.assign(T.freshMemory(),clone(data.memory));
  h.memory=m;h.phase=h.phaseIn=()=>({phase:"board",turn:"user"});h.trace=()=>{};
  h.frame=fn=>fn({});h.diceIn=()=>({dice:s.dice});h.diceCountIn=()=>T.total(s.dice);
  h.clickAt=()=>{inputs++;};h.drag=async()=>{inputs++;};
  h.requireHandObservation=()=>{};h.removalEvidenceBeforeReset=async()=>null;h.observe=async()=>clone(s);
  h.boardReady=true;h.expectedDice=T.total(s.dice);h.handProvenance=b.hand;
  h.choiceReceipt=clone(s.choiceReceipt);
  h.consumptionReceipt={id:a.id,index:a.index,target:a.target,beforeKey:T.boardKey(b),inputSent:true,
    sourceInstanceIds:b.hand[a.index].instanceIds.slice(),cost:T.cardCost(b,a,m),
    sourceCountProof:{count:data.inputCheck.expected,stableReads:2,source:data.inputCheck.sources.at(-1)}};
  return {T,h,b,s,a,m,inputs:()=>inputs};
}
module.exports=async function(test){
  await test("Moonbloom completes the five-location Adventure choice from Issue #4",async()=>{
    const {T,Host}=load("moonbloom"),h=new Host({}),m=T.freshMemory();
    const names=["层岩巨渊","天蛇船","沉玉谷","自体自身之塔","千柱之殿"];
    const clicks=[];
    h.frame=read=>read({});
    h.ocr=()=>"挑选卡牌 请选择一张卡牌";
    h.ocrRows=()=>names.map((text,i)=>({text,x:365+i*280,y:783,w:72,h:20}));
    h.phase=()=>clicks.length===2?{phase:"board",turn:"user"}:h.choiceIn({});
    h.phaseIn=h.phase;
    h.nativeHandCountIn=()=>3;
    h.matches=()=>[{x:925,y:890,w:70,h:50}];
    h.clickAt=(x,y)=>clicks.push([x,y]);
    h.trace=()=>{};
    assert.equal(h.choiceIn({}).options[4].id,"pillars");
    await h.resolveChoice(board(T),m);
    assert.deepEqual(clicks,[[681,593],[960,915]]);
    assert.equal(m.adventureMap,"tonatiuh");
    assert.equal(h.choiceReceipt.kind,"adventure");
  });
  await test("Moonbloom plays Gleam from slot 6 with the middle dot read in slot01",async()=>{
    const {T,Host}=load("moonbloom"),h=new Host({}),m=T.freshMemory(),
      s=board(T,["seed","overgrow","gambler","transformer","lumen","gleam"]),
      a={type:"card",id:"gleam",index:5,target:null};
    s.hand[5].currentCost=0;
    const drags=[],titles=[];
    h.frame=fn=>fn({});h.phase=h.phaseIn=()=>({phase:"board",turn:"user"});
    h.ocr=()=>"月兆・满辉";h.numericAt=()=>"月兆・满辉";
    h.selectedCardCostIn=()=>0;h.ocrRows=()=>[{text:"事件牌"}];
    h.trace=(event,data)=>{if(event==="title-read")titles.push(data);};
    h.prepareHandInput=async()=>({count:6,stableReads:2,source:"native-badge"});
    h.handPoints=()=>[594,813,1035,1235,1436,1637];h.clickAt=h.moveTo=()=>{};
    h.drag=async(...points)=>drags.push(points);h.cardConfirm=async()=>{};
    await h.inputHand(a,s,m);
    assert.equal(titles[0].reads.length,1);
    assert.equal(drags.length,1);assert.equal(h.consumptionReceipt.inputSent,true);
  });
  await test("Moonbloom uses current support capacity for real and projected plays",()=>{
    const {T,Host}=load("moonbloom"),h=new Host({}),m=T.freshMemory(),
      s=board(T,["canopy"]),phase={phase:"board",turn:"user"};
    const action={type:"card",id:"canopy",index:0,target:null};
    s.hand[0].currentCost=0;
    let digit="1",digitReads=0;
    h.numericAt=()=>{digitReads++;return digit;};
    h.matches=(_f,asset)=>asset==="ailin/support-rim"?[{x:260}]:[];
    Object.assign(s,h.boardExtrasIn({},phase));
    assert.equal(s.supportCounts.count,4);
    assert.equal(T.cardLegal(s,action,m),false);
    digit=null;
    assert.ok(h.boardsMatch(s,{...s,...h.boardExtrasIn({},phase)},"execution",{type:"switch",target:1}));
    assert.equal(digitReads,0);
    h.matches=(_f,asset,region)=>asset==="ailin/support-rim"&&(region.rect[0]===248||region.rect[1]===585)?[{x:260}]:[];
    Object.assign(s,h.boardExtrasIn({},phase));
    assert.equal(s.supportCounts.count,3);
    assert.equal(T.cardLegal(s,action,m),false,"reserve a slot for bloom");
    m.bloomResolved=true;
    m.supports=["canopy","nre","fan"];
    h.onChoiceExit({kind:"adventure",id:"tonatiuh"},m);
    T.noteBoard(m,s);
    assert.equal(T.cardLegal(s,action,m),true);
    const two=board(T,["canopy","canopy"]);
    two.hand.forEach(card=>{card.currentCost=0;});
    Object.assign(two,h.boardExtrasIn({},phase));
    m.supports=["fan","nre"];
    const next=T.projectResources(two,m,action);
    assert.equal(T.cardLegal(next.state,action,next.memory),false,"the first projected support took the last slot");
    assert.equal(T.cardLegal(two,action,m),true);
    h.matches=(_f,asset,region)=>asset!=="ailin/support-rim"?[]:region.rect[0]===248&&region.rect[1]===585?
      [{x:250},{x:267}]:region.rect[1]===585?[{x:415}]:[];
    Object.assign(s,h.boardExtrasIn({},phase));
    m.supports=["fan","nre","canopy","tonatiuh"];
    assert.equal(T.availableSupportSlots(s,m),2,"two visibly vacant slots survive an ambiguous rim elsewhere");
  });
  await test("a source-bound Countdown redraw confirms with its known Research basic-die refund and commits once",async()=>{
    // Slot04,2026-10-26T16:48:33.063Z:7 dice pay3,4 convert to Omni,
    // Research returns one Hydro, and a new copy of Countdown3 is drawn.
    const {T}=load("moonbloom"),b=board(T,["seed","seed","seed","fan","lumen","countdown3","sashimi"]),
      a={type:"card",id:"countdown3",index:5,target:null};
    b.dice={Hydro:1,Electro:1,Dendro:4,Geo:1};
    b.hand=b.hand.map((h,index)=>({...h,currentCost:[5,4,5,2,1,3,0][index],costSource:"native-folded-cost-markers",instanceIds:[100+index],
      attachments:index===5?{source:"native",reduction:0,increase:0,empowered:false,noTuning:false,effectless:false}:h.attachments}));
    const s=clone(b);s.handRead="full";s.dice={Hydro:1,Omni:4};s.hand=board(T,["seed","seed","seed","fan","lumen","gleam","countdown3","meditation","research","sashimi"]).hand
      .map((h,index)=>({...h,currentCost:[5,4,5,2,1,0,2,1,0,0][index],instanceIds:[200+index]}));
    s.choiceReceipt={origin:T.actionKey(a)+"/"+T.boardKey(b),id:a.id,kind:"payment",exited:true};
    const data={before:b,after:s,action:a,memory:{researchRemaining:2,canopyPoints:[2,2],countdownStock:{countdown3:2}},
      inputCheck:{expected:7,sources:["native-badge"]}},f=replay(data);
    assert.equal(f.T.verify(f.a,f.b,f.s),false,"same-name count needs the existing paid-draw proof");
    const result=await f.h.confirm(f.a,f.b,f.m);assert.equal(result.confirmed,true);
    f.T.commit(f.m,f.a,f.b,result);assert.equal(f.m.researchRemaining,1);assert.equal(f.m.countdownStock.countdown3,1);
    assert.equal(f.inputs(),0,"confirmation must not resend the card");
    for(const [dice,remaining]of [[{Omni:4},2],[{Omni:4,Hydro:2},2],[{Omni:5},2],[{Omni:4,Hydro:1},null]]){
      const rejected=replay(data);rejected.s.dice=dice;rejected.m.researchRemaining=remaining;
      assert.equal(rejected.T.drawPaymentMatches(rejected.b,rejected.a,rejected.s,rejected.m,{aligned:3},false),false);
    }
  });
  await test("countdown proof rejects unrelated conversions, ambiguous refunds and unbound payment exits",async()=>{
    for(const mode of ["receipt","unexited","target","instance","badge","fee","no-conversion","refund","mixed-after","all-omni-before","transition","hp"]){
      const {T,h,b,s,a,m}=replay();h.confirmationSession={key:T.actionKey(a)+"/"+T.boardKey(b)};
      if(mode==="receipt")s.choiceReceipt.origin="other-action";
      if(mode==="unexited")s.choiceReceipt.exited=false;
      if(mode==="target")h.consumptionReceipt.target=0;
      if(mode==="instance")h.consumptionReceipt.sourceInstanceIds=[-1];
      if(mode==="badge")h.diceCountIn=()=>4;
      if(mode==="fee")h.consumptionReceipt.cost=null;
      if(mode==="no-conversion")s.dice={Hydro:3};
      if(mode==="refund")s.dice={Omni:4};
      if(mode==="mixed-after")s.dice={Omni:2,Hydro:1};
      if(mode==="all-omni-before"){
        b.dice={Omni:5};h.consumptionReceipt.beforeKey=T.boardKey(b);
        h.confirmationSession.key=T.actionKey(a)+"/"+T.boardKey(b);s.choiceReceipt.origin=h.confirmationSession.key;
      }
      if(mode==="transition")h.confirmationSession.transition=true;
      if(mode==="hp")s.characters[0].hp--;
      assert.equal(await h.provePaidDraw(a,b,s,m),false,mode);assert.equal(T.verify(a,b,s),false,mode);
    }
  });
};
