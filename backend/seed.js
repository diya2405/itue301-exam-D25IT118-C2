require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const doctorsSeed = [
  {
    name: 'Dr. Aarav Mehta',
    specialization: 'Cardiology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Patel',
    specialization: 'Dermatology',
    consultationFee: 600,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Orthopedics',
    consultationFee: 750,
    isAvailable: true,
  },
  {
    name: 'Dr. Sneha Joshi',
    specialization: 'Pediatrics',
    consultationFee: 450,
    isAvailable: false,
  },
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Seed doctors idempotently by name
    for (const doc of doctorsSeed) {
      await Doctor.findOneAndUpdate({ name: doc.name }, doc, {
        upsert: true,
        new: true,
        runValidators: true,
      });
    }
    console.log(`Seeded ${doctorsSeed.length} doctors (including 1 unavailable).`);

    // Create doctor accounts directly in MongoDB (register endpoint always forces patient)
    const doctorAccounts = [
      {
        name: 'Dr. Aarav Mehta',
        email: 'doctor@medislot.com',
        phone: '9876543210',
      },
      {
        name: 'Dr. Priya Patel',
        email: 'priya@medislot.com',
        phone: '9876543211',
      },
    ];

    for (const acc of doctorAccounts) {
      const existingDoctorUser = await User.findOne({ email: acc.email });
      if (!existingDoctorUser) {
        const hashedPassword = await bcrypt.hash('Doctor@123', 10);
        await User.create({
          name: acc.name,
          email: acc.email,
          password: hashedPassword,
          phone: acc.phone,
          role: 'doctor',
        });
        console.log(`Seeded doctor user account: ${acc.email} / Doctor@123`);
      } else {
        console.log(`Doctor user account already exists: ${acc.email}`);
      }
    }

    await mongoose.disconnect();
    console.log('Seeding complete.');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seedDatabase();
