// server.js
require('dotenv').config({ override: true });
const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;

// ---------- Middleware ----------
app.use(express.json());

// CORS: allow all if ALLOWED_ORIGIN not set; otherwise accept a comma-list
const allowed = process.env.ALLOWED_ORIGIN
  ? process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim())
  : true;
app.use(cors({ origin: allowed }));

// Serve the static frontend from /public
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Helpers ----------
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
const sanitize = (s = '') => String(s).trim();

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escapeAttr = escapeHtml;

// ---------- Mail Transport ----------
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,                  // e.g. smtp.sendgrid.net
  port: Number(process.env.SMTP_PORT || 587),   // 587 for STARTTLS
  secure: false,                                // STARTTLS
  auth: {
    user: process.env.SMTP_USER,                // 'apikey' for SendGrid
    pass: process.env.SMTP_PASS,                // your SendGrid API key
  },
});

transporter.verify((error, success) => {
  if (error) console.error('Transporter verification error:', error);
  else console.log('SMTP ready:', success);
});

// ---------- Routes ----------
app.post('/send-email', async (req, res) => {
  let { name, email, message } = req.body || {};
  name = sanitize(name);
  email = sanitize(email);
  message = sanitize(message);

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (!isEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (message.length > 5000) {
    return res.status(400).json({ error: 'Message is too long.' });
  }

  try {
    const FROM = process.env.FROM_EMAIL;                 // must be a verified sender
    const TO   = process.env.CONTACT_TO || FROM;         // your inbox

    const mailOptions = {
      from: `"Portfolio Contact" <${FROM}>`,
      to: TO,
      replyTo: `"${name}" <${email}>`,
      subject: `New portfolio message: ${name}`,          // ← no timestamp
      text: `Name: ${name}\nEmail: ${email}\nMessage:\n${message}`, // plain-text fallback
      html: `
        <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111">
          <h2 style="margin:0 0 12px">New portfolio message</h2>
          <p style="margin:0 0 16px">You’ve received a new message from your website:</p>

          <table role="presentation" cellspacing="0" cellpadding="8" style="width:100%;max-width:560px;border-collapse:collapse;background:#f8f9fb;border:1px solid #eceff3">
            <tr>
              <td style="width:120px;font-weight:600;border-bottom:1px solid #eceff3">Name</td>
              <td style="border-bottom:1px solid #eceff3">${escapeHtml(name)}</td>
            </tr>
            <tr>
              <td style="font-weight:600;border-bottom:1px solid #eceff3">Email</td>
              <td style="border-bottom:1px solid #eceff3"><a href="mailto:${escapeAttr(email)}">${escapeHtml(email)}</a></td>
            </tr>
            <tr>
              <td style="font-weight:600;vertical-align:top">Message</td>
              <td>${escapeHtml(message).replace(/\n/g, '<br>')}</td>
            </tr>
          </table>

          <p style="margin:16px 0 0;color:#555;font-size:12px">Sent from Ndabenhle Sithole — Portfolio</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Message sent:', info.messageId);
    res.status(200).json({ success: true, message: 'Email sent successfully!' });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ error: 'Failed to send email.' });
  }
});

// Simple health check for uptime monitors
app.get('/health', (_req, res) => res.json({ ok: true }));

// SPA fallback: serve index.html for unmatched GETs
app.use((req, res, next) => {
  if (req.method === 'GET') {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  next();
});

// ---------- Start ----------
app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
