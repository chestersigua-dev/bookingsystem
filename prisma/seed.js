const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const prisma = new PrismaClient();

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

async function seedDatabase() {
  console.log('Starting Seeding Process...');

  // 1. Initialize Settings
  const SettingRepository = require('../src/repositories/SettingRepository');
  await SettingRepository.initializeDefaults();
  console.log('Settings initialized.');

  // 2. Create Super Admin
  const adminPasswordHash = await hashPassword('Admin123!');
  const superAdmin = await prisma.user.create({
    data: {
      firstName: 'Super',
      lastName: 'Admin',
      email: 'admin@example.com',
      phone: '+1 555-0100',
      passwordHash: adminPasswordHash,
      role: 'Super Admin',
      permissions: 'manage_users,manage_clients,manage_services,manage_bookings,manage_reports,manage_settings',
      isActive: true,
      mustChangePassword: true
    }
  });
  console.log('Super Admin user created: admin@example.com / Admin123!');

  // 3. Create 3 Admins
  const adminRoles = [
    { firstName: 'Sarah', lastName: 'Connor', email: 'sarah@example.com' },
    { firstName: 'John', lastName: 'Connor', email: 'john@example.com' },
    { firstName: 'James', lastName: 'Smith', email: 'james@example.com' }
  ];

  const admins = [];
  for (const admin of adminRoles) {
    const hash = await hashPassword('Admin123!');
    const created = await prisma.user.create({
      data: {
        firstName: admin.firstName,
        lastName: admin.lastName,
        email: admin.email,
        phone: '+1 555-0101',
        passwordHash: hash,
        role: 'Administrator',
        permissions: 'manage_clients,manage_services,manage_bookings,manage_reports,manage_settings',
        isActive: true,
        creatorId: superAdmin.id
      }
    });
    admins.push(created);
  }
  console.log('3 Admin users created.');

  // 4. Create 5 Employees
  const staffMembers = [
    { firstName: 'Emily', lastName: 'Davis', email: 'emily@example.com' },
    { firstName: 'Michael', lastName: 'Wilson', email: 'michael@example.com' },
    { firstName: 'Jessica', lastName: 'Taylor', email: 'jessica@example.com' },
    { firstName: 'David', lastName: 'Thomas', email: 'david@example.com' },
    { firstName: 'Robert', lastName: 'Martin', email: 'robert@example.com' }
  ];

  const employees = [];
  for (const staff of staffMembers) {
    const hash = await hashPassword('Staff123!');
    const created = await prisma.user.create({
      data: {
        firstName: staff.firstName,
        lastName: staff.lastName,
        email: staff.email,
        phone: '+1 555-0200',
        passwordHash: hash,
        role: 'Employee',
        permissions: 'manage_bookings,manage_clients',
        isActive: true,
        creatorId: superAdmin.id
      }
    });
    employees.push(created);
  }
  console.log('5 Employees created.');

  // 5. Create 30 Clients
  const clientNames = [
    'Alice Smith', 'Bob Johnson', 'Charlie Brown', 'Diana Prince', 'Evan Wright',
    'Fiona Gallagher', 'George Clooney', 'Hannah Montana', 'Ian McKellen', 'Julia Roberts',
    'Kevin Bacon', 'Laura Croft', 'Matthew Perry', 'Natalie Portman', 'Oliver Twist',
    'Penelope Cruz', 'Quentin Tarantino', 'Rachel Green', 'Steve Rogers', 'Tony Stark',
    'Ursula Buffay', 'Victor Stone', 'Wendy Darling', 'Xavier Charles', 'Yvonne Craig',
    'Zachary Levi', 'Arthur Dent', 'Bruce Wayne', 'Clark Kent', 'Peter Parker'
  ];

  const clients = [];
  const membershipTiers = ['Standard', 'Premium', 'VIP'];

  for (let i = 0; i < clientNames.length; i++) {
    const [firstName, lastName] = clientNames[i].split(' ');
    const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`;
    const hash = await hashPassword('Client123!');
    const membership = membershipTiers[i % membershipTiers.length];

    const created = await prisma.client.create({
      data: {
        firstName,
        lastName,
        email,
        phone: `+1 555-03${String(i).padStart(2, '0')}`,
        address: `${100 + i} Main Street, Metropolia`,
        membership,
        passwordHash: hash,
        isActive: true
      }
    });
    clients.push(created);
  }
  console.log('30 Clients created.');

  // 6. Create 20 Services
  const servicesList = [
    { serviceName: 'Executive Haircut', price: 45.0, durationMinutes: 30, description: 'Premium haircut with shampoo and wash' },
    { serviceName: 'Beard Trimming', price: 25.0, durationMinutes: 15, description: 'Shaping and grooming with hot towel service' },
    { serviceName: 'Classic Manicure', price: 35.0, durationMinutes: 45, description: 'Nail shaping, cuticle care, and massage' },
    { serviceName: 'Luxury Pedicure', price: 55.0, durationMinutes: 60, description: 'Exfoliation, massage, and complete nail grooming' },
    { serviceName: 'Therapeutic Massage', price: 90.0, durationMinutes: 60, description: 'Deep tissue full-body massage' },
    { serviceName: 'Aromatherapy Massage', price: 110.0, durationMinutes: 90, description: 'Stress-relief massage with essential oils' },
    { serviceName: 'Deep Hydrating Facial', price: 80.0, durationMinutes: 60, description: 'Cleansing, steam treatment, and moisturizing' },
    { serviceName: 'Hair Coloring', price: 120.0, durationMinutes: 120, description: 'Single-process permanent color treatment' },
    { serviceName: 'Hot Stone Therapy', price: 130.0, durationMinutes: 75, description: 'Massage using smooth heated volcanic stones' },
    { serviceName: 'Waxing Session', price: 40.0, durationMinutes: 30, description: 'Full leg waxing session' },
    { serviceName: 'Eyebrow Shaping', price: 20.0, durationMinutes: 15, description: 'Precision tweezing and trim' },
    { serviceName: 'Glow Skin Peel', price: 95.0, durationMinutes: 45, description: 'Chemical peel exfoliation for smooth skin' },
    { serviceName: 'Bridal Hair Styling', price: 150.0, durationMinutes: 90, description: 'Consultation and updo styles for brides' },
    { serviceName: 'Makeup Session', price: 75.0, durationMinutes: 45, description: 'Professional cosmetics styling for events' },
    { serviceName: 'Teeth Whitening', price: 200.0, durationMinutes: 60, description: 'Standard laser dental polishing session' },
    { serviceName: 'Sauna Session', price: 30.0, durationMinutes: 45, description: 'Infrared steam wellness therapy room' },
    { serviceName: 'Nail Art Polish', price: 20.0, durationMinutes: 30, description: 'Custom artistic hand-drawn patterns' },
    { serviceName: 'Blow Dry styling', price: 40.0, durationMinutes: 30, description: 'Wash, blow out, and flat iron finish' },
    { serviceName: 'Balayage Color', price: 180.0, durationMinutes: 150, description: 'Custom hand-painted highlighting techniques' },
    { serviceName: 'Detox Body Wrap', price: 115.0, durationMinutes: 75, description: 'Clay body wrap therapy for detoxification' }
  ];

  const services = [];
  for (let i = 0; i < servicesList.length; i++) {
    const srv = servicesList[i];
    // Assign employees in a round-robin rotation
    const emp = employees[i % employees.length];
    
    const created = await prisma.service.create({
      data: {
        serviceName: srv.serviceName,
        description: srv.description,
        price: srv.price,
        durationMinutes: srv.durationMinutes,
        employeeId: emp.id,
        dateAvailable: 'Monday,Tuesday,Wednesday,Thursday,Friday,Saturday',
        timeStart: '09:00',
        timeEnd: '17:00',
        isActive: true
      }
    });
    services.push(created);
  }
  console.log('20 Services created.');

  // 7. Create 100 Bookings (with historical and upcoming dates)
  const statusOptions = ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'No Show'];
  
  console.log('Generating 100 bookings...');
  for (let i = 0; i < 100; i++) {
    // Pick random client and service
    const client = clients[i % clients.length];
    const service = services[i % services.length];
    
    // Generate dates: 80 past dates, 20 future dates
    const isPast = i < 80;
    const bookingDate = new Date();
    
    if (isPast) {
      // Past 1 to 180 days
      const daysAgo = Math.floor(Math.random() * 180) + 1;
      bookingDate.setDate(bookingDate.getDate() - daysAgo);
    } else {
      // Future 1 to 30 days
      const daysAhead = Math.floor(Math.random() * 30) + 1;
      bookingDate.setDate(bookingDate.getDate() + daysAhead);
    }

    // Set time slots
    const hours = 9 + (i % 8); // 09:00 to 16:00 range
    const timeStart = `${String(hours).padStart(2, '0')}:00`;
    
    // Calculate timeEnd
    const totalMinutes = hours * 60 + service.durationMinutes;
    const endHours = Math.floor(totalMinutes / 60) % 24;
    const endMinutes = totalMinutes % 60;
    const timeEnd = `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;

    // Status assignment rules
    let status = 'Pending';
    if (isPast) {
      // Past bookings should mostly be Completed or Cancelled/No-Show
      const rng = i % 10;
      if (rng < 7) status = 'Completed';
      else if (rng < 9) status = 'Cancelled';
      else status = 'No Show';
    } else {
      // Future bookings should be Pending or Confirmed
      status = i % 2 === 0 ? 'Confirmed' : 'Pending';
    }

    await prisma.booking.create({
      data: {
        clientId: client.id,
        serviceId: service.id,
        employeeId: service.employeeId,
        bookingDate,
        timeStart,
        timeEnd,
        status,
        remarks: i % 4 === 0 ? 'Client requested special attention.' : '',
        createdBy: i % 3 === 0 ? 'Public' : superAdmin.id
      }
    });
  }
  console.log('100 Bookings created successfully.');

  // 8. Create some unread notifications & Activity logs
  await prisma.notification.createMany({
    data: [
      { message: 'New Client registered: Bruce Wayne', type: 'success', read: false },
      { message: 'Booking Cancelled: Aromatherapy Massage by Alice Smith', type: 'warning', read: false },
      { message: 'System Backup file successfully created.', type: 'info', read: true },
      { message: 'Low Disk Storage Warning: Usage exceeds 80%.', type: 'danger', read: false }
    ]
  });

  await prisma.activityLog.createMany({
    data: [
      { action: 'Super Admin Login', details: 'admin@example.com logged in successfully from 127.0.0.1', userId: superAdmin.id, userType: 'User' },
      { action: 'Booking Status Updated', details: 'Booking ID 12 status changed to Completed', userId: superAdmin.id, userType: 'User' },
      { action: 'Client Registered', details: 'Client Clark Kent registered through booking portal', userType: 'Client' }
    ]
  });

  // Create initial login session audit logs
  await prisma.auditLog.create({
    data: {
      userId: superAdmin.id,
      email: superAdmin.email,
      role: superAdmin.role,
      ipAddress: '127.0.0.1',
      browser: 'Chrome',
      operatingSystem: 'Windows',
      device: 'Desktop',
      loginDate: new Date().toISOString().slice(0, 10),
      loginTime: new Date().toTimeString().split(' ')[0],
      status: 'Success'
    }
  });

  console.log('Database Seeding Process Completed Successfully!');
}

// Auto-run if executed directly via CLI
if (require.main === module) {
  seedDatabase()
    .then(() => {
      prisma.$disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      prisma.$disconnect();
      process.exit(1);
    });
}

module.exports = { seedDatabase };
