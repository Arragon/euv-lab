import {installCalibration} from '../src/calibration.mjs'
import {regress} from '../connect/regression.mjs'
self.onmessage=e=>{
 try{installCalibration(e.data.calibration);self.postMessage(regress(e.data))}
 catch(err){self.postMessage({error:err.message})}
}
