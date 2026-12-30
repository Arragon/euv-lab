import {regress} from '../connect/regression.mjs'
self.onmessage=e=>{
 try{self.postMessage(regress(e.data))}
 catch(err){self.postMessage({error:err.message})}
}
