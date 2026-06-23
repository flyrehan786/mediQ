const express = require('express');
const router = express.Router();
const { auth, authorize, superAdminOnly } = require('../middleware/auth');
const db = require('../config/database');
const { version } = require('../package.json');

// API status / health
router.get('/', async (req, res) => {
  let database = { connected: false };

  try {
    const [rows] = await db.query(
      'SELECT 1 AS ok, NOW() AS serverTime, DATABASE() AS name'
    );
    database = {
      connected: true,
      name: rows[0].name,
      serverTime: rows[0].serverTime
    };
  } catch (error) {
    database = {
      connected: false,
      error: error.message
    };
  }

  res.json({
    status: database.connected ? 'OK' : 'DEGRADED',
    message: 'Laboratory Management System API is running',
    version,
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.floor(process.uptime()),
    database,
    endpoints: {
      login: '/api/auth/login',
      patients: '/api/patients',
      doctors: '/api/doctors',
      tests: '/api/tests',
      orders: '/api/orders',
      dashboard: '/api/dashboard/stats'
    },
    timestamp: new Date().toISOString()
  });
});

// Controllers
const authController = require('../controllers/authController');
const patientController = require('../controllers/patientController');
const doctorController = require('../controllers/doctorController');
const testController = require('../controllers/testController');
const testCategoryController = require('../controllers/testCategoryController');
const orderController = require('../controllers/orderController');
const resultController = require('../controllers/resultController');
const dashboardController = require('../controllers/dashboardController');
const userController = require('../controllers/userController');
const labController = require('../controllers/labController');
const superAdminController = require('../controllers/superAdminController');

// Auth routes
router.post('/auth/register-lab', authController.registerLab);
router.post('/auth/login', authController.login);
router.get('/auth/profile', auth, authController.getProfile);

// Patient routes
router.get('/patients/all', auth, patientController.getAllPatientsForDropdown);
router.get('/patients', auth, patientController.getAllPatients);
router.get('/patients/:id', auth, patientController.getPatientById);
router.post('/patients', auth, patientController.createPatient);
router.put('/patients/:id', auth, patientController.updatePatient);
router.delete('/patients/:id', auth, authorize('admin'), patientController.deletePatient);

// Doctor routes
router.get('/doctors/all', auth, doctorController.getAllDoctorsForDropdown);
router.get('/doctors', auth, doctorController.getAllDoctors);
router.get('/doctors/:id', auth, doctorController.getDoctorById);
router.post('/doctors', auth, authorize('admin', 'receptionist'), doctorController.createDoctor);
router.put('/doctors/:id', auth, authorize('admin', 'receptionist'), doctorController.updateDoctor);
router.delete('/doctors/:id', auth, authorize('admin'), doctorController.deleteDoctor);

// Test routes
router.get('/tests', auth, testController.getAllTests);
router.get('/tests/:id', auth, testController.getTestById);
router.post('/tests', auth, authorize('admin'), testController.createTest);
router.put('/tests/:id', auth, authorize('admin'), testController.updateTest);
router.delete('/tests/:id', auth, authorize('admin'), testController.deleteTest);

// Test Category routes
router.get('/test-categories/all', auth, testCategoryController.getAllCategoriesForDropdown);
router.get('/test-categories', auth, testCategoryController.getAllCategories);
router.post('/test-categories', auth, authorize('admin', 'receptionist'), testCategoryController.createCategory);
router.put('/test-categories/:id', auth, authorize('admin', 'receptionist'), testCategoryController.updateCategory);
router.delete('/test-categories/:id', auth, authorize('admin', 'receptionist'), testCategoryController.deleteCategory);

// Order routes
router.get('/orders', auth, orderController.getAllOrders);
router.get('/orders/:id', auth, orderController.getOrderById);
router.post('/orders', auth, orderController.createOrder);
router.put('/orders/:id/status', auth, orderController.updateOrderStatus);
router.post('/payments', auth, orderController.addPayment);

// Result routes
router.post('/results', auth, authorize('admin', 'lab_technician'), resultController.addResult);
router.put('/results/:id', auth, authorize('admin', 'lab_technician'), resultController.updateResult);
router.put('/results/:id/verify', auth, authorize('admin', 'lab_technician'), resultController.verifyResult);
router.get('/results/order/:orderId', auth, resultController.getResultsByOrder);

// Dashboard routes
router.get('/dashboard/stats', auth, dashboardController.getDashboardStats);

// User Management routes (Admin only)
router.get('/users', auth, authorize('admin'), userController.getAllUsers);
router.get('/users/:id', auth, authorize('admin'), userController.getUserById);
router.post('/users', auth, authorize('admin'), userController.createUser);
router.put('/users/:id', auth, authorize('admin'), userController.updateUser);
router.delete('/users/:id', auth, authorize('admin'), userController.deleteUser);

// Lab routes
router.get('/labs', auth, authorize('admin'), labController.getAllLabs);
router.delete('/users/:id/permanent', auth, authorize('admin'), userController.permanentDeleteUser);
router.patch('/users/:id/toggle-status', auth, authorize('admin'), userController.toggleUserStatus);
router.post('/users/:id/change-password', auth, userController.changePassword);

// =====================================================================
// Platform super admin routes (super_admin only)
// =====================================================================
router.get('/admin/stats', auth, superAdminOnly, superAdminController.getStats);

router.get('/admin/labs', auth, superAdminOnly, superAdminController.getAllLabs);
router.get('/admin/labs/:id', auth, superAdminOnly, superAdminController.getLabById);
router.patch('/admin/labs/:id/status', auth, superAdminOnly, superAdminController.updateLabStatus);

router.get('/admin/users', auth, superAdminOnly, superAdminController.getAllUsers);
router.post('/admin/users', auth, superAdminOnly, superAdminController.createUser);
router.put('/admin/users/:id', auth, superAdminOnly, superAdminController.updateUser);
router.patch('/admin/users/:id/toggle-status', auth, superAdminOnly, superAdminController.toggleUserStatus);
router.delete('/admin/users/:id', auth, superAdminOnly, superAdminController.deleteUser);

module.exports = router;
