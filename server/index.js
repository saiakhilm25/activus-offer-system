const crypto = require('crypto');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sql = require('mssql');

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  options: {
    encrypt: true,
    trustServerCertificate: true,
  },
};

let poolPromise = sql.connect(dbConfig)
  .then((pool) => {
    console.log('Connected to SQL Server:', process.env.DB_DATABASE);
    return pool;
  })
  .catch((err) => {
    console.error('Database connection failed:', err);
    process.exit(1);
  });

// Quick health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: process.env.DB_DATABASE });
});

// Get users (HR, CHRO, CEO)
app.get('/api/users', async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT * FROM dbo.users');
    res.json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Get all offers
app.get('/api/offers', async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query('SELECT * FROM dbo.offers ORDER BY created_at DESC');
    res.json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});
app.post('/api/offers', async (req, res) => {
  try {
    const b = req.body;
    const pool = await sql.connect(dbConfig);
    const id = crypto.randomUUID();
    const offerNumber = 'OL-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));

    const historyJson = JSON.stringify([
      {
        action: 'draft_saved',
        by: b.created_by || 'hr@activusdesignbuild.in',
        role: 'admin',
        at: new Date().toISOString(),
      },
    ]);

    const result = await pool
      .request()
      .input('id', sql.NVarChar, id)
      .input('offer_number', sql.NVarChar, offerNumber)
      .input('candidate_name', sql.NVarChar, b.candidate_name || b.full_name || '')
      .input('personal_email', sql.NVarChar, b.personal_email || b.email || '')
      .input('mobile', sql.NVarChar, b.mobile || '')
      .input('department', sql.NVarChar, b.department || '')
      .input('designation', sql.NVarChar, b.designation || '')
      .input('location', sql.NVarChar, b.location || 'Bengaluru')
      .input('vctc_annual', sql.Float, Number(b.ctc_annual || b.ctc_total || b.ctc || 0))
      .input('joining_date', sql.NVarChar, b.joining_date || b.proposed_doj || '')
      .input('status', sql.NVarChar, 'draft')
      .input('history', sql.NVarChar, historyJson)
      .query(`
        INSERT INTO dbo.offers (
          id, offer_number, candidate_name, personal_email, mobile,
          department, designation, location, vctc_annual, joining_date,
          status, history
        )
        OUTPUT INSERTED.*
        VALUES (
          @id, @offer_number, @candidate_name, @personal_email, @mobile,
          @department, @designation, @location, @vctc_annual, @joining_date,
          @status, @history
        )
      `);

    res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error('POST /api/offers error:', err);
    res.status(500).json({ error: err.message });
  }
});
app.patch('/api/offers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const b = req.body;
    const pool = await sql.connect(dbConfig);
    const currentRes = await pool
      .request()
      .input('id', sql.NVarChar, id)
      .query('SELECT status, history FROM dbo.offers WHERE id = @id');

    if (currentRes.recordset.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }

    let historyArr = [];
    try {
      historyArr = JSON.parse(currentRes.recordset[0].history || '[]');
      if (!Array.isArray(historyArr)) historyArr = [];
    } catch {
      historyArr = [];
    }

    const isDateChange = Boolean(b.joining_date_change_reason);

    historyArr.push({
      action: isDateChange
        ? 'joining_date_changed'
        : String(b.status || 'updated').toLowerCase(),
      by: b.updated_by || b.by || 'system',
      role: b.role || 'user',
      at: new Date().toISOString(),
    });

    const newStatus = b.status
      ? String(b.status).toLowerCase()
      : String(currentRes.recordset[0].status || '').toLowerCase();
      let appointmentNumber = null;
if (newStatus === 'accepted') {
  const apptRes = await pool
    .request()
    .input('id', sql.NVarChar, id)
    .query('SELECT appointment_number, offer_number FROM dbo.offers WHERE id = @id');
  const existing = apptRes.recordset[0];
  if (existing && !existing.appointment_number) {
    appointmentNumber = existing.offer_number
      ? existing.offer_number.replace(/^OL-/i, 'AL-')
      : `AL-2026-${String(Date.now()).slice(-4)}`;
  }
}

    const result = await pool
      .request()
      .input('id', sql.NVarChar, id)
      .input('status', sql.NVarChar, newStatus)
      .input('rejection_reason', sql.NVarChar, b.rejection_reason || null)
      .input('employee_rejection_reason', sql.NVarChar, b.employee_rejection_reason || null)
      .input('joining_date', sql.NVarChar, b.current_joining_date || b.joining_date || null)
      .input('joining_date_change_reason', sql.NVarChar, b.joining_date_change_reason || null)
      .input('history', sql.NVarChar(sql.MAX), JSON.stringify(historyArr))
      .input('appointment_number', sql.NVarChar, appointmentNumber)
      .query(`
        UPDATE dbo.offers
        SET
          status = @status,
          rejection_reason = COALESCE(@rejection_reason, rejection_reason),
          employee_rejection_reason = COALESCE(@employee_rejection_reason, employee_rejection_reason),
          joining_date = COALESCE(@joining_date, joining_date),
          joining_date_change_reason = COALESCE(@joining_date_change_reason, joining_date_change_reason),
          appointment_number = COALESCE(@appointment_number, appointment_number),
          history = @history,
          updated_at = GETDATE()
        OUTPUT INSERTED.*
        WHERE id = @id
        
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    res.json(result.recordset[0]);
  } catch (err) {
    console.error('PATCH /api/offers/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});
// Get departments & designations for dropdowns
app.get('/api/lookups', async (req, res) => {
  try {
    const pool = await poolPromise;
    const [departments, designations] = await Promise.all([
      pool.request().query('SELECT * FROM dbo.lookup_departments ORDER BY sort_order'),
      pool.request().query('SELECT * FROM dbo.designation_grades ORDER BY sort_order'),
    ]);
    res.json({
      departments: departments.recordset,
      designations: designations.recordset,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`OfferSuite API running at http://localhost:${PORT}`);
});