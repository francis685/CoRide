const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const auth = require('../middleware/authMiddleware');

// POST /api/rides (Protected)
router.post('/', auth, rideController.createRide);

// GET /api/rides (Public)
router.get('/', rideController.getAllRides);

module.exports = router;