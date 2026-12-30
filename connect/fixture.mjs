import {demoHeader,virtualFrame} from './synthetic.mjs'
import {writeFile} from 'node:fs/promises'
const t=1767225600123456789n
const frames=Array.from({length:12},(_,seq)=>virtualFrame(seq,String(t+500000000n*BigInt(seq))))
await writeFile(new URL('../fixtures/lab-run.json',import.meta.url),JSON.stringify({...demoHeader('fixture-84-12'),clock:'UTC-synthetic',frames})+'\n')
const start=BigInt(Date.UTC(2026,0,1,23,59,55))*1000000n
const stream=Array.from({length:24},(_,i)=>virtualFrame(i,String(start+500000000n*BigInt(i)+123n),undefined,i<4?i*500:i<8?1840+(i-4)*40:2000+(i-8)*3))
await writeFile(new URL('../fixtures/midnight.json',import.meta.url),JSON.stringify({...demoHeader('midnight-84-24'),clock:'UTC-synthetic',frames:stream})+'\n')
// A PP-origin timestamp belongs to the whole shot; seq numbers address samples.
const shots=[]
for(let i=0;i<3;i++){
 const pp=start+BigInt(i)*500000000n+123n
 const gates=[0,1840,2000,2021,2030]
 for(const gate of gates){
  const f=virtualFrame(i,String(pp+BigInt(gate)),undefined,gate)
  // Deliberately leave the EUV peak unreported on shot 2.
  if(i===1)delete f.shot.eventsNs.euv
  shots.push({...f,seq:shots.length})
 }
}
await writeFile(new URL('../fixtures/shots.json',import.meta.url),JSON.stringify({...demoHeader('shots-84-three'),clock:'UTC-synthetic',frames:shots})+'\n')
