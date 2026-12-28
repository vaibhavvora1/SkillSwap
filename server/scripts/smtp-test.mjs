import 'dotenv/config';
import nodemailer from 'nodemailer';

const { SMTP_HOST, SMTP_PORT = '587', SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
console.log({ SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_FROM, passwordLength: SMTP_PASS?.length });

const port = Number(SMTP_PORT);
const transport = nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465, // 465 = SSL from the start, 587 and 2525 = STARTTLS
  auth: { user: SMTP_USER, pass: SMTP_PASS },
  connectionTimeout: 10000,
});

try {
  await transport.verify();
  console.log('CONNECT + LOGIN OK');
} catch (e) {
  console.error('FAILED at connect/login:', e.code, e.responseCode, e.message);
  process.exit(1);
}

try {
  const info = await transport.sendMail({
    from: SMTP_FROM,
    to: process.argv[2] ?? SMTP_USER,
    subject: 'SkillSwap SMTP test',
    text: 'It works.',
  });
  console.log('SENT:', info.response, 'accepted:', info.accepted, 'rejected:', info.rejected);
} catch (e) {
  console.error('FAILED at send:', e.code, e.responseCode, e.message);
  process.exit(1);
}