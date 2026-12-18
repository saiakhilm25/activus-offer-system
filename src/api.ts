const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export async function fetchOffersFromSql() {
  const res = await fetch(`${API_URL}/api/offers`);
  if (!res.ok) throw new Error('Failed to load offers from SQL Server');
  return res.json();
}

export async function fetchLookupsFromSql() {
  const res = await fetch(`${API_URL}/api/lookups`);
  if (!res.ok) throw new Error('Failed to load lookups from SQL Server');
  return res.json();
}

export async function fetchUsersFromSql() {
  const res = await fetch(`${API_URL}/api/users`);
  if (!res.ok) throw new Error('Failed to load users from SQL Server');
  return res.json();
}