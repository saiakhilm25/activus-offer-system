import React, { useState } from 'react';

export interface HolidayItem {
  id: string;
  date: string;
  name: string;
}

export interface CtcConfig {
  basicPct: number;
  hraPct: number;
  specialPct: number;
  pfFixedMonthly: number;
}

interface SettingsModalProps {
  initialTab?: 'holidays' | 'ctc';
  holidays: HolidayItem[];
  setHolidays: React.Dispatch<React.SetStateAction<HolidayItem[]>>;
  ctcConfig: CtcConfig;
  setCtcConfig: React.Dispatch<React.SetStateAction<CtcConfig>>;
  onClose: () => void;
}

export default function SettingsModal({
  holidays,
  setHolidays,
  ctcConfig,
  setCtcConfig,
  onClose,
  initialTab,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'HOLIDAYS' | 'CTC'>(
    initialTab === 'ctc' ? 'CTC' : 'HOLIDAYS'
  );
  const [newDate, setNewDate] = useState('');
  const [newName, setNewName] = useState('');

  const totalPct = ctcConfig.basicPct + ctcConfig.hraPct + ctcConfig.specialPct;

  function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate || !newName.trim()) return;
    setHolidays((prev) =>
      [...prev, { id: String(Date.now()), date: newDate, name: newName.trim() }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setNewDate('');
    setNewName('');
  }

  function handleDeleteHoliday(id: string) {
    setHolidays((prev) => prev.filter((h) => h.id !== id));
  }

  return (
    <div
      onClick={onClose}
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
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff',
          borderRadius: 10,
          maxWidth: 560,
          width: '100%',
          padding: 24,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
          maxHeight: '85vh',
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, color: '#0f6e7a' }}>HR Configuration</h3>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#64748b' }}
          >
            ×
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 18, borderBottom: '1px solid #e2e8f0', paddingBottom: 10 }}>
          <button
            type="button"
            onClick={() => setActiveTab('HOLIDAYS')}
            style={{
              padding: '6px 14px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
              background: activeTab === 'HOLIDAYS' ? '#0f6e7a' : '#f1f5f9',
              color: activeTab === 'HOLIDAYS' ? '#fff' : '#334155',
            }}
          >
            Company Holidays ({holidays.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CTC')}
            style={{
              padding: '6px 14px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 13,
              background: activeTab === 'CTC' ? '#0f6e7a' : '#f1f5f9',
              color: activeTab === 'CTC' ? '#fff' : '#334155',
            }}
          >
            CTC Breakup Rules
          </button>
        </div>

        {activeTab === 'HOLIDAYS' && (
          <div>
            <form onSubmit={handleAddHoliday} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <input
                type="text"
                required
                placeholder="Holiday name (e.g., Independence Day)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                }}
              />
              <button
                type="submit"
                style={{
                  background: '#0f6e7a',
                  color: '#fff',
                  border: 'none',
                  padding: '8px 14px',
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Add
              </button>
            </form>

            {holidays.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: 13 }}>No holidays added yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {holidays.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      background: '#f8fafc',
                      borderRadius: 6,
                      border: '1px solid #e2e8f0',
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <strong>{h.date}</strong> — {h.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHoliday(h.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc2626',
                        cursor: 'pointer',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'CTC' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13 }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Basic Salary (% of CTC)</label>
              <input
                type="number"
                value={ctcConfig.basicPct}
                onChange={(e) => setCtcConfig({ ...ctcConfig, basicPct: Number(e.target.value) })}
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>HRA (% of CTC)</label>
              <input
                type="number"
                value={ctcConfig.hraPct}
                onChange={(e) => setCtcConfig({ ...ctcConfig, hraPct: Number(e.target.value) })}
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Special Allowance (% of CTC)</label>
              <input
                type="number"
                value={ctcConfig.specialPct}
                onChange={(e) => setCtcConfig({ ...ctcConfig, specialPct: Number(e.target.value) })}
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Employer PF (Fixed INR / month)</label>
              <input
                type="number"
                value={ctcConfig.pfFixedMonthly}
                onChange={(e) => setCtcConfig({ ...ctcConfig, pfFixedMonthly: Number(e.target.value) })}
                style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 6, border: '1px solid #cbd5e1' }}
              />
            </div>

            <div
              style={{
                padding: 10,
                borderRadius: 6,
                background: totalPct === 100 ? '#dcfce7' : '#fee2e2',
                color: totalPct === 100 ? '#166534' : '#b91c1c',
                fontWeight: 600,
              }}
            >
              Total Percentage Allocation: {totalPct}% {totalPct === 100 ? '(Valid)' : '(Should equal 100%)'}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onClose}
            style={{ padding: '8px 16px', cursor: 'pointer' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}