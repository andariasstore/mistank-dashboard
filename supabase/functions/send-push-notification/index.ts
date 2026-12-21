import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method!=="POST") return reply({error:"Method not allowed"},405);
 const secret=Deno.env.get("PUSH_WEBHOOK_SECRET");
 if(!secret || req.headers.get("x-push-webhook-secret")!==secret) return reply({error:"Unauthorized"},401);
 try {
  const event=await req.json();
  if(event.type!=="UPDATE" || event.schema!=="public" || event.table!=="lakamistank" || typeof event.record?.bur!=="string" || !event.old_record || !("colly" in event.old_record) || !("colly" in event.record) || ![null,""].includes(event.old_record.colly) || event.record.colly===null || event.record.colly==="") return reply({ignored:true});
  const bur=event.record.bur;
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!,Deno.env.get("VAPID_PUBLIC_KEY")!,Deno.env.get("VAPID_PRIVATE_KEY")!);
  const {data:subs,error}=await db.from("mistank_push_subscriptions").select("id,endpoint,p256dh,auth").eq("is_active",true);
  if(error) throw error;
  let sent=0,failed=0;
  for(const sub of subs ?? []){
   const {error:claim}=await db.from("mistank_push_deliveries").insert({subscription_id:sub.id,bur});
   if(claim){if(claim.code!=="23505") failed++; continue;}
   try {
    await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},JSON.stringify({record_id:bur,body:"BUR: "+bur}));
    sent++;
   } catch(e) {
    const status=(e as {statusCode?:number}).statusCode;
    if(status===404 || status===410) await db.from("mistank_push_subscriptions").update({is_active:false,updated_at:new Date().toISOString()}).eq("id",sub.id);
    failed++;
   }
  }
  return reply({sent,failed});
 } catch {return reply({error:"Push processing failed"},500);}
});
