const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const verifyToken = require('../middleware/verifyToken');

const router = express.Router();

//user registration route
router.post('/register', async (req, res) => {
    try {
        const { username, password } = req.body;

        //check if user already exists
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ message: 'Username already taken' });
        }

        //create new user (password is hashed automatically)
        const newUser = new User({ username, password, role: 'user' });
        await newUser.save();

        res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error during registration' });
    }
});

//user login route
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        //find the user
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        //check password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        //generates a token using JWT_SECRET
        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Logged in successfully',
            token,
            username: user.username,
            balance: user.balance,
            role: user.role,
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error during login' });
    }
});

//admin login route
router.post('/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        if (user.role !== 'admin') {
            return res.status(403).json({ message: 'Admin access required' });
        }

        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Admin logged in successfully',
            token,
            username: user.username,
            balance: user.balance,
            role: user.role,
        });
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({ message: 'Server error during admin login' });
    }
});

router.get('/me', verifyToken, async (req, res) => {
    const user = await User.findById(req.user._id).select('username balance role lastDailyClaim');
    res.json({ username: user.username, balance: user.balance, role: user.role, lastDailyClaim: user.lastDailyClaim });
});

router.post('/claim-daily', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const now = new Date();
        const cooldownMs = 24 * 60 * 60 * 1000;

        if (user.lastDailyClaim) {
            const nextClaimAt = new Date(user.lastDailyClaim.getTime() + cooldownMs);
            if (now < nextClaimAt) {
                return res.status(400).json({
                    message: `Daily bonus already claimed. Next claim available at ${nextClaimAt.toLocaleString()}`,
                    nextClaimAt,
                });
            }
        }

        user.balance += 250;
        user.lastDailyClaim = now;
        await user.save();

        return res.json({
            message: 'You claimed your daily $250 bonus!',
            balance: user.balance,
            lastDailyClaim: user.lastDailyClaim,
            nextClaimAt: new Date(now.getTime() + cooldownMs),
        });
    } catch (error) {
        console.error('Daily claim error:', error);
        return res.status(500).json({ message: 'Server error while claiming daily bonus' });
    }
});

//update account settings (username and/or password)
router.patch('/account', verifyToken, async (req, res) => {
    try {
        const { username, currentPassword, newPassword } = req.body;
        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (username !== undefined) {
            const normalizedUsername = String(username).trim().toLowerCase();
            if (!normalizedUsername) {
                return res.status(400).json({ message: 'Username cannot be empty' });
            }

            if (normalizedUsername !== user.username) {
                const existingUser = await User.findOne({ username: normalizedUsername, _id: { $ne: user._id } });
                if (existingUser) {
                    return res.status(400).json({ message: 'Username already taken' });
                }
                user.username = normalizedUsername;
            }
        }

        if (newPassword !== undefined && String(newPassword).trim() !== '') {
            if (!currentPassword) {
                return res.status(400).json({ message: 'Current password is required to change password' });
            }

            const isCurrentPasswordValid = await user.comparePassword(currentPassword);
            if (!isCurrentPasswordValid) {
                return res.status(400).json({ message: 'Current password is incorrect' });
            }

            user.password = String(newPassword);
        }

        if (!user.isModified()) {
            return res.status(400).json({ message: 'No account changes were provided' });
        }

        await user.save();

        const token = jwt.sign(
            { userId: user._id, username: user.username, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        return res.json({
            message: 'Account updated successfully',
            token,
            username: user.username,
            balance: user.balance,
            role: user.role,
        });
    } catch (error) {
        console.error('Account update error:', error);
        return res.status(500).json({ message: 'Server error while updating account' });
    }
});

module.exports = router;