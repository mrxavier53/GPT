import {createApp} from "./app.js";
import {connectMongo} from "./mongo.js";
import {once} from "node:events";

// Serve behind a TLS reverse proxy preserving the public Host header.
let store;
try {
  const url=new URL(process.env.PUBLIC_ORIGIN);
  const port=Number(process.env.PORT || 4174);
  if(url.protocol!=="https:" || url.href!==url.origin+"/" ||
     !Number.isInteger(port) || port<1 || port>65535) throw Error("Invalid configuration");
  store=await connectMongo();
  if(!await store.auth.available()){
    console.error("Run npm run admin:setup:online before starting the online server.");
    throw Error("Administrator missing");
  }
  const app=createApp(store,{origin:url.origin});
  app.listen(port,process.env.HOST || "127.0.0.1");
  await once(app,"listening");
  console.log(`Legendary Labs: ${url.origin} · MongoDB connected`);
  const stop=()=>app.close(()=>store.close());
  process.once("SIGINT",stop);
  process.once("SIGTERM",stop);
} catch {
  // Driver errors can contain sensitive connection details.
  console.error("Online startup failed. Check PUBLIC_ORIGIN, port, MongoDB access and administrator setup.");
  await store?.close();
  process.exitCode=1;
}
