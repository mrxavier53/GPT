import {randomBytes, timingSafeEqual} from "node:crypto";
import {writeFileSync,rmSync} from "node:fs";

// Only the loopback launcher enables this. Possession of the local file
// proves access to the project directory; HTTP never serves the code.
export function firstRun(file) {
  let code;
  return {
    prepare(){
      if(code) return;
      const value=randomBytes(18).toString("base64url");
      writeFileSync(file,value+"\n",{mode:0o600});
      code=Buffer.from(value);
    },
    accepts(value){
      if(!code || typeof value!=="string") return false;
      const bytes=Buffer.from(value.trim());
      return bytes.length===code.length && timingSafeEqual(code,bytes);
    },
    finish(){
      code=null;
      rmSync(file,{force:true});
    }
  };
}
