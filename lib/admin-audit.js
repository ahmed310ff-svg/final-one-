export async function logAdmin(env, data, action, entityType, entityId, details = "") {
  try {
    await env.DB.prepare(
      "INSERT INTO admin_activity(admin_id,action,entity_type,entity_id,details,created_at) VALUES(?,?,?,?,?,?)"
    ).bind(String(data?.admin?.id || "admin"), String(action).slice(0,80), String(entityType).slice(0,40), String(entityId ?? "").slice(0,80), typeof details === "string" ? details.slice(0,1000) : JSON.stringify(details).slice(0,1000), Date.now()).run();
  } catch (e) { console.error("Admin audit log failed", e); }
}
