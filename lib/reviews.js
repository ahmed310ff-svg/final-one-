export function reviewAggregateStatements(env, groupKeys) {
  const keys = [...new Set((groupKeys || []).filter(Boolean))];
  return keys.map(key => env.DB.prepare(`UPDATE products SET
    rating_avg=COALESCE((SELECT AVG(r.rating) FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.group_key=?),0),
    reviews_count=(SELECT COUNT(*) FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.group_key=?)
    WHERE group_key=?`).bind(key,key,key));
}

export async function refreshReviewGroups(env, groupKeys) {
  const statements = reviewAggregateStatements(env, groupKeys);
  if (statements.length) await env.DB.batch(statements);
}
