import { json, GOVERNORATES, FREE_SHIPPING_OVER } from "../../lib/auth.js";

export async function onRequestGet() {
  return json({
    ok: true,
    governorates: GOVERNORATES,
    free_over: FREE_SHIPPING_OVER
  });
}
