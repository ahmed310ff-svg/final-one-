import { json, GOVERNORATES, FREE_SHIPPING_OVER } from "../../lib/auth.js";
export async function onRequestGet({env}) {
  let settings={};try{const {results}=await env.DB.prepare("SELECT setting_key,setting_value FROM store_settings").all();for(const x of results||[])settings[x.setting_key]=x.setting_value}catch(_){}
  let rates=GOVERNORATES;try{if(settings.shipping_rates){const parsed=JSON.parse(settings.shipping_rates);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))rates={...GOVERNORATES,...parsed}}}catch(_){}
  return json({ok:true,turnstile_site_key:env.TURNSTILE_SITE_KEY||"",governorates:rates,free_over:Number(settings.free_shipping_over)||FREE_SHIPPING_OVER,delivery_min_days:Number(settings.delivery_min_days)||2,delivery_max_days:Number(settings.delivery_max_days)||5,whatsapp_number:settings.whatsapp_number||"",store_phone:settings.store_phone||"",policies:{shipping:settings.policy_shipping||"",exchange:settings.policy_exchange||"",privacy:settings.policy_privacy||"",terms:settings.policy_terms||""}},200,{"Cache-Control":"public, max-age=30, s-maxage=60, stale-while-revalidate=300"});
}
