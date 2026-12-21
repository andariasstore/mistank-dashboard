import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, apikey, content-type", "Access-Control-Allow-Methods":"GET, POST, DELETE, OPTIONS"};
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json"}});
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function hash(s:string) { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join(""); }
Deno.serve(async req=>{
 if(req.method==="OPTIONS") return new Response(null,{headers:cors});
 if(req.method==="GET") return reply({publicKey:Deno.env.get("VAPID_PUBLIC_KEY") || null});
 if(!["POST","DELETE"].includes(req.method)) return reply({error:"Method not allowed"},405);
 try {
  const {subscription, deviceToken}=await req.json();
  if(typeof deviceToken!=="string" || !/^[a-f0-9]{64}$/.test(deviceToken)) return reply({error:"Invalid device token"},400);
  const endpoint=subscription?.endpoint;
  if(typeof endpoint!=="string" || endpoint.length>2048) return reply({error:"Invalid endpoint"},400);
  const url=new URL(endpoint);
  if(url.protocol!=="https:" || url.username || url.password || url.port || !["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com","notify.windows.com"].some(host=>url.hostname===host || url.hostname.endsWith("."+host))) return reply({error:"Unsupported push service"},400);
  const tokenHash=await hash(deviceToken);
  if(req.method==="DELETE"){
   const {error}=await db.from("mistank_push_subscriptions").update({is_active:false,updated_at:new Date().toISOString()}).eq("endpoint",endpoint).eq("device_token_hash",tokenHash);
   if(error) throw error;
   return reply({ok:true});
  }
  const p256dh=subscription?.keys?.p256dh, auth=subscription?.keys?.auth;
  if(typeof p256dh!=="string" || typeof auth!=="string" || p256dh.length>256 || auth.length>128 || !p256dh || !auth) return reply({error:"Invalid keys"},400);
  const {data:existing,error:lookup}=await db.from("mistank_push_subscriptions").select("id,device_token_hash").eq("endpoint",endpoint).maybeSingle();
  if(lookup) throw lookup;
  if(existing && existing.device_token_hash!==tokenHash) return reply({error:"Subscription already registered"},409);
  if(existing) {
   const {error}=await db.from("mistank_push_subscriptions").update({p256dh,auth,is_active:true,updated_at:new Date().toISOString()}).eq("id",existing.id).eq("device_token_hash",tokenHash);
   if(error) throw error;
  } else {
   const {error}=await db.from("mistank_push_subscriptions").insert({endpoint,p256dh,auth,device_token_hash:tokenHash});
   if(error) throw error;
  }
  return reply({ok:true});
 } catch { return reply({error:"Subscription operation failed"},500); }
});
