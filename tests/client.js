// Isolate the classic scripts just as two separate browser windows would.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

module.exports=function client(seed=1,root=path.join(__dirname,'..')){
  const listeners={},elements=new Map();
  function listen(type,fn){(listeners[type]??=[]).push(fn)}
  function element(){
    return {addEventListener:listen,style:{},classList:{add(){},remove(){},toggle(){}},append(){}};
  }
  const document={
    addEventListener:listen,createElement:element,querySelector:element,querySelectorAll:()=>[],
    getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)}
  };
  const ctx=vm.createContext({
    console,performance,document,innerWidth:1280,innerHeight:720,location:{hash:''},
    requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener:listen,
    cv:element(),marker:{position:{set(){}},material:{color:{set(){}}}},
    makeGuy:()=>({}),render(){},TN:56,th:[],time:0,last:0,acc:0,hitStop:0,shake:0,crowdJ:0,
    rand:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  });
  ctx.window=ctx;
  vm.runInContext('Math.random=rand',ctx);
  for(const name of ['physics','net','game']){
    const file=path.join(root,'js',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  }
  vm.runInContext('netClock=()=>{}; netAhead=()=>0; // exact state compare; the lag split is checked in online.js\n Object.assign(window,{P,C,S,NET,ball,keys,mouse,aim,DT})',ctx);
  ctx.run=code=>vm.runInContext(code,ctx);
  ctx.event=(name,props={})=>{
    for(const fn of listeners[name])fn({preventDefault(){},clientX:640,clientY:360,button:0,...props});
  };
  return ctx;
};
