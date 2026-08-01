const db = require('../config/database');
const { resolveLabId } = require('../middleware/auth');
const { generateTenantNumber } = require('../utils/tenantId');

exports.getAllAppointments = async (req, res) => {
  try {
    const { search, status, doctor_id, patient_id, dateFrom, dateTo, page = 1, limit = 10 } = req.query;
    const labId = resolveLabId(req, req.query.lab_id);
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE a.is_active = TRUE';
    const params = [];

    if (labId) {
      whereClause += ' AND a.lab_id = ?';
      params.push(labId);
    }
    if (search) {
      whereClause += ' AND (a.appointment_code LIKE ? OR p.name LIKE ? OR d.name LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    if (status) {
      whereClause += ' AND a.status = ?';
      params.push(status);
    }
    if (doctor_id) {
      whereClause += ' AND a.doctor_id = ?';
      params.push(doctor_id);
    }
    if (patient_id) {
      whereClause += ' AND a.patient_id = ?';
      params.push(patient_id);
    }
    if (dateFrom) {
      whereClause += ' AND a.appointment_date >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ' AND a.appointment_date <= ?';
      params.push(dateTo);
    }

    const dataQuery = `
      SELECT a.*, p.name AS patient_name, p.phone AS patient_phone,
             d.name AS doctor_name, d.specialization AS doctor_specialization,
             l.name AS lab_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN labs l ON a.lab_id = l.id
      ${whereClause}
      ORDER BY a.appointment_date DESC, a.appointment_time DESC
      LIMIT ? OFFSET ?`;
    const [appointments] = await db.query(dataQuery, [...params, parseInt(limit), parseInt(offset)]);

    const countQuery = `
      SELECT COUNT(*) as total
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctors d ON a.doctor_id = d.id
      ${whereClause}`;
    const [countResult] = await db.query(countQuery, params);

    res.json({
      data: appointments,
      total: countResult[0].total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getAppointmentById = async (req, res) => {
  try {
    const labId = req.lab_id;
    let query = `
      SELECT a.*, p.name AS patient_name, p.phone AS patient_phone,
             d.name AS doctor_name, d.specialization AS doctor_specialization
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN doctors d ON a.doctor_id = d.id
      WHERE a.id = ?`;
    const params = [req.params.id];

    if (labId) {
      query += ' AND a.lab_id = ?';
      params.push(labId);
    }

    const [appointments] = await db.query(query, params);

    if (appointments.length === 0) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    res.json(appointments[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createAppointment = async (req, res) => {
  try {
    const { patient_id, doctor_id, appointment_date, appointment_time, reason, notes } = req.body;
    const lab_id = resolveLabId(req, req.body.lab_id);

    if (!lab_id) {
      return res.status(400).json({ error: 'Lab ID is required' });
    }
    if (!patient_id || !doctor_id || !appointment_date || !appointment_time) {
      return res.status(400).json({ error: 'Patient, doctor, date and time are required' });
    }

    const [labRows] = await db.query('SELECT name FROM labs WHERE id = ?', [lab_id]);
    if (labRows.length === 0) {
      return res.status(400).json({ error: 'Invalid lab' });
    }

    // Patient and doctor must both belong to the same lab as the appointment.
    const [[patientRow]] = await db.query('SELECT id FROM patients WHERE id = ? AND lab_id = ? AND is_active = TRUE', [patient_id, lab_id]);
    if (!patientRow) {
      return res.status(400).json({ error: 'Invalid patient' });
    }
    const [[doctorRow]] = await db.query('SELECT id FROM doctors WHERE id = ? AND lab_id = ? AND is_active = TRUE', [doctor_id, lab_id]);
    if (!doctorRow) {
      return res.status(400).json({ error: 'Invalid doctor' });
    }

    let result, appointmentCode, lastError;
    for (let attempt = 0; attempt < 5; attempt++) {
      appointmentCode = await generateTenantNumber(db, {
        labId: lab_id,
        labName: labRows[0].name,
        table: 'appointments',
        column: 'appointment_code',
        segment: 'APT'
      });

      try {
        [result] = await db.query(
          `INSERT INTO appointments (appointment_code, lab_id, patient_id, doctor_id, appointment_date, appointment_time, reason, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [appointmentCode, lab_id, patient_id, doctor_id, appointment_date, appointment_time, reason, notes]
        );
        lastError = null;
        break;
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
          lastError = error;
          continue;
        }
        throw error;
      }
    }

    if (lastError) throw lastError;

    res.status(201).json({ message: 'Appointment scheduled successfully', id: result.insertId, appointment_code: appointmentCode });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A duplicate appointment code was generated. Please retry.' });
    }
    res.status(500).json({ error: error.message });
  }
};

exports.updateAppointment = async (req, res) => {
  try {
    const { patient_id, doctor_id, appointment_date, appointment_time, reason, notes } = req.body;
    const labId = req.lab_id;

    if (!patient_id || !doctor_id || !appointment_date || !appointment_time) {
      return res.status(400).json({ error: 'Patient, doctor, date and time are required' });
    }

    let query = `UPDATE appointments SET patient_id = ?, doctor_id = ?, appointment_date = ?,
                 appointment_time = ?, reason = ?, notes = ? WHERE id = ?`;
    const params = [patient_id, doctor_id, appointment_date, appointment_time, reason, notes, req.params.id];

    if (labId) {
      query += ' AND lab_id = ?';
      params.push(labId);
    }

    const [result] = await db.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Appointment not found or you do not have permission to update it.' });
    }

    res.json({ message: 'Appointment updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const labId = req.lab_id;
    const validStatuses = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    let query = 'UPDATE appointments SET status = ? WHERE id = ?';
    const params = [status, req.params.id];

    if (labId) {
      query += ' AND lab_id = ?';
      params.push(labId);
    }

    const [result] = await db.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Appointment not found or you do not have permission to update it.' });
    }

    res.json({ message: 'Appointment status updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteAppointment = async (req, res) => {
  try {
    const labId = req.lab_id;
    let query = 'UPDATE appointments SET is_active = FALSE WHERE id = ?';
    const params = [req.params.id];

    if (labId) {
      query += ' AND lab_id = ?';
      params.push(labId);
    }

    const [result] = await db.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Appointment not found or you do not have permission to delete it.' });
    }

    res.json({ message: 'Appointment cancelled successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
