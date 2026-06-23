const nodemailer = require('nodemailer');
require('dotenv').config();

// Create a transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || 'flyrehan96@gmail.com',
    pass: process.env.SMTP_PASSWORD || 'R@csharp786',
  },
});

const sendReportEmail = async (to, patientName, orderNumber, reportUrl) => {
    console.log('to', to);
    console.log('patientName', patientName);
    console.log('orderNumber', orderNumber);
    console.log('reportUrl', reportUrl);
    console.log('sendReportEmail');
  try {
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'iLab'}" <${process.env.EMAIL_FROM || process.env.SMTP_USER}>`,
      to: to,
      subject: `Your Lab Report #${orderNumber} is Ready`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Hello ${patientName},</h2>
          <p>Your lab test report for Order #${orderNumber} is now ready.</p>
          <p>You can view and download your report by clicking the button below:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${reportUrl}" 
               style="display: inline-block; padding: 12px 24px; background-color: #0d6efd; 
                      color: white; text-decoration: none; border-radius: 4px;">
              View Report
            </a>
          </div>
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <p>${reportUrl}</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #666; font-size: 12px;">
            This is an automated message. Please do not reply to this email.
          </p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    throw new Error('Failed to send email');
  }
};

const sendWelcomeEmail = async (to, labName, contactName) => {
  try {
    const appUrl = process.env.APP_URL || 'http://localhost:4200';
    const loginUrl = `${appUrl}/login`;

    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'MediQ'}" <${process.env.EMAIL_FROM || process.env.SMTP_USER}>`,
      to: to,
      subject: 'Welcome to MediQ — Registration Received',
      html: `
        <div style="margin: 0; padding: 0; background-color: #f4f5f7;">
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">

            <!-- Header / Logo -->
            <div style="background-color: #0c0610; padding: 28px 32px; text-align: center;">
              <span style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 30px; font-weight: 800; letter-spacing: 0.3px; color: #ffffff;">Med</span><span style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 30px; font-weight: 800; letter-spacing: 0.3px; color: #ff2d7a;">iQ</span>
            </div>

            <!-- Body -->
            <div style="padding: 36px 32px;">
              <h1 style="margin: 0 0 12px; font-size: 22px; color: #1a1a1a;">Thank you for registering, ${contactName}! 🎉</h1>
              <p style="margin: 0 0 18px; font-size: 15px; line-height: 1.6; color: #444;">
                We're thrilled to welcome <strong>${labName}</strong> to MediQ — the modern laboratory management platform built for diagnostic teams.
              </p>
              <p style="margin: 0 0 18px; font-size: 15px; line-height: 1.6; color: #444;">
                Your registration has been received successfully and is currently <strong style="color: #c8005a;">pending approval</strong> from our team.
                You'll be able to sign in and start managing patients, orders, tests, and reports as soon as your laboratory is approved.
              </p>

              <div style="background-color: #faf5fb; border: 1px solid #efe2f3; border-radius: 8px; padding: 18px 20px; margin: 24px 0;">
                <p style="margin: 0 0 6px; font-size: 13px; color: #6b6b6b; text-transform: uppercase; letter-spacing: 0.5px;">What's next?</p>
                <ul style="margin: 0; padding-left: 18px; font-size: 14px; line-height: 1.7; color: #444;">
                  <li>Our team reviews your laboratory details.</li>
                  <li>You'll receive a confirmation once approved.</li>
                  <li>Log in with the username and password you chose.</li>
                </ul>
              </div>

              <div style="text-align: center; margin: 30px 0 10px;">
                <a href="${loginUrl}"
                   style="display: inline-block; padding: 13px 30px; background: linear-gradient(135deg, #c8005a, #8a00c4);
                          color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 15px;">
                  Go to Login
                </a>
              </div>

              <p style="margin: 24px 0 0; font-size: 14px; line-height: 1.6; color: #444;">
                If you have any questions, simply reply to this email and we'll be happy to help.
              </p>
              <p style="margin: 16px 0 0; font-size: 14px; color: #444;">
                Warm regards,<br><strong>The MediQ Team</strong>
              </p>
            </div>

            <!-- Footer -->
            <div style="background-color: #f4f5f7; padding: 20px 32px; text-align: center;">
              <p style="margin: 0; color: #999; font-size: 12px; line-height: 1.5;">
                This is an automated message. © ${new Date().getFullYear()} MediQ. All rights reserved.
              </p>
            </div>

          </div>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Welcome email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending welcome email:', error);
    throw new Error('Failed to send welcome email');
  }
};

module.exports = {
  sendReportEmail,
  sendWelcomeEmail,
};
