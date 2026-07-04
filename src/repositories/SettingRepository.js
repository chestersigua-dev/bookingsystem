const prisma = require('../config/prisma');

class SettingRepository {
  async get(key, defaultValue = '') {
    const setting = await prisma.setting.findUnique({
      where: { key }
    });
    return setting ? setting.value : defaultValue;
  }

  async getAll() {
    const settings = await prisma.setting.findMany();
    return settings.reduce((acc, current) => {
      acc[current.key] = current.value;
      return acc;
    }, {});
  }

  async set(key, value) {
    return prisma.setting.upsert({
      where: { key },
      update: { value: String(value) },
      create: { key, value: String(value) }
    });
  }

  async setMany(settingsObj) {
    const operations = Object.entries(settingsObj).map(([key, value]) => {
      return prisma.setting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) }
      });
    });
    return prisma.$transaction(operations);
  }

  async initializeDefaults() {
    const defaults = {
      system_name: 'Bookify',
      system_short_name: 'Bookify',
      logo: '',
      favicon: '',
      primary_color: '#6f42c1', // Purple theme default
      secondary_color: '#e83e8c',
      accent_color: '#007bff',
      background_color: '#f4f6f9',
      sidebar_color: '#343a40',
      navbar_color: '#ffffff',
      footer_text: '© 2026 Chester Sigua, Software Engineer.',
      login_bg: '',
      login_logo: '',
      company_address: '123 Tech Lane, Silicon Valley',
      company_email: 'info@example.com',
      company_phone: '+1 555-0199',
      company_website: 'https://example.com',
      smtp_host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      smtp_port: process.env.SMTP_PORT || '587',
      smtp_user: process.env.SMTP_USER || '',
      smtp_pass: process.env.SMTP_PASS || '',
      smtp_from: process.env.SMTP_FROM || 'Booking System <no-reply@example.com>',
      booking_rules: '{"advanceDaysLimit": 30, "cancelThresholdHours": 24}',
      working_hours_start: '09:00',
      working_hours_end: '18:00',
      timezone: 'UTC',
      currency: '$',
      date_format: 'YYYY-MM-DD',
      language: 'en',
      default_theme: 'Blue',
      session_timeout: '30',
      maintenance_mode: 'false',
      card_radius: '8px',
      font_family: 'Inter',
      button_style: 'default',
      compact_mode: 'false',
      dark_mode_default: 'false'
    };

    const count = await prisma.setting.count();
    if (count === 0) {
      await this.setMany(defaults);
      return true;
    }
    return false;
  }
}

module.exports = new SettingRepository();
