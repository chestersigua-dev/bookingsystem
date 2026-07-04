const nodemailer = require('nodemailer');
const SettingRepository = require('../repositories/SettingRepository');
const logger = require('../helpers/logger');

class EmailService {
  async getTransporter() {
    const settings = await SettingRepository.getAll();
    
    const host = settings.smtp_host || 'smtp.ethereal.email';
    const port = parseInt(settings.smtp_port) || 587;
    const user = settings.smtp_user || '';
    const pass = settings.smtp_pass || '';

    // If host is ethereal and user/pass is empty, automatically create a test account
    if (host === 'smtp.ethereal.email' && (!user || !pass)) {
      try {
        const testAccount = await nodemailer.createTestAccount();
        logger.info(`Ethereal Email Test Account Created. User: ${testAccount.user}`);
        return nodemailer.createTransport({
          host: 'smtp.ethereal.email',
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass
          }
        });
      } catch (err) {
        logger.error('Failed to create Ethereal Email test account, falling back to mock logger transport', err);
        return {
          sendMail: async (mailOptions) => {
            logger.info(`[MOCK EMAIL] Send to: ${mailOptions.to}, Subject: ${mailOptions.subject}\nBody:\n${mailOptions.text || mailOptions.html}`);
            return { messageId: 'mock-id' };
          }
        };
      }
    }

    // Configured SMTP
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass
      },
      tls: {
        rejectUnauthorized: false // avoids SSL issues on development/free servers
      }
    });
  }

  async sendMail({ to, subject, html, text }) {
    try {
      const settings = await SettingRepository.getAll();
      const from = settings.smtp_from || 'Booking System <no-reply@example.com>';
      const transporter = await this.getTransporter();

      const info = await transporter.sendMail({
        from,
        to,
        subject,
        html,
        text: text || html.replace(/<[^>]*>/g, '') // Basic text fallback
      });

      logger.info(`Email sent successfully. Message ID: ${info.messageId}`);
      
      // If Ethereal test account, print message URL to logs
      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        logger.info(`Email Preview URL: ${previewUrl}`);
      }
      
      return info;
    } catch (error) {
      logger.error(`Error sending email to ${to}:`, error);
      // We don't throw to prevent interrupting key operations like registration if SMTP fails
      return null;
    }
  }

  async sendWelcomeEmail(client, temporaryPassword, loginUrl) {
    const settings = await SettingRepository.getAll();
    const systemName = settings.system_name || 'Booking System';

    const subject = `Welcome to ${systemName} - Your Account Credentials`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
        <h2 style="color: #6f42c1;">Welcome to ${systemName}!</h2>
        <p>Hello ${client.firstName} ${client.lastName},</p>
        <p>An account has been automatically created for you because you placed a service booking with us.</p>
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #6f42c1;">
          <p style="margin: 5px 0;"><strong>Username / Email:</strong> ${client.email}</p>
          <p style="margin: 5px 0;"><strong>Temporary Password:</strong> <code style="background-color: #e9ecef; padding: 2px 4px; border-radius: 3px;">${temporaryPassword}</code></p>
        </div>
        <p>Please click the button below to log in and update your password:</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="${loginUrl}" style="background-color: #6f42c1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Login to Your Account</a>
        </p>
        <p>Once logged in, you can view your appointment history, manage bookings, and see your membership status.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
        <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
      </div>
    `;

    return this.sendMail({ to: client.email, subject, html });
  }

  async sendBookingConfirmation(booking, client, service, employee) {
    const settings = await SettingRepository.getAll();
    const systemName = settings.system_name || 'Booking System';
    const dateStr = new Date(booking.bookingDate).toLocaleDateString();

    const subject = `Booking Confirmation - Appointment on ${dateStr}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
        <h2 style="color: #28a745;">Booking Confirmed!</h2>
        <p>Hello ${client.firstName} ${client.lastName},</p>
        <p>Your booking with <strong>${systemName}</strong> has been successfully registered.</p>
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #343a40;">Appointment Details</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 5px 0; color: #6c757d;">Service:</td>
              <td style="padding: 5px 0; font-weight: bold;">${service.serviceName}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0; color: #6c757d;">Assigned Professional:</td>
              <td style="padding: 5px 0; font-weight: bold;">${employee ? `${employee.firstName} ${employee.lastName}` : 'Any Available Professional'}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0; color: #6c757d;">Date:</td>
              <td style="padding: 5px 0; font-weight: bold;">${dateStr}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0; color: #6c757d;">Time:</td>
              <td style="padding: 5px 0; font-weight: bold;">${booking.timeStart} - ${booking.timeEnd}</td>
            </tr>
            <tr>
              <td style="padding: 5px 0; color: #6c757d;">Price:</td>
              <td style="padding: 5px 0; font-weight: bold;">${settings.currency || '$'}${service.price.toFixed(2)}</td>
            </tr>
          </table>
        </div>
        <p>Remarks / Notes: ${booking.remarks || 'None'}</p>
        <p>Thank you for choosing us! If you need to make changes or cancel, please contact us at least 24 hours prior to your scheduled time.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
        <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
      </div>
    `;

    return this.sendMail({ to: client.email, subject, html });
  }

  async sendBookingApproved(booking, client, service) {
    const settings = await SettingRepository.getAll();
    const systemName = settings.system_name || 'Booking System';
    const dateStr = new Date(booking.bookingDate).toLocaleDateString();

    const subject = `Booking Approved - Appointment on ${dateStr}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
        <h2 style="color: #007bff;">Booking Approved</h2>
        <p>Hello ${client.firstName} ${client.lastName},</p>
        <p>We are pleased to inform you that your booking request has been approved.</p>
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #343a40;">Appointment Summary</h3>
          <p><strong>Service:</strong> ${service.serviceName}</p>
          <p><strong>Date:</strong> ${dateStr}</p>
          <p><strong>Time:</strong> ${booking.timeStart} - ${booking.timeEnd}</p>
        </div>
        <p>We look forward to seeing you. Please arrive 10 minutes before your scheduled appointment.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
        <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
      </div>
    `;

    return this.sendMail({ to: client.email, subject, html });
  }

  async sendBookingCancelled(booking, client, service) {
    const settings = await SettingRepository.getAll();
    const systemName = settings.system_name || 'Booking System';
    const dateStr = new Date(booking.bookingDate).toLocaleDateString();

    const subject = `Booking Cancelled - Appointment on ${dateStr}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
        <h2 style="color: #dc3545;">Booking Cancelled</h2>
        <p>Hello ${client.firstName} ${client.lastName},</p>
        <p>Your appointment for <strong>${service.serviceName}</strong> scheduled for <strong>${dateStr}</strong> at <strong>${booking.timeStart}</strong> has been cancelled.</p>
        <p>If you did not request this cancellation or would like to reschedule, please visit our booking page or contact our support team.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
        <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
      </div>
    `;

    return this.sendMail({ to: client.email, subject, html });
  }

  async sendPasswordResetEmail(email, name, resetLink) {
    const settings = await SettingRepository.getAll();
    const systemName = settings.system_name || 'Booking System';

    const subject = `Password Reset Request - ${systemName}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
        <h2 style="color: #dc3545;">Password Reset</h2>
        <p>Hello ${name},</p>
        <p>We received a request to reset the password for your account. Click the button below to set a new password:</p>
        <p style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Reset Password</a>
        </p>
        <p>If you did not request a password reset, please ignore this email. The link will expire in 1 hour.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
        <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
      </div>
    `;

    return this.sendMail({ to: email, subject, html });
  }
}

module.exports = new EmailService();
