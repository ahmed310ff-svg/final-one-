/* Policies: GET /api/shipping -> policies.{shipping,exchange,privacy,terms} */
fetch('/api/shipping', { cache: 'no-store' })
  .then(r => r.json())
  .then(d => {
    if (!d || !d.ok) return;
    const p = d.policies || {};
    [['shipping', 'policyShippingText'], ['exchange', 'policyExchangeText'], ['privacy', 'policyPrivacyText'], ['terms', 'policyTermsText']]
      .forEach(([k, id]) => {
        const el = document.getElementById(id);
        if (el && p[k]) el.textContent = p[k];
      });
  })
  .catch(() => {});
