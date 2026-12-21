const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export async function fetchOffersFromSql() {
  const res = await fetch(`${API_BASE}/api/offers`);
  if (!res.ok) throw new Error('Failed to fetch offers');
  const rows = await res.json();

  return rows.map((row: any) => {
    const monthlySum =
      Number(row.basic_monthly || 0) +
      Number(row.hra_monthly || 0) +
      Number(row.supp_monthly || 0) +
      Number(row.lta_monthly || 0) +
      Number(row.pf_monthly || 0) +
      Number(row.gratuity_monthly || 0);

    const annualCtc = monthlySum * 12 + Number(row.vctc_annual || 0);
    return {
      ...row,
      candidates: {
        full_name: row.candidate_name || '—',
        email: row.personal_email || row.work_email || '—',
        personal_email: row.personal_email || row.work_email || '—',
      },
      proposed_doj: row.joining_date || '—',
      joining_date: row.joining_date || '—',
      current_joining_date: row.joining_date || '—',
      ctc_annual: annualCtc,
      ctc_total: annualCtc,
      status: String(row.status || 'draft').toUpperCase(),
    };
});
}

export async function createOfferInSql(payload: Record<string, any>) {
  const res = await fetch('http://localhost:5000/api/offers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create offer');
  }
  return res.json();
  
}
export async function updateOfferStatusInSql(
  id: string,
  payload: Record<string, any>
) {
  const res = await fetch(`http://localhost:5000/api/offers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update offer status');
  }
  return res.json();
}