import {MongoClient} from "mongodb";
import {randomBytes,timingSafeEqual} from "node:crypto";
import {digest,verifier,lifetime} from "./auth.js";
import {defaultLayout,validLayout} from "../src/layouts/registry.js";

const minute=60000;
function publication(row){
  if(!validLayout(row?.layout) || !Number.isSafeInteger(row.revision) || row.revision<1)
    throw Error("Layout unavailable");
  return {layout:row.layout,revision:row.revision,updated:row.updated};
}

export function mongoStore(db){
  const layouts=db.collection("layouts"), admins=db.collection("layout_admins");
  const sessions=db.collection("layout_sessions");
  const current=async()=>publication(await layouts.findOne({_id:"home"}));
  async function publish({layout,revision,operation}){
    if(!validLayout(layout)) throw Error("Invalid layout");
    // Compare-and-set and record the retry ID in the same atomic write.
    const result=await layouts.findOneAndUpdate({_id:"home",revision,layout:{$ne:layout}},
      {$set:{layout,operation,updated:Date.now()},$inc:{revision:1}},{returnDocument:"after"});
    if(result) return {current:publication(result)};
    const row=await layouts.findOne({_id:"home"});
    const active=publication(row);
    const retry=active.revision===revision+1 && row.operation===operation;
    return {current:active,conflict:active.layout!==layout || !(retry || active.revision===revision)};
  }
  const admin={_id:"administrator"};
  const available=async()=>!!await admins.findOne(admin,{projection:{_id:1}});
  async function replace(password){
    if(!password.trim() || password.length<14 || password.length>256) throw Error("Invalid password");
    const salt=randomBytes(32),hash=await verifier(password,salt);
    await admins.replaceOne(admin,{...admin,salt:salt.toString("base64"),verifier:hash.toString("base64"),attempts:[]},{upsert:true});
    // Sessions are bound to the credential generation; rotation invalidates them immediately.
  }
  const revoke=token=>sessions.deleteOne({_id:digest(token)});
  async function login(password,previous){
    const now=Date.now();
    const record=await admins.findOneAndUpdate({...admin,$or:[
      {"attempts.4":{$exists:false}},{"attempts.4":{$lte:now-minute}}
    ]},{$push:{attempts:{$each:[now],$position:0,$slice:5}}});
    if(!record) return {status:429};
    const hash=await verifier(password,Buffer.from(record.salt,"base64"));
    if(!timingSafeEqual(hash,Buffer.from(record.verifier,"base64"))) return {status:401};
    const result=await admins.updateOne({...admin,salt:record.salt},{$set:{attempts:[]}});
    if(!result.matchedCount) return {status:401};
    if(previous) await revoke(previous);
    const token=randomBytes(32).toString("base64url");
    await sessions.insertOne({_id:digest(token),generation:record.salt,created:now,expires:new Date(now+30*minute)});
    return {status:200,token};
  }
  async function session(token){
    if(!token) return null;
    const now=Date.now();
    const row=await sessions.findOneAndUpdate({_id:digest(token),expires:{$gt:new Date(now)},created:{$gt:now-lifetime}},
      {$set:{expires:new Date(now+30*minute)}});
    if(!row || !await admins.findOne({...admin,salt:row.generation},{projection:{_id:1}})) return null;
    return {csrf:digest("layout-csrf:"+token),expires:Math.min(row.created+lifetime,now+30*minute)};
  }
  return {current,publish,auth:{available,replace,login,session,revoke}};
}

export async function connectMongo(){
  const uri=process.env.MONGODB_URI;
  if(!uri) throw Error("Missing MONGODB_URI");
  const client=new MongoClient(uri,{serverSelectionTimeoutMS:5000,timeoutMS:8000,tls:true});
  try {
    await client.connect();
    const db=client.db(process.env.MONGODB_DB || "legendary_labs");
    await db.collection("layouts").updateOne({_id:"home"},
      {$setOnInsert:{layout:defaultLayout,revision:1,updated:Date.now()}},{upsert:true});
    await db.collection("layout_sessions").createIndex({expires:1},{expireAfterSeconds:0});
    const store=mongoStore(db);
    await store.current();
    return {...store,close:()=>client.close()};
  } catch(error) {
    await client.close();
    throw error;
  }
}
