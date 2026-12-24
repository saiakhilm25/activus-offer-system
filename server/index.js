const path = require('path');
const crypto = require('crypto');
require('dotenv').config();
const nodemailer = require('nodemailer');

const mailer = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.office365.com',
  port: Number(process.env.SMTP_PORT || 587),
  secure: false, // true for 465, false for 587 with STARTTLS
  requireTLS: String(process.env.SMTP_STARTTLS).toLowerCase() === 'true',
  auth: {
    user: process.env.SENDER_EMAIL,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

// Temporary in-memory OTP store (email -> { code, expiresAt })
const otpStore = new Map();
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
// Send 6-digit login OTP via Office 365 SMTP
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }

const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 60 * 1000; // 60 seconds (change to 10 * 60 * 1000 if you prefer 10 min)
    otpStore.set(email, { code, expiresAt });
    await mailer.sendMail({
      from: `"Activus Digital Offer Letter Management System" <${process.env.SENDER_EMAIL}>`,
      to: email,
      subject: 'Your Verification Code – Activus Digital Offer Letter Management System',
      html: `
<!DOCTYPE html>
<html>
<body style="margin:0; padding:0; background-color:#525252; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#525252; padding:24px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; width:100%; background-color:#6b7280; border-radius:6px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.25);">
          
          <!-- Teal Header Banner -->
          <tr>
            <td align="center" style="background-color:#0f6e7a; padding:26px 20px;">
              <img src="https://activusdesignbuild.in/images/logos/activus-logo.svg" alt="Activus Industrial Design & Build Private Limited" width="260" style="display:block; max-width:100%; height:auto; border:0;" />
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 36px; color:#f1f5f9;">
              <h2 style="margin:0 0 22px 0; text-align:center; color:#4fd1c5; font-size:20px; font-weight:bold;">
                Verification Code &ndash; Activus Digital Offer Letter Management System
              </h2>

              <p style="margin:0 0 14px 0; font-size:14px; color:#f8fafc;">Hello,</p>
              <p style="margin:0 0 24px 0; font-size:14px; color:#f8fafc;">
                Please use the verification code below to complete your login:
              </p>

              <!-- OTP Highlight -->
              <div style="text-align:center; margin:20px 0 28px 0;">
                <span style="font-size:32px; font-weight:bold; letter-spacing:8px; color:#bfdbfe; display:inline-block;">
                  &#128274; ${code}
                </span>
              </div>

              <p style="margin:0 0 18px 0; font-size:13.5px; color:#e2e8f0;">
                This code is valid for 60 seconds.
              </p>

              <p style="margin:0 0 22px 0; font-size:13.5px; line-height:1.6; color:#e2e8f0;">
                If you did not request this code or encounter any issues, please contact our support team at
                <a href="mailto:dt@activusdesignbuild.in" style="color:#93c5fd; text-decoration:underline;">dt@activusdesignbuild.in</a>.
              </p>

              <p style="margin:0; font-size:13.5px; line-height:1.6; color:#f8fafc;">
                Thank you,<br />
                <strong>Activus Industrial Design &amp; Build Pvt. Ltd.</strong>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="border-top:1px solid #9ca3af; padding:14px 20px; font-size:11.5px; color:#cbd5e1;">
              &copy; 2026 Activus Industrial Design &amp; Build Pvt. Ltd. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    });

    res.json({ ok: true, message: `OTP sent to ${email}` });
  } catch (err) {
    console.error('SMTP send-otp error:', err);
    res.status(500).json({ error: 'Failed to send OTP email: ' + err.message });
  }
});

// Verify 6-digit OTP
app.post('/api/auth/verify-otp', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  const record = otpStore.get(email);

  if (!record) {
    return res.status(400).json({ error: 'No OTP requested for this email.' });
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ error: 'OTP expired. Please request a new one.' });
  }
  if (record.code !== code) {
    return res.status(400).json({ error: 'Invalid OTP code.' });
  }

  otpStore.delete(email);
  res.json({ ok: true, email });
});
app.listen(PORT, () => {
  console.log(`OfferSuite API running at http://localhost:${PORT}`);
});