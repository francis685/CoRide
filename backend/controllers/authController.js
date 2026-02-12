const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// 🔐 Secret Key (In production, use .env)
const JWT_SECRET = process.env.JWT_SECRET || 'coride_super_secret_key_2026';

// REGISTER (Sign Up)
exports.register = async (req, res) => {
    const { full_name, email, phone, password, role } = req.body;

    try {
        // 1. Check if user exists
        const userCheck = await pool.query('SELECT * FROM users WHERE email = $1 OR phone = $2', [email, phone]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ error: 'User already exists with this Email or Phone.' });
        }

        // 2. Hash Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // 3. Insert into DB
        const newUser = await pool.query(
            'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, full_name, email, role',
            [full_name, email, phone, hashedPassword, role || 'rider']
        );

        // 4. Create Token
        const token = jwt.sign({ id: newUser.rows[0].id, role: newUser.rows[0].role }, JWT_SECRET, { expiresIn: '1d' });

        res.status(201).json({ 
            message: 'User Registered Successfully', 
            token, 
            user: newUser.rows[0] 
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
};

// LOGIN (Sign In)
exports.login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // 1. Find User
        const user = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (user.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid Credentials' });
        }

        // 2. Check Password
        const validPassword = await bcrypt.compare(password, user.rows[0].password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid Credentials' });
        }

        // 3. Issue Access Token
        const token = jwt.sign({ id: user.rows[0].id, role: user.rows[0].role }, JWT_SECRET, { expiresIn: '1d' });

        res.json({
            message: 'Login Successful',
            token,
            user: {
                id: user.rows[0].id,
                full_name: user.rows[0].full_name,
                email: user.rows[0].email,
                role: user.rows[0].role
            }
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
};