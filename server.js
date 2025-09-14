// server.js
require('dotenv').config({ override: true });
const path = require('path');
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

console.log('SMTP host:', process.env.SMTP_HOST);

const app = express();
const port = process.env.PORT || 3000;

// Parse JSON
app.use(express.json());

// CORS: allow all in dev; restrict in prod via ALLOWED_ORIGIN
const allowed = process.env.ALLOWED_ORIGIN
  ? process.env.ALLOWED_ORIGIN.split(',').map(s => s.trim())
  : true;
app.use(cors({ origin: allowed }));

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));

// Helpers
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
const sanitize = (s = '') => String(s).trim();

// Nodemailer transport
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

transporter.verify((error, success) => {
  if (error) console.error('Transporter verification error:', error);
  else console.log('SMTP ready:', success);
});

// API: send email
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
    const FROM = process.env.FROM_EMAIL;  
    const TO   = process.env.CONTACT_TO || FROM;
    const mailOptions = {
      from: `"Portfolio Contact" <${FROM}>`,
      to: TO,
      replyTo: `"${name}" <${email}>`,
      subject: `Portfolio message from ${name} — ${Date.now()}`,
      text: `Name: ${name}\nEmail: ${email}\nMessage:\n${message}`,
      html: `<p><strong>Name:</strong> ${name}</p>
             <p><strong>Email:</strong> ${email}</p>
             <p><strong>Message:</strong><br/>${message.replace(/\n/g, '<br/>')}</p>`
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Message sent:', info.messageId);
    res.status(200).json({ success: true, message: 'Email sent successfully!' });
  } catch (error) {
    console.error('Error sending email:', error);
    res.status(500).json({ error: 'Failed to send email.' });
  }
});

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// Fallback (optional)
app.use((req, res, next) => {
  // Only handle unmatched GET requests as SPA fallback
  if (req.method === 'GET') {
    return res.sendFile(require('path').join(__dirname, 'public', 'index.html'));
  }
  next();
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
