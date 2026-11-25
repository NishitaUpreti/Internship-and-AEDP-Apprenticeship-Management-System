const express = require('express');
const router = express.Router();
const authRoutes = require('./authRoutes');
const opportunityRoutes = require('./opportunityRoutes');
const applicationRoutes = require('./applicationRoutes');
const hourRoutes = require('./hourRoutes');
const agreementRoutes = require('./agreementRoutes');
const creditRoutes = require('./creditRoutes');
const evaluationRoutes = require('./evaluationRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const resumeRoutes = require('./resumeRoutes');
const institutionalRoutes = require('./institutionalRoutes');
const certificateRoutes = require('./certificateRoutes');
const accessRequestRoutes = require('./accessRequestRoutes');
const adminRoutes = require('./adminRoutes');

// Mount Authentication & Authorization routes (Issue 1, 2, 3)
router.use('/auth', authRoutes);
router.use('/access-requests', accessRequestRoutes);
router.use('/admin', adminRoutes);

// Mount Opportunities & Applications modules (Milestone 2)
router.use('/opportunities', opportunityRoutes);
router.use('/applications', applicationRoutes);

// Mount Internship Lifecycle modules (Milestone 3)
router.use('/hours', hourRoutes);
router.use('/agreements', agreementRoutes);
router.use('/credits', creditRoutes);
router.use('/evaluations', evaluationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/resumes', resumeRoutes);
router.use('/institutional', institutionalRoutes);
router.use('/certificates', certificateRoutes);

// Test API endpoint for frontend communication
router.get('/test', (req, res) => {
    res.status(200).json({ message: 'Frontend-Backend communication successful!' });
});

module.exports = router;
