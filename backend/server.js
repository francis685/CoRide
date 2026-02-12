require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Pool } = require('pg');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const rideRoutes = require('./routes/rideRoutes'); // ✅ Imported

// Initialize App
const app = express();
const PORT = process.env.PORT || 5000;

// Middleware (Security & Parsing)
app.use(helmet()); 
app.use(cors()); 
app.use(express.json()); 

// AWS-Style Logging
morgan.token('date', () => new Date().toISOString());
app.use(morgan(':date [INFO] :method :url :status :response-time ms'));

// Database Connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

// Test Route
app.get('/', (req, res) => {
    res.json({
        system: 'CoRide API',
        status: 'ONLINE',
        region: 'ap-south-1',
        timestamp: new Date()
    });
});

// API Routes (The "Nerves")
app.use('/api/auth', authRoutes);
app.use('/api/rides', rideRoutes); // ✅ Connected!

// Start Server
app.listen(PORT, async () => {
    console.log(`\n🚀 CoRide System Initialized`);
    console.log(`📡 Listening on port: ${PORT}`);
    
    try {
        if (!process.env.DATABASE_URL) throw new Error("No Database URL found in .env");
        await pool.query('SELECT NOW()');
        console.log(`✅ Database Connection: ACTIVE`);
    } catch (err) {
        console.log(`⚠️ Database Status: DISCONNECTED (${err.message})`);
    }
});