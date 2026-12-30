// Reproducible synthetic A. Optical perturbations enter before the independent
// forward calculation. Neither truth geometry nor masks are in the run.
import {writeFile} from 'node:fs/promises'
import {simulate,workbenchDefaults} from '../src/model.mjs'
import {exportInputs} from '../src/controls.mjs'
import {clock} from '../src/timeline.mjs'
import {demoHeader} from './synthetic.mjs'
import {grid,channelData} from './compare.mjs'
import {unpack} from './protocol.mjs'
let state=92
const noise=()=>((state=(1664525*state+1013904223)>>>0)/2**32-.5)
const frames=[]
for(let i=0;i<6;i++){
 const pp=1767311998000000000n+BigInt(i)*500000000n
 const p={...workbenchDefaults,rp:1,resolved:1,ppX:8+2*i,ppY:4+i,x:24+5*i,seed:76+i*3}
 const actual={...p,ppX:p.ppX+4,ppY:p.ppY-4,x:p.x-18,err:4,seed:p.seed-4}
 const r=simulate(actual),c=clock(actual,r)
 for(const ppNs of [0,c.rp,c.mp,c.peak]){
  const g=grid(actual,r,ppNs),timeNs=String(pp+BigInt(Math.round(ppNs)))
  const measurements=['S1','S2','P1','P2','E1','E2','E3','E4'].map((id,j)=>{
   const m=channelData(g,id,j<2?240:160,j<2?156:104,'fixed-broad-quarter-v1')
   const [x,y,z]=g.pair.origin
   if(j<4)m.originUm=j<2?[-y,x,z-70]:[0,0,0]
   return {...m,timeNs,quality:'ok',data:m.data.map(v=>j<4?Math.min(255,Math.max(0,Math.round(v*.95+3+noise()*4))):+(v*(1+noise()*.01)).toFixed(5))}
  })
  frames.push({seq:frames.length,inputs:exportInputs(p),timeNs,ppNs,measurements,outputs:g.outputs,
    shot:{id:String(930100+i),ppTimeNs:String(pp),eventsNs:{rp:c.rp,mp:c.mp,peak:c.peak}}})
 }
}
const run={...demoHeader('stereo-90-gates'),clock:'UTC-synthetic',frames}
unpack(run)
await writeFile(new URL('../fixtures/stereo.json',import.meta.url),JSON.stringify(run)+'\n')
