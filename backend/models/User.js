const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  targetRole: {
    type: String,
    enum: ['Software Development', 'AI/ML', 'DevOps', 'Cloud', 'Full Stack', 'None'],
    default: 'None'
  },
  isOnboarded: {
    type: Boolean,
    default: false
  },
  baselineScore: {
    type: Number,
    default: 0
  },
  resumeProfile: {
    fullName: String,
    phone: String,
    email: String,
    links: [String],
    summary: String,
    education: [{
      institution: String,
      degree: String,
      field: String,
      year: String,
      score: String
    }],
    skills: [String],
    languages: [String],
    projects: [{
      title: String,
      techStack: [String],
      description: String,
      link: String
    }],
    experience: [{
      company: String,
      role: String,
      duration: String,
      description: String
    }],
    certifications: [String],
    selectedTemplate: {
      type: String,
      default: 'modern'
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', UserSchema);
