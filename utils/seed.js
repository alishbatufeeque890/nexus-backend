require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');

const seed = async () => {
  await connectDB();

  await User.deleteMany({ email: { $in: ['investor@demo.com', 'entrepreneur@demo.com'] } });

  await User.create([
    {
      name: 'Ayesha Investor',
      email: 'investor@demo.com',
      password: 'password123',
      role: 'investor',
      bio: 'Angel investor focused on early-stage SaaS.',
      investmentRange: { min: 10000, max: 250000 },
      preferredIndustries: ['SaaS', 'Fintech'],
    },
    {
      name: 'Bilal Founder',
      email: 'entrepreneur@demo.com',
      password: 'password123',
      role: 'entrepreneur',
      bio: 'Building a logistics startup.',
      startupName: 'QuickShip',
      startupStage: 'early-traction',
      fundingNeeded: 100000,
      industry: 'Logistics',
    },
  ]);

  console.log('Demo users seeded: investor@demo.com / entrepreneur@demo.com (password: password123)');
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});