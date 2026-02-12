const pool = require('../db');

// POST A RIDE (Tier-1 Ready)
exports.createRide = async (req, res) => {
    try {
        const { 
            origin_name, destination_name, 
            origin_lat, origin_lng,       
            dest_lat, dest_lng,           
            distance_km, start_time, 
            seats, vehicle_type 
        } = req.body;
        
        const driver_id = req.user.id;

        // Pricing Logic
        const rates = { 'bike': 3.5, 'hatchback': 9.0, 'sedan': 11.0, 'suv': 14.0 };
        const ratePerKm = rates[vehicle_type] || 9.0;
        
        const base_fuel_cost = distance_km * ratePerKm;
        const platform_fee = 15.00;
        const price_per_seat = Math.floor((base_fuel_cost / seats) + platform_fee);

        // SQL Query (PostGIS)
        const newRide = await pool.query(
            `INSERT INTO rides 
            (driver_id, origin_name, destination_name, origin_location, destination_location, total_distance_km, start_time, total_seats, available_seats, status, base_fuel_cost, platform_fee, price_per_seat) 
            VALUES (
                $1, $2, $3, 
                ST_SetSRID(ST_MakePoint($4, $5), 4326), 
                ST_SetSRID(ST_MakePoint($6, $7), 4326), 
                $8, $9, $10, $10, 'scheduled', $11, $12, $13
            ) 
            RETURNING id, origin_name, destination_name, price_per_seat, status`,
            [driver_id, origin_name, destination_name, origin_lng, origin_lat, dest_lng, dest_lat, distance_km, start_time, seats, base_fuel_cost, platform_fee, price_per_seat]
        );

        res.json({
            message: 'Ride Provisioned Successfully',
            ride: newRide.rows[0]
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
};

// GET ALL RIDES
exports.getAllRides = async (req, res) => {
    try {
        const rides = await pool.query(`
            SELECT rides.*, users.full_name as driver_name, users.rating as driver_rating 
            FROM rides 
            JOIN users ON rides.driver_id = users.id 
            WHERE status = 'scheduled'
        `);
        res.json(rides.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
};