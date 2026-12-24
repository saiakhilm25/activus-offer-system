import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import Login from './Login';
import SettingsModal, { type CtcConfig } from './SettingsModal';
import { downloadAppointmentPdf, downloadOfferPdf } from './pdfGenerator';
import './App.css';
import { fetchOffersFromSql, createOfferInSql, updateOfferStatusInSql } from './api';

type Role = 'HR_ADMIN' | 'MANAGEMENT' | 'EMPLOYEE';

interface Offer {
  id: string;
  offer_number: string;
  designation: string;
  department: string;
  location: string;
  ctc_total: number;
  original_joining_date: string;
  current_joining_date: string;
  validity_expires_at: string;
  status: string;
  joining_date_modified_count: number;
  management_remarks?: string;
  rejection_reason?: string;
  candidates?: {
    full_name: string;
    personal_email: string;
    contact_number: string;
  };
}

interface Holiday {
  holiday_date: string;
  holiday_name: string;
}

interface AuditLog {
  id: string;
  actor_role: string;
  action_description: string;
  created_at: string;
}

type ActiveModal =
  | { type: 'CHANGE_DATE'; offer: Offer }
  | { type: 'RETURN'; offer: Offer }
  | { type: 'REJECT'; offer: Offer }
  | { type: 'AUDIT'; offer: Offer }
  | null;
const ACTIVUS_HOLIDAYS_2026: Holiday[] = [
  { holiday_date: '2026-01-01', holiday_name: 'New Year' },
  { holiday_date: '2026-01-15', holiday_name: 'Makara Sankranti' },
  { holiday_date: '2026-01-26', holiday_name: 'Republic Day' },
  { holiday_date: '2026-03-19', holiday_name: 'Chandramana Ugadi' },
  { holiday_date: '2026-04-03', holiday_name: 'Good Friday' },
  { holiday_date: '2026-04-14', holiday_name: 'Dr. B R Ambedkar Jayanthi' },
  { holiday_date: '2026-05-01', holiday_name: 'May Day' },
  { holiday_date: '2026-05-28', holiday_name: 'Bakrid' },
  { holiday_date: '2026-06-26', holiday_name: 'Last day of Muharram' },
  { holiday_date: '2026-08-26', holiday_name: 'Eid-Milad / Thiru Onam' },
  { holiday_date: '2026-09-14', holiday_name: 'Ganesh Chaturthi' },
  { holiday_date: '2026-10-02', holiday_name: 'Gandhi Jayanthi' },
  { holiday_date: '2026-10-21', holiday_name: 'Vijayadashami' },
  { holiday_date: '2026-11-10', holiday_name: 'Balipadyami & Deepavali' },
  { holiday_date: '2026-12-25', holiday_name: 'Christmas' },
];
function generateAidbLetterNumber(
  
  existingOffers: Array<{ offer_number?: string; offerNumber?: string }>,
  year: number = new Date().getFullYear()
): string {
  const yy = String(year).slice(-2);
  const prefix = `AIDB-LN${yy}`;

  let maxSeq = 0;
  for (const offer of existingOffers) {
    const code = (offer.offer_number || offer.offerNumber || '').trim();
    if (code.startsWith(prefix)) {
      const seq = parseInt(code.slice(prefix.length), 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}
function formatOfferNumber(code?: string): string {
  if (!code) return '';
  const match = code.match(/^OL-(\d{4})-(\d+)$/);
  if (match) {
    const yy = match[1].slice(-2);
    const seq = match[2].slice(-3).padStart(3, '0');
    return `AIDB-LN${yy}${seq}`;
  }
  return code;
}
export default function App() {
  const [role, setRole] = useState<Role>('HR_ADMIN');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>(ACTIVUS_HOLIDAYS_2026);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOffer, setSelectedOffer] = useState<any | null>(null);
  const [session, setSession] = useState<any>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [ctcConfig, setCtcConfig] = useState<CtcConfig>({
    basicPct: 40,
    hraPct: 20,
    specialPct: 40,
    pfFixedMonthly: 1800,
  });

  useEffect(() => {
    function applyRoleFromSession(s: any) {
      const email = (s?.user?.email || '').toLowerCase();
      if (!email) return;
      if (email.startsWith('hr@') || email === 'rohanmhetre@activusdesignbuild.in') {
        setRole('HR_ADMIN');
      } else if (email.startsWith('ceo@') || email.startsWith('chro@') || email.startsWith('mgmt@')) {
        setRole('MANAGEMENT');
      } else {
        setRole('EMPLOYEE');
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      applyRoleFromSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      applyRoleFromSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    fetchOffersFromSql()
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setOffers(rows);
        }
      })
      .catch((err) => {
        console.error('Failed to load SQL offers:', err);
        setToast({ type: 'error', text: 'Could not reach local OfferSuite API (http://localhost:5000)' });
      });
  }, [session]);

  // Create offer form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('Bengaluru');
  const [ctc, setCtc] = useState('');
  const [employmentType, setEmploymentType] = useState<'Permanent' | 'Fixed Term Contract'>('Permanent');
  const [joiningDate, setJoiningDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // In-page modal state
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [modalDate, setModalDate] = useState('');
  const [modalReason, setModalReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [modalSaving, setModalSaving] = useState(false);

  // Audit history state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

async function loadData() {
    setLoading(true);
    setErrorMsg('');

    try {
      const sqlOffers = await fetchOffersFromSql();
      if (Array.isArray(sqlOffers)) {
        setOffers(sqlOffers);
      }
    } catch (err: any) {
      setErrorMsg('Could not reach local OfferSuite API (http://localhost:5000): ' + err.message);
    }

    // Keep holidays loading from Supabase if configured
    const holidaysRes = await supabase
      .from('company_holidays')
      .select('holiday_date, holiday_name');

if (!holidaysRes.error && holidaysRes.data && holidaysRes.data.length > 0) {
  const existingDates = new Set(ACTIVUS_HOLIDAYS_2026.map((h) => h.holiday_date));
  const extra = (holidaysRes.data as Holiday[]).filter(
    (h) => !existingDates.has(String(h.holiday_date).slice(0, 10))
  );
  setHolidays([...ACTIVUS_HOLIDAYS_2026, ...extra]);
}
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  
  async function openAuditModal(offer: Offer) {
    setActiveModal({ type: 'AUDIT', offer });
    setAuditLoading(true);
    setAuditLogs([]);
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, actor_role, action_description, created_at')
      .eq('offer_id', offer.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setAuditLogs(data as AuditLog[]);
    }
    setAuditLoading(false);
  }

  function closeModal() {
    setActiveModal(null);
    setModalDate('');
    setModalReason('');
    setModalError('');
    setModalSaving(false);
  }

async function handleCreateOffer(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const offerNumber = generateAidbLetterNumber(offers, 2027);
      const annualCtc = Number(ctc || 0);

      let basicMonthly = 0;
      let hraMonthly = 0;
      let suppMonthly = 0;
      let ltaMonthly = 0;
      let pfMonthly = 0;
      let gratuityMonthly = 0;

      if (employmentType === 'Permanent') {
        // Exact Activus "Perm Emp" formula from CTC Breakup.xlsx
        const basicAnnual = annualCtc * 0.5;
        const hraAnnual = basicAnnual * 0.5;
        const ltaAnnual = basicAnnual / 12;
        const pfAnnual = basicAnnual * 0.12;
        const gratuityAnnual = basicAnnual * 0.0481;
        const suppAnnual = Math.max(
          0,
          annualCtc - (basicAnnual + hraAnnual + ltaAnnual + pfAnnual + gratuityAnnual)
        );

        basicMonthly = Math.round(basicAnnual / 12);
        hraMonthly = Math.round(hraAnnual / 12);
        ltaMonthly = Math.round(ltaAnnual / 12);
        pfMonthly = Math.round(pfAnnual / 12);
        gratuityMonthly = Math.round(gratuityAnnual / 12);
        suppMonthly = Math.round(suppAnnual / 12);
      } else {
        // Exact Activus "FT - Contract Role" formula (Base Professional Fees)
        basicMonthly = Math.round(annualCtc / 12);
      }

      await createOfferInSql({
        offer_number: offerNumber,
        candidate_name: fullName,
        personal_email: email,
        mobile: phone || null,
        employment_type: employmentType,
        designation,
        department: department || 'DT',
        location: location || 'Corporate Office, Bengaluru',
        joining_date: joiningDate,
        basic_monthly: basicMonthly,
        hra_monthly: hraMonthly,
        supp_monthly: suppMonthly,
        lta_monthly: ltaMonthly,
        pf_monthly: pfMonthly,
        gratuity_monthly: gratuityMonthly,
        vctc_annual: 0,
        created_by: session?.user?.email || 'hr@activusdesignbuild.in',
      });

      setFullName('');
      setEmail('');
      setPhone('');
      setDesignation('');
      setDepartment('');
      setCtc('');
      setJoiningDate('');
      setShowForm(false);
      showToast('success', `Offer ${offerNumber} saved to SQL Server!`);
      loadData();
    } catch (err: any) {
      showToast('error', 'Could not create offer: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function updateOfferStatus(
    id: string,
    status: string,
    _auditNote: string,
    successText: string,
    extraFields: Record<string, string> = {}
  ) {
    try {
      await updateOfferStatusInSql(id, {
        status,
        updated_by: session?.user?.email || 'system',
        role: role || 'user',
        ...extraFields,
      });
      showToast('success', successText);
      loadData();
      return true;
    } catch (err: any) {
      showToast('error', 'Error updating offer: ' + err.message);
      return false;
    }
  }

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeModal || activeModal.type === 'AUDIT') return;
    setModalError('');

    if (activeModal.type === 'RETURN') {
      if (!modalReason.trim()) {
        setModalError('Please enter remarks for HR Admin.');
        return;
      }
      setModalSaving(true);
      const ok = await updateOfferStatus(
        activeModal.offer.id,
        'RETURNED_FOR_CORRECTION',
        `Returned for correction: ${modalReason.trim()}`,
        `${activeModal.offer.offer_number} returned to HR Admin for correction.`,
        { management_remarks: modalReason.trim() }
      );
      if (ok) closeModal();
      else setModalSaving(false);
      return;
    }

    if (activeModal.type === 'REJECT') {
      if (!modalReason.trim()) {
        setModalError('Please enter a reason for rejecting this offer.');
        return;
      }
      setModalSaving(true);
      const ok = await updateOfferStatus(
        activeModal.offer.id,
        'REJECTED',
        `Candidate rejected offer: ${modalReason.trim()}`,
        `${activeModal.offer.offer_number} marked as Rejected.`,
        { rejection_reason: modalReason.trim() }
      );
      if (ok) closeModal();
      else setModalSaving(false);
      return;
    }

if (activeModal.type === 'CHANGE_DATE') {
      const offer = activeModal.offer;
      if ((offer.joining_date_modified_count ?? 0) >= 1) {
        setModalError('Joining date can only be modified ONCE per offer.');
        return;
      }
      if (!modalDate) {
        setModalError('Please select a new joining date.');
        return;
      }

      const baseDateStr = offer.original_joining_date || offer.current_joining_date || (offer as any).joining_date;
      const origDate = new Date(baseDateStr + 'T00:00:00');
      const newDate = new Date(modalDate + 'T00:00:00');
      const diffDays = Math.round((newDate.getTime() - origDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        setModalError('New joining date must be after the original joining date.');
        return;
      }
      if (diffDays > 15) {
        setModalError(`${diffDays} days exceeds the 15-day maximum extension.`);
        return;
      }

      const dayOfWeek = newDate.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        setModalError('Joining date cannot fall on a Saturday or Sunday.');
        return;
      }

const matchedHoliday = holidays.find(
  (h) => String(h.holiday_date).slice(0, 10) === modalDate.slice(0, 10)
);
      if (matchedHoliday) {
        setModalError(`${modalDate} is a company holiday (${matchedHoliday.holiday_name}).`);
        return;
      }
      if (!modalReason.trim()) {
        setModalError('Please enter a reason for the joining date change.');
        return;
      }

      setModalSaving(true);
      const ok = await updateOfferStatus(
        offer.id,
        offer.status,
        `Joining date changed from ${baseDateStr} to ${modalDate} (${modalReason.trim()}).`,
        `Joining date updated to ${modalDate}.`,
        {
          joining_date: modalDate,
          joining_date_change_reason: modalReason.trim(),
        }
      );

      if (ok) {
        closeModal();
      } else {
        setModalError('Failed to save the new joining date. Check the backend terminal.');
        setModalSaving(false);
      }
      return;
    }
  }
  const total = offers.length;
  const pendingApproval = offers.filter((o) => o.status === 'PENDING_APPROVAL').length;
  const released = offers.filter((o) => o.status === 'RELEASED').length;
  const accepted = offers.filter((o) => o.status === 'ACCEPTED').length;
  const filteredOffers = offers.filter((o) => {
    if (role === 'MANAGEMENT' && o.status !== 'PENDING_APPROVAL') return false;
    if (role === 'EMPLOYEE' && !['RELEASED', 'ACCEPTED', 'REJECTED'].includes(o.status)) return false;
    if (role === 'HR_ADMIN' && statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      o.offer_number.toLowerCase().includes(q) ||
      (o.candidates?.full_name || '').toLowerCase().includes(q) ||
      (o.candidates?.personal_email || '').toLowerCase().includes(q) ||
      o.designation.toLowerCase().includes(q)
    );
  });

function handleExportCsv() {
  const headers = [
    'Offer #',
    'Candidate Name',
    'Email',
    'Contact Number',
    'Designation',
    'Department',
    'Location',
    'CTC (INR)',
    'Joining Date',
    'Status',
  ];

  const rows = filteredOffers.map((o) => [
    formatOfferNumber(o.offer_number),
    o.candidates?.full_name || '',
    o.candidates?.personal_email || '',
    o.candidates?.contact_number || '',
    o.designation || '',
    o.department || '',
    o.location || '',
    o.ctc_total ?? '',
    o.current_joining_date || '',
    o.status || '',
  ]);

  const escapeCsv = (cell: unknown) => {
    const str = String(cell ?? '').replace(/\r?\n/g, ' ').trim();
    return `"${str.replace(/"/g, '""')}"`;
  };

const csvContent =
  'sep=,\r\n' +
  [headers, ...rows]
    .map((r) => r.map(escapeCsv).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `activus_offers_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

  if (!session && !isDemoMode) {
    return <Login onDemoMode={() => setIsDemoMode(true)} />;
  }

  return (
    <div>
      <header className="topbar">
        <div className="header-brand">
  <img
    src="/logos/activus-logo-white.png"
    alt="Activus Logo"
    className="header-logo"
  />
</div>
        <div className="role-switcher">
          {!session ? (
            <>
              {(['HR_ADMIN', 'MANAGEMENT', 'EMPLOYEE'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`role-btn ${role === r ? 'active' : ''}`}
                  onClick={() => setRole(r)}
                >
                  {r.replace('_', ' ')}
                </button>
              ))}
            </>
          ) : (
            <span style={{ fontSize: 13, opacity: 0.9, marginRight: 8 }}>
              {session.user?.email} ({role.replace('_', ' ')})
            </span>
          )}
          {role === 'HR_ADMIN' && (
            <button
              type="button"
              className="role-btn"
              onClick={() => setShowSettings(true)}
              style={{ marginLeft: 8, background: 'rgba(255,255,255,0.2)' }}
            >
              Settings
            </button>
          )}
          <button
            type="button"
            className="role-btn"
            onClick={async () => {
              if (session) await supabase.auth.signOut();
              setIsDemoMode(false);
            }}
            style={{ marginLeft: 8, background: 'rgba(255,255,255,0.15)' }}
          >
            {session ? 'Sign Out' : 'Exit Demo'}
          </button>
        </div>
      </header>
      <main className="container">
        {toast && (
          <div className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'}`}>
            <span>{toast.text}</span>
            <button className="btn btn-outline" onClick={() => setToast(null)} style={{ padding: '2px 8px', marginRight: 0 }}>
              Dismiss
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="card" style={{ borderLeft: '4px solid #dc2626', color: '#991b1b' }}>
            <strong>Database Error:</strong> {errorMsg}
          </div>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <div className="label">Total Offers</div>
            <div className="value">{total}</div>
          </div>
          <div className="stat-card">
            <div className="label">Pending Approval</div>
            <div className="value">{pendingApproval}</div>
          </div>
          <div className="stat-card">
            <div className="label">Released</div>
            <div className="value">{released}</div>
          </div>
          <div className="stat-card">
            <div className="label">Accepted</div>
            <div className="value">{accepted}</div>
          </div>
        </div>

        {role === 'HR_ADMIN' && showForm && (
          <div className="card">
            <h2>Create Candidate & Offer (Routes to Management)</h2>
            <form
              onSubmit={handleCreateOffer}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 12,
              }}
            >
              <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required type="email" placeholder="Personal Email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Contact Number" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <input required type="number" placeholder="Annual CTC (INR)" value={ctc} onChange={(e) => setCtc(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as 'Permanent' | 'Fixed Term Contract')}
                style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
              >
                <option value="Permanent">Permanent Employee</option>
                <option value="Fixed Term Contract">Fixed Term Contract (FTC)</option>
              </select>
              <input required type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Generate & Submit'}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ marginBottom: 0 }}>
              {role === 'HR_ADMIN' && 'HR Admin — Offers Tracker'}
              {role === 'MANAGEMENT' && 'Management (CHRO / CEO) — Approval Queue'}
              {role === 'EMPLOYEE' && 'Employee Portal — My Offers'}
            </h2>
            {role === 'HR_ADMIN' && !showForm && (
              <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                + New Candidate & Offer
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <input
              type="text"
              placeholder="Search by offer #, name, email, or role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ flex: '1 1 240px', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
            />
            {role === 'HR_ADMIN' && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING_APPROVAL">Pending Approval</option>
                  <option value="RETURNED_FOR_CORRECTION">Returned for Correction</option>
                  <option value="APPROVED_READY_TO_RELEASE">Approved (Ready to Release)</option>
                  <option value="RELEASED">Released</option>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="REJECTED">Rejected</option>
                </select>
                <button className="btn btn-outline" onClick={handleExportCsv}>
                  Export CSV
                </button>
              </>
            )}
          </div>
          {loading ? (
            <p className="muted">Loading offers from Supabase...</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Offer #</th>
                  <th>Candidate</th>
                  <th>Role / Dept</th>
                  <th>CTC (INR)</th>
                  <th>Joining Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {offers
                  .filter((o) => {
                    if (role === 'MANAGEMENT') return (o.status || '').toUpperCase() === 'PENDING_APPROVAL';
                    if (role === 'EMPLOYEE') return ['RELEASED', 'ACCEPTED', 'REJECTED'].includes((o.status || '').toUpperCase());
                    return true;
                  })
                  .map((offer) => (
                    <tr key={offer.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedOffer(offer)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#0f6e7a',
                            fontWeight: 600,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                        >
                          {formatOfferNumber(offer.offer_number)}
                        </button>
                      </td>
                      <td>
                        <div>{offer.candidates?.full_name}</div>
                        <div className="muted">{offer.candidates?.personal_email}</div>
                      </td>
                      <td>
                        <div>{offer.designation}</div>
                        <div className="muted">{offer.department} • {offer.location}</div>
                      </td>
                      <td>₹{Number(offer.ctc_total).toLocaleString('en-IN')}</td>
                      <td>
                        <div>{offer.current_joining_date}</div>
                        {offer.joining_date_modified_count >= 1 && (
                          <div className="muted">Modified (1/1 used)</div>
                        )}
                      </td>
                      <td>
                        <span className={`badge badge-${offer.status}`}>
                          {offer.status.replace(/_/g, ' ')}
                        </span>
                        {offer.status === 'RETURNED_FOR_CORRECTION' && offer.management_remarks && (
                          <div className="remarks-note">Remarks: {offer.management_remarks}</div>
                        )}
                        {offer.status === 'REJECTED' && offer.rejection_reason && (
                          <div className="remarks-note">Reason: {offer.rejection_reason}</div>
                        )}
                      </td>
                      <td>
                        <button className="btn btn-outline" onClick={() => downloadOfferPdf(offer)}>
                          Offer PDF
                        </button>
                        {offer.status === 'ACCEPTED' && (
                          <button className="btn btn-primary" onClick={() => downloadAppointmentPdf(offer)}>
                            Appt. PDF
                          </button>
                        )}
                        {role === 'HR_ADMIN' && (
                          <button className="btn btn-outline" onClick={() => openAuditModal(offer)}>
                            History
                          </button>
                        )}
                        {role === 'HR_ADMIN' && offer.status?.toLowerCase() === 'draft' && (
                          <button
                            className="btn btn-primary"
                            onClick={() =>
                              updateOfferStatus(
                                offer.id,
                                'PENDING_APPROVAL',
                                'Submitted to Management for approval',
                                'Offer sent for CEO approval!'
                              )
                            }
                          >
                            Send for Approval
                          </button>
                        )}
                        {role === 'HR_ADMIN' && offer.status === 'RETURNED_FOR_CORRECTION' && (
                          <button
                            className="btn btn-primary"
                            onClick={() =>
                              updateOfferStatus(
                                offer.id,
                                'PENDING_APPROVAL',
                                'HR Admin addressed remarks and resubmitted to Management.',
                                `${formatOfferNumber(offer.offer_number)} resubmitted for Management approval.`
                              )
                            }
                          >
                            Resubmit
                          </button>
                        )}
                        {role === 'HR_ADMIN' && offer.status === 'APPROVED_READY_TO_RELEASE' && (
                          <button
                            className="btn btn-primary"
                            onClick={() =>
                              updateOfferStatus(
                                offer.id,
                                'RELEASED',
                                'Offer released to candidate.',
                                `${formatOfferNumber(offer.offer_number)} released to candidate.`
                              )
                            }
                          >
                            Release
                          </button>
                        )}
                        {role === 'MANAGEMENT' && offer.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              className="btn btn-primary"
                              onClick={() =>
                                updateOfferStatus(
                                  offer.id,
                                  'APPROVED_READY_TO_RELEASE',
                                  'Management approved offer.',
                                  `${formatOfferNumber(offer.offer_number)} approved and ready to release.`
                                )
                              }
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-danger"
                              onClick={() => {
                                setModalReason('');
                                setModalError('');
                                setActiveModal({ type: 'RETURN', offer });
                              }}
                            >
                              Return
                            </button>
                          </>
                        )}
                        {role === 'EMPLOYEE' && offer.status === 'RELEASED' && (
                          <>
                            <button
                              className="btn btn-primary"
                              onClick={() =>
                                updateOfferStatus(
                                  offer.id,
                                  'ACCEPTED',
                                  'Candidate accepted offer.',
                                  `Offer ${formatOfferNumber(offer.offer_number)} accepted! Appointment PDF is now available.`
                                )
                              }
                            >
                              Accept
                            </button>
                            <button
                              className="btn btn-danger"
                              onClick={() => {
                                setModalReason('');
                                setModalError('');
                                setActiveModal({ type: 'REJECT', offer });
                              }}
                            >
                              Reject
                            </button>
                            {(offer.joining_date_modified_count ?? 0) < 1 && !(offer as any).joining_date_change_reason && (
                              <button
                                className="btn btn-outline"
                                onClick={() => {
                                  setModalDate('');
                                  setModalReason('');
                                  setModalError('');
                                  setActiveModal({ type: 'CHANGE_DATE', offer });
                                }}
                              >
                                Change Date
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {activeModal && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            {activeModal.type === 'AUDIT' ? (
              <>
                <h3>Audit Trail — {activeModal.offer.offer_number}</h3>
                <p className="muted">{activeModal.offer.candidates?.full_name}</p>
                <div className="audit-list">
                  {auditLoading ? (
                    <p className="muted">Loading history...</p>
                  ) : auditLogs.length === 0 ? (
                    <p className="muted">No audit events recorded yet.</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="audit-item">
                        <div className="audit-meta">
                          <strong>{log.actor_role.replace(/_/g, ' ')}</strong>
                          <span>{new Date(log.created_at).toLocaleString('en-IN')}</span>
                        </div>
                        <div>{log.action_description}</div>
                      </div>
                    ))
                  )}
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-primary" onClick={closeModal}>
                    Close
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleModalSubmit}>
                {activeModal.type === 'CHANGE_DATE' && (
                  <>
                    <h3>Modify Joining Date</h3>
                    <p className="muted">
                      Offer <strong>{activeModal.offer.offer_number}</strong> • Current:{' '}
                      <strong>{activeModal.offer.original_joining_date}</strong>
                    </p>
                    <p className="muted" style={{ marginTop: 4 }}>
                      Rule: 1-time change only, max 15 days later, no weekends or company holidays.
                    </p>
                    <div className="field">
                      <label>New Joining Date</label>
                      <input type="date" value={modalDate} onChange={(e) => setModalDate(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Reason for Change</label>
                      <textarea placeholder="e.g., Notice period extension with current employer" value={modalReason} onChange={(e) => setModalReason(e.target.value)} />
                    </div>
                  </>
                )}

                {activeModal.type === 'RETURN' && (
                  <>
                    <h3>Return Offer for Correction</h3>
                    <p className="muted">
                      Offer <strong>{activeModal.offer.offer_number}</strong> will go back to HR Admin.
                    </p>
                    <div className="field">
                      <label>Remarks for HR Admin</label>
                      <textarea placeholder="Specify what needs to be corrected..." value={modalReason} onChange={(e) => setModalReason(e.target.value)} />
                    </div>
                  </>
                )}

                {activeModal.type === 'REJECT' && (
                  <>
                    <h3>Reject Offer</h3>
                    <p className="muted">
                      Offer <strong>{activeModal.offer.offer_number}</strong> — please share your reason.
                    </p>
                    <div className="field">
                      <label>Rejection Reason</label>
                      <textarea placeholder="Enter reason for declining..." value={modalReason} onChange={(e) => setModalReason(e.target.value)} />
                    </div>
                  </>
                )}

                {modalError && <div className="modal-error">{modalError}</div>}

                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={closeModal} disabled={modalSaving}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={activeModal.type === 'CHANGE_DATE' ? 'btn btn-primary' : 'btn btn-danger'}
                    disabled={modalSaving}
                  >
                    {modalSaving ? 'Saving...' : 'Confirm'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {selectedOffer && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedOffer(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: 16,
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              borderRadius: 10,
              maxWidth: 540,
              width: '100%',
              padding: 24,
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <h3 style={{ margin: 0, color: '#0f6e7a' }}>{selectedOffer.offer_number}</h3>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>
                  Status: <strong>{selectedOffer.status.replace(/_/g, ' ')}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOffer(null)}
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13, marginBottom: 18 }}>
              <div>
                <div style={{ color: '#64748b' }}>Candidate</div>
                <div style={{ fontWeight: 600 }}>{selectedOffer.candidates?.full_name || '-'}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Email</div>
                <div>{selectedOffer.candidates?.personal_email || '-'}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Contact</div>
                <div>{selectedOffer.candidates?.contact_number || '-'}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Designation</div>
                <div>{selectedOffer.designation}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Department</div>
                <div>{selectedOffer.department}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Location</div>
                <div>{selectedOffer.location}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Annual CTC</div>
                <div style={{ fontWeight: 600 }}>INR {Number(selectedOffer.ctc_total).toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div style={{ color: '#64748b' }}>Joining Date</div>
                <div>{selectedOffer.current_joining_date}</div>
              </div>
            </div>

            {selectedOffer.management_remarks && (
              <div style={{ background: '#fef3c7', padding: 10, borderRadius: 6, fontSize: 13, marginBottom: 16 }}>
                <strong>Management Remarks:</strong> {selectedOffer.management_remarks}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={() => setSelectedOffer(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {showSettings && (
        <SettingsModal
          holidays={holidays.map((h, i) => ({
            id: String(i),
            date: h.holiday_date,
            name: h.holiday_name,
          }))}
          setHolidays={(next) => {
            const updated = typeof next === 'function'
              ? next(holidays.map((h, i) => ({ id: String(i), date: h.holiday_date, name: h.holiday_name })))
              : next;
            setHolidays(updated.map((item) => ({
              holiday_date: item.date,
              holiday_name: item.name,
            })));
          }}
          ctcConfig={ctcConfig}
          setCtcConfig={setCtcConfig}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}