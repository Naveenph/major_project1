const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const StudentAnalytics = require('../models/StudentAnalytics');

const JWT_SECRET = process.env.JWT_SECRET || 'sappip_secret_key_12345';

// Memory fallback databases
const memUsers = [];
const memAnalytics = {};

// JWT Authentication middleware
const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'No authorization token, access denied.' });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(decoded.id).select('-password');
      if (!user) req.user = { _id: decoded.id, username: 'Candidate', email: 'candidate@example.com' };
      else req.user = user;
    } else {
      const user = memUsers.find(u => u._id && u._id.toString() === decoded.id);
      req.user = user || { _id: decoded.id || 'guest_123', username: 'Candidate', email: 'candidate@example.com' };
    }
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token verification failed, authorization denied.' });
  }
};

// Register
router.post('/register', async (req, res) => {
  const { username, email, password, targetRole } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Please enter all fields.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cleanRole = targetRole || 'Software Development';

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    
    // Check user existence
    let userExists = false;
    if (isDbConnected) {
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) userExists = true;
    } else {
      userExists = memUsers.some(u => u.email === normalizedEmail);
    }

    if (userExists) {
      return res.status(400).json({ message: 'User already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let newUser;
    if (isDbConnected) {
      const dbUser = new User({
        username: username.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        targetRole: cleanRole
      });
      newUser = await dbUser.save();
      
      // Initialize analytics schema
      const dbAnalytics = new StudentAnalytics({
        user: newUser._id,
        readinessScore: 0,
        conceptMastery: {
          'Data Structures': 0,
          'Algorithms': 0,
          'System Design': 0,
          'AI & Machine Learning': 0,
          'DevOps & Cloud': 0
        },
        behaviorMetrics: {
          consistencyRating: 50,
          procrastinationRisk: 10,
          burnoutIndicator: 10
        }
      });
      await dbAnalytics.save();
    } else {
      newUser = {
        _id: new mongoose.Types.ObjectId().toString(),
        username: username.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        targetRole: cleanRole,
        isOnboarded: false,
        baselineScore: 0,
        createdAt: new Date()
      };
      memUsers.push(newUser);
      
      memAnalytics[newUser._id] = {
        user: newUser._id,
        readinessScore: 0,
        conceptMastery: new Map([
          ['Data Structures', 0],
          ['Algorithms', 0],
          ['System Design', 0],
          ['AI & Machine Learning', 0],
          ['DevOps & Cloud', 0]
        ]),
        practiceHistory: [],
        studySessions: [],
        behaviorMetrics: {
          consistencyRating: 50,
          procrastinationRisk: 10,
          burnoutIndicator: 10
        },
        updatedAt: new Date()
      };
    }

    const token = jwt.sign({ id: newUser._id }, JWT_SECRET, { expiresIn: '7d' });
    const userResponse = {
      id: newUser._id,
      username: newUser.username,
      email: newUser.email,
      targetRole: newUser.targetRole,
      isOnboarded: newUser.isOnboarded,
      baselineScore: newUser.baselineScore
    };
    
    res.status(201).json({ token, user: userResponse });
  } catch (err) {
    res.status(500).json({ message: 'Server registration error: ' + err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter all fields.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let user;

    if (isDbConnected) {
      user = await User.findOne({ email: normalizedEmail });
    } else {
      user = memUsers.find(u => u.email === normalizedEmail);
    }

    if (!user) {
      return res.status(404).json({
        message: 'No account found for this email. Looks like your 1st time — please register below!',
        userNotFound: true
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials.' });
    }

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    const userResponse = {
      id: user._id,
      username: user.username,
      email: user.email,
      targetRole: user.targetRole,
      isOnboarded: user.isOnboarded,
      baselineScore: user.baselineScore
    };

    res.json({ token, user: userResponse });
  } catch (err) {
    res.status(500).json({ message: 'Server login error: ' + err.message });
  }
});

// Get User Profile
router.get('/profile', auth, async (req, res) => {
  const user = req.user;
  res.json({
    id: user._id,
    username: user.username,
    email: user.email,
    targetRole: user.targetRole,
    isOnboarded: user.isOnboarded,
    baselineScore: user.baselineScore,
    resumeProfile: user.resumeProfile || null
  });
});

// Save or Update Interactive Resume Profile
router.post('/resume-profile', auth, async (req, res) => {
  const { resumeProfile } = req.body;
  if (!resumeProfile) {
    return res.status(400).json({ message: 'Missing resumeProfile payload.' });
  }

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let updatedProfile = {
      ...resumeProfile,
      updatedAt: new Date()
    };

    if (isDbConnected) {
      const dbUser = await User.findByIdAndUpdate(
        req.user._id,
        { resumeProfile: updatedProfile },
        { new: true }
      );
      return res.json({ message: 'Resume profile saved successfully.', resumeProfile: dbUser.resumeProfile });
    } else {
      const idx = memUsers.findIndex(u => u._id.toString() === req.user._id.toString());
      if (idx !== -1) {
        memUsers[idx].resumeProfile = updatedProfile;
      }
      return res.json({ message: 'Resume profile saved successfully.', resumeProfile: updatedProfile });
    }
  } catch (err) {
    res.status(500).json({ message: 'Error saving resume profile: ' + err.message });
  }
});

// Automatically Sync a Learned Topic / Skill into Student Resume
router.post('/sync-learned-skill', auth, async (req, res) => {
  const { skill } = req.body;
  if (!skill || typeof skill !== 'string') {
    return res.status(400).json({ message: 'Missing skill name string.' });
  }

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    const skillTrimmed = skill.trim();

    if (isDbConnected) {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ message: 'User not found.' });

      if (!user.resumeProfile) {
        user.resumeProfile = {
          fullName: user.username,
          email: user.email,
          skills: [skillTrimmed],
          education: [],
          projects: [],
          updatedAt: new Date()
        };
      } else {
        const existingSkills = user.resumeProfile.skills || [];
        if (!existingSkills.some(s => s.toLowerCase() === skillTrimmed.toLowerCase())) {
          user.resumeProfile.skills.push(skillTrimmed);
          user.resumeProfile.updatedAt = new Date();
        }
      }
      await user.save();
      return res.json({
        message: `Skill "${skillTrimmed}" added to resume.`,
        skill: skillTrimmed,
        skills: user.resumeProfile.skills,
        totalSkills: user.resumeProfile.skills.length
      });
    } else {
      const idx = memUsers.findIndex(u => u._id.toString() === req.user._id.toString());
      if (idx !== -1) {
        if (!memUsers[idx].resumeProfile) {
          memUsers[idx].resumeProfile = {
            fullName: memUsers[idx].username,
            email: memUsers[idx].email,
            skills: [skillTrimmed],
            education: [],
            projects: [],
            updatedAt: new Date()
          };
        } else {
          const existingSkills = memUsers[idx].resumeProfile.skills || [];
          if (!existingSkills.some(s => s.toLowerCase() === skillTrimmed.toLowerCase())) {
            memUsers[idx].resumeProfile.skills.push(skillTrimmed);
            memUsers[idx].resumeProfile.updatedAt = new Date();
          }
        }
        return res.json({
          message: `Skill "${skillTrimmed}" added to resume.`,
          skill: skillTrimmed,
          skills: memUsers[idx].resumeProfile.skills,
          totalSkills: memUsers[idx].resumeProfile.skills.length
        });
      }
      return res.status(404).json({ message: 'User not found in memory.' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Error syncing skill to resume: ' + err.message });
  }
});

// Onboarding Details Submissions
router.post('/onboard', auth, async (req, res) => {
  const { targetRole, baselineScore } = req.body;
  if (!targetRole || baselineScore === undefined) {
    return res.status(400).json({ message: 'Missing targetRole or baselineScore.' });
  }

  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let updatedUser;

    // Calculate initial placement readiness probability based on baseline
    const readinessScore = Math.min(Math.max(Math.round(baselineScore * 10), 0), 100);

    if (isDbConnected) {
      updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { targetRole, baselineScore, isOnboarded: true },
        { new: true }
      );
      
      // Sync analytics data
      await StudentAnalytics.findOneAndUpdate(
        { user: req.user._id },
        { 
          readinessScore,
          $set: {
            'conceptMastery.Data Structures': Math.round(baselineScore * 8),
            'conceptMastery.Algorithms': Math.round(baselineScore * 7),
            'conceptMastery.System Design': Math.round(baselineScore * 6),
            'conceptMastery.AI & Machine Learning': Math.round(baselineScore * 5),
            'conceptMastery.DevOps & Cloud': Math.round(baselineScore * 5)
          }
        }
      );
    } else {
      const idx = memUsers.findIndex(u => u._id.toString() === req.user._id.toString());
      if (idx !== -1) {
        memUsers[idx].targetRole = targetRole;
        memUsers[idx].baselineScore = baselineScore;
        memUsers[idx].isOnboarded = true;
        updatedUser = memUsers[idx];
      }

      if (memAnalytics[req.user._id]) {
        memAnalytics[req.user._id].readinessScore = readinessScore;
        const mastery = memAnalytics[req.user._id].conceptMastery;
        mastery.set('Data Structures', Math.round(baselineScore * 8));
        mastery.set('Algorithms', Math.round(baselineScore * 7));
        mastery.set('System Design', Math.round(baselineScore * 6));
        mastery.set('AI & Machine Learning', Math.round(baselineScore * 5));
        mastery.set('DevOps & Cloud', Math.round(baselineScore * 5));
      }
    }

    res.json({
      id: updatedUser._id,
      username: updatedUser.username,
      email: updatedUser.email,
      targetRole: updatedUser.targetRole,
      isOnboarded: updatedUser.isOnboarded,
      baselineScore: updatedUser.baselineScore,
      readinessScore
    });
  } catch (err) {
    res.status(500).json({ message: 'Server onboarding error: ' + err.message });
  }
});

module.exports = { router, auth, memUsers, memAnalytics };
