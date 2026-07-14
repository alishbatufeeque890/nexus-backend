const nodemailer = require('nodemailer');

const getTransporter = () =>
  nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

exports.sendOTPEmail = async (to, otp) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log(`[MOCK EMAIL] OTP for ${to}: ${otp}`);
    return;
  }

  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"Nexus Platform" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Your Nexus Verification Code',
    html: `<p>Your one-time verification code is:</p><h2>${otp}</h2><p>This code expires in 10 minutes.</p>`,
  });
};