const db = require('../config/database');
const env = require('../config/env');
const emailService = require('../services/emailService');
const { resolveLabId } = require('../middleware/auth');
const { generateTenantNumber } = require('../utils/tenantId');

exports.getAllOrders = async (req, res) => {
  try {
    const { status, payment_status, search, page = 1, limit = 10, dateFrom, dateTo } = req.query;
    const labId = resolveLabId(req, req.query.lab_id);
    const offset = (page - 1) * limit;

    let baseQuery = `FROM patient_test_orders o
                     LEFT JOIN patients p ON o.patient_id = p.id
                     LEFT JOIN doctors d ON o.doctor_id = d.id
                     LEFT JOIN labs l ON o.lab_id = l.id`;
    let whereClause = ' WHERE 1=1';
    let params = [];

    if (labId) {
      whereClause += ' AND o.lab_id = ?';
      params.push(labId);
    }

    if (status) {
      whereClause += ' AND o.status = ?';
      params.push(status);
    }
    if (payment_status) {
      whereClause += ' AND o.payment_status = ?';
      params.push(payment_status);
    }
    if (search) {
      whereClause += ' AND (o.order_number LIKE ? OR p.name LIKE ? OR p.patient_code LIKE ? OR d.name LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (dateFrom) {
      whereClause += ' AND DATE(o.created_at) >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ' AND DATE(o.created_at) <= ?';
      params.push(dateTo);
    }

    const [countResult] = await db.query(`SELECT COUNT(*) as total ${baseQuery} ${whereClause}`, params);
    const total = countResult[0].total;

    const dataQuery = `SELECT o.*, p.name as patient_name, p.patient_code, d.name as doctor_name, l.name as lab_name ${baseQuery} ${whereClause} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const [orders] = await db.query(dataQuery, params);

    res.json({
      data: orders,
      total: total,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const labId = req.lab_id;
    let query = `SELECT o.*, p.name as patient_name, p.patient_code, p.age, p.gender, p.phone,
                     d.name as doctor_name, d.specialization,
                     u.full_name as created_by_name
              FROM patient_test_orders o
              LEFT JOIN patients p ON o.patient_id = p.id
              LEFT JOIN doctors d ON o.doctor_id = d.id
              LEFT JOIN users u ON o.created_by = u.id
              WHERE o.id = ?`;
    const params = [req.params.id];

    if (labId) {
      query += ' AND o.lab_id = ?';
      params.push(labId);
    }

    const [orders] = await db.query(query, params);

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const [items] = await db.query(
      `SELECT 
         oi.*, 
         t.unit as master_unit, 
         t.normal_range as master_normal_range,
         tr.result_value, 
         tr.result_text, 
         tr.unit, 
         tr.normal_range, 
         tr.status as result_status, 
         tr.remarks
       FROM patient_test_order_items oi
       LEFT JOIN tests t ON oi.test_id = t.id
       LEFT JOIN test_results tr ON oi.id = tr.order_item_id
       WHERE oi.order_id = ?`,
      [req.params.id]
    );

    const [payments] = await db.query(
      `SELECT p.*, u.full_name as received_by_name
       FROM payments p
       LEFT JOIN users u ON p.received_by = u.id
       WHERE p.order_id = ?`,
      [req.params.id]
    );

    res.json({
      ...orders[0],
      items,
      payments
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createOrder = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const { patient_id, doctor_id, priority, notes, tests, discount = 0 } = req.body;
    const lab_id = resolveLabId(req, req.body.lab_id);

    if (!lab_id) {
      await connection.rollback();
      return res.status(400).json({ error: 'Lab ID is required' });
    }
    if (!patient_id) {
      await connection.rollback();
      return res.status(400).json({ error: 'Patient is required' });
    }

    if (!tests || !Array.isArray(tests) || tests.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Please include at least one test in the order.' });
    }

    const [labRows] = await connection.query('SELECT name FROM labs WHERE id = ?', [lab_id]);
    if (labRows.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Invalid lab' });
    }

    // Calculate total
    const total_amount = tests.reduce((sum, test) => sum + (parseFloat(test.price) || 0), 0);

    // Retry a few times in case of a rare concurrent unique-constraint collision on order_number.
    let orderId, orderNumber, lastError;
    for (let attempt = 0; attempt < 5; attempt++) {
      orderNumber = await generateTenantNumber(connection, {
        labId: lab_id,
        labName: labRows[0].name,
        table: 'patient_test_orders',
        column: 'order_number',
        segment: 'ORD'
      });

      try {
        const [orderResult] = await connection.query(
          `INSERT INTO patient_test_orders (order_number, patient_id, doctor_id, priority, total_amount, discount, notes, created_by, lab_id) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderNumber, patient_id, doctor_id, priority, total_amount, discount, notes, req.user.id, lab_id]
        );
        orderId = orderResult.insertId;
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

    // Insert order items
    for (const test of tests) {
      await connection.query(
        'INSERT INTO patient_test_order_items (order_id, test_id, test_name, price, lab_id) VALUES (?, ?, ?, ?, ?)',
        [orderId, test.id, test.name, test.price, lab_id]
      );
    }
    await connection.commit();

    res.status(201).json({ 
      message: 'Order created successfully', 
      id: orderId, 
      order_number: orderNumber 
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A duplicate order number was generated. Please retry.' });
    }
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};

exports.updateOrder = async (req, res) => {
  try {
    const { doctor_id, priority, discount, notes } = req.body;
    const labId = req.lab_id;

    let orderQuery = 'SELECT total_amount, paid_amount FROM patient_test_orders WHERE id = ?';
    const orderParams = [req.params.id];
    if (labId) {
      orderQuery += ' AND lab_id = ?';
      orderParams.push(labId);
    }
    const [orderRows] = await db.query(orderQuery, orderParams);
    if (orderRows.length === 0) {
      return res.status(404).json({ error: 'Order not found or you do not have permission to update it.' });
    }

    const totalAmount = parseFloat(orderRows[0].total_amount);
    const paidAmount = parseFloat(orderRows[0].paid_amount);
    const newDiscount = discount !== undefined && discount !== null ? parseFloat(discount) : 0;

    if (isNaN(newDiscount) || newDiscount < 0 || newDiscount > totalAmount) {
      return res.status(400).json({ error: 'Discount must be between 0 and the order total.' });
    }

    const finalAmount = totalAmount - newDiscount;
    let payment_status = 'partial';
    if (paidAmount <= 0) {
      payment_status = 'unpaid';
    } else if (paidAmount >= finalAmount) {
      payment_status = 'paid';
    }

    let query = `UPDATE patient_test_orders SET doctor_id = ?, priority = ?, discount = ?, notes = ?, payment_status = ? WHERE id = ?`;
    const params = [doctor_id || null, priority || 'normal', newDiscount, notes || null, payment_status, req.params.id];

    if (labId) {
      query += ' AND lab_id = ?';
      params.push(labId);
    }

    const [result] = await db.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found or you do not have permission to update it.' });
    }

    res.json({ message: 'Order updated successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteOrder = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const labId = req.lab_id;

    let checkQuery = 'SELECT id FROM patient_test_orders WHERE id = ?';
    const checkParams = [req.params.id];
    if (labId) {
      checkQuery += ' AND lab_id = ?';
      checkParams.push(labId);
    }
    const [orderRows] = await connection.query(checkQuery, checkParams);
    if (orderRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Order not found or you do not have permission to delete it.' });
    }

    // `payments.order_id` has no cascading FK, so payments must be removed explicitly.
    // Order items and their test results cascade automatically via FK ON DELETE CASCADE.
    await connection.query('DELETE FROM payments WHERE order_id = ?', [req.params.id]);
    await connection.query('DELETE FROM patient_test_orders WHERE id = ?', [req.params.id]);

    await connection.commit();
    res.json({ message: 'Order and all related data permanently deleted' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const labId = req.lab_id;
    let query = 'UPDATE patient_test_orders SET status = ? WHERE id = ?';
    const params = [status, req.params.id];

    if (labId) {
      query += ' AND lab_id = ?';
      params.push(labId);
    }

    const [result] = await db.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found or you do not have permission to update it.' });
    }

    // Respond immediately so the UI updates without waiting on email delivery.
    res.json({ message: 'Order status updated successfully' });

    // Best-effort report email on completion; must never block or fail the request.
    if (status.toUpperCase() === 'COMPLETED') {
      (async () => {
        try {
          let orderDetailsQuery = `SELECT o.order_number, p.email, p.name as patient_name
                                   FROM patient_test_orders o
                                   JOIN patients p ON o.patient_id = p.id
                                   WHERE o.id = ?`;
          const orderDetailsParams = [req.params.id];

          if (labId) {
            orderDetailsQuery += ' AND o.lab_id = ?';
            orderDetailsParams.push(labId);
          }

          const [orderDetails] = await db.query(orderDetailsQuery, orderDetailsParams);

          if (orderDetails.length > 0 && orderDetails[0].email) {
            const order = orderDetails[0];
            const reportUrl = `${env.appUrl}/orders/${req.params.id}`;
            await emailService.sendReportEmail(order.email, order.patient_name, order.order_number, reportUrl);
          }
        } catch (emailError) {
          console.error('Failed to send report email:', emailError.message);
        }
      })();
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.addPayment = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const { order_id, amount, payment_method, transaction_id, notes } = req.body;

    // Validate the order (and lab ownership) before inserting any payment.
    let orderQuery = 'SELECT total_amount, discount, paid_amount FROM patient_test_orders WHERE id = ?';
    const orderParams = [order_id];

    if (req.lab_id) {
      orderQuery += ' AND lab_id = ?';
      orderParams.push(req.lab_id);
    }

    const [order] = await connection.query(orderQuery, orderParams);

    if (order.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Order not found or you do not have permission to access it.' });
    }

    // Insert payment
    await connection.query(
      'INSERT INTO payments (order_id, amount, payment_method, transaction_id, notes, received_by) VALUES (?, ?, ?, ?, ?, ?)',
      [order_id, amount, payment_method, transaction_id, notes, req.user.id]
    );

    const newPaidAmount = parseFloat(order[0].paid_amount) + parseFloat(amount);
    const finalAmount = parseFloat(order[0].total_amount) - parseFloat(order[0].discount);

    let payment_status = 'partial';
    if (newPaidAmount >= finalAmount) {
      payment_status = 'paid';
    } else if (newPaidAmount === 0) {
      payment_status = 'unpaid';
    }

    await connection.query(
      'UPDATE patient_test_orders SET paid_amount = ?, payment_status = ? WHERE id = ?',
      [newPaidAmount, payment_status, order_id]
    );

    await connection.commit();

    res.status(201).json({ message: 'Payment added successfully' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};

exports.getAllPayments = async (req, res) => {
  try {
    const { search, payment_method, dateFrom, dateTo, page = 1, limit = 10 } = req.query;
    const labId = resolveLabId(req, req.query.lab_id);
    const offset = (page - 1) * limit;

    const baseQuery = `FROM payments pay
                       LEFT JOIN patient_test_orders o ON pay.order_id = o.id
                       LEFT JOIN patients p ON o.patient_id = p.id
                       LEFT JOIN doctors d ON o.doctor_id = d.id
                       LEFT JOIN labs l ON o.lab_id = l.id
                       LEFT JOIN users u ON pay.received_by = u.id`;
    let whereClause = ' WHERE 1=1';
    const params = [];

    if (labId) {
      whereClause += ' AND o.lab_id = ?';
      params.push(labId);
    }
    if (payment_method) {
      whereClause += ' AND pay.payment_method = ?';
      params.push(payment_method);
    }
    if (search) {
      whereClause += ' AND (o.order_number LIKE ? OR p.name LIKE ? OR p.patient_code LIKE ? OR pay.transaction_id LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (dateFrom) {
      whereClause += ' AND DATE(pay.payment_date) >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ' AND DATE(pay.payment_date) <= ?';
      params.push(dateTo);
    }

    // Aggregate summary across the whole filtered set (not just the page)
    const [summaryRows] = await db.query(
      `SELECT COUNT(*) as total_count, COALESCE(SUM(pay.amount), 0) as total_amount,
              COALESCE(SUM(CASE WHEN pay.payment_method = 'cash' THEN pay.amount ELSE 0 END), 0) as cash_amount,
              COALESCE(SUM(CASE WHEN pay.payment_method = 'card' THEN pay.amount ELSE 0 END), 0) as card_amount,
              COALESCE(SUM(CASE WHEN pay.payment_method = 'upi' THEN pay.amount ELSE 0 END), 0) as upi_amount,
              COALESCE(SUM(CASE WHEN pay.payment_method = 'bank_transfer' THEN pay.amount ELSE 0 END), 0) as bank_transfer_amount,
              COALESCE(SUM(CASE WHEN pay.payment_method = 'insurance' THEN pay.amount ELSE 0 END), 0) as insurance_amount
       ${baseQuery} ${whereClause}`,
      params
    );

    const total = summaryRows[0].total_count;

    const dataQuery = `SELECT pay.id, pay.order_id, pay.amount, pay.payment_method, pay.payment_date,
                              pay.transaction_id, pay.notes,
                              o.order_number, o.total_amount as order_total, o.discount as order_discount,
                              o.paid_amount as order_paid, o.payment_status as order_payment_status,
                              p.name as patient_name, p.patient_code,
                              d.name as doctor_name,
                              l.name as lab_name,
                              u.full_name as received_by_name
                       ${baseQuery} ${whereClause}
                       ORDER BY pay.payment_date DESC LIMIT ? OFFSET ?`;
    const dataParams = [...params, parseInt(limit), parseInt(offset)];

    const [payments] = await db.query(dataQuery, dataParams);

    res.json({
      data: payments,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      summary: {
        totalAmount: summaryRows[0].total_amount,
        totalCount: summaryRows[0].total_count,
        cash: summaryRows[0].cash_amount,
        card: summaryRows[0].card_amount,
        upi: summaryRows[0].upi_amount,
        bank_transfer: summaryRows[0].bank_transfer_amount,
        insurance: summaryRows[0].insurance_amount
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Recomputes an order's paid_amount/payment_status from its current payments. Must run inside
// the caller's transaction so it stays consistent with whatever payment change triggered it.
async function recalculateOrderPayments(connection, orderId) {
  const [[order]] = await connection.query('SELECT total_amount, discount FROM patient_test_orders WHERE id = ?', [orderId]);
  if (!order) return;

  const [[sumRow]] = await connection.query('SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments WHERE order_id = ?', [orderId]);
  const paidAmount = parseFloat(sumRow.total_paid);
  const finalAmount = parseFloat(order.total_amount) - parseFloat(order.discount);

  let payment_status = 'partial';
  if (paidAmount <= 0) {
    payment_status = 'unpaid';
  } else if (paidAmount >= finalAmount) {
    payment_status = 'paid';
  }

  await connection.query('UPDATE patient_test_orders SET paid_amount = ?, payment_status = ? WHERE id = ?', [paidAmount, payment_status, orderId]);
}

exports.updatePayment = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const { amount, payment_method, transaction_id, notes } = req.body;
    const labId = req.lab_id;

    if (!amount || parseFloat(amount) <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Amount must be greater than 0' });
    }

    let checkQuery = 'SELECT order_id FROM payments WHERE id = ?';
    const checkParams = [req.params.id];
    if (labId) {
      checkQuery += ' AND lab_id = ?';
      checkParams.push(labId);
    }
    const [paymentRows] = await connection.query(checkQuery, checkParams);
    if (paymentRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Payment not found or you do not have permission to update it.' });
    }

    await connection.query(
      'UPDATE payments SET amount = ?, payment_method = ?, transaction_id = ?, notes = ? WHERE id = ?',
      [amount, payment_method, transaction_id, notes, req.params.id]
    );

    await recalculateOrderPayments(connection, paymentRows[0].order_id);
    await connection.commit();

    res.json({ message: 'Payment updated successfully' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};

exports.deletePayment = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const labId = req.lab_id;

    let checkQuery = 'SELECT order_id FROM payments WHERE id = ?';
    const checkParams = [req.params.id];
    if (labId) {
      checkQuery += ' AND lab_id = ?';
      checkParams.push(labId);
    }
    const [paymentRows] = await connection.query(checkQuery, checkParams);
    if (paymentRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Payment not found or you do not have permission to delete it.' });
    }

    await connection.query('DELETE FROM payments WHERE id = ?', [req.params.id]);
    await recalculateOrderPayments(connection, paymentRows[0].order_id);
    await connection.commit();

    res.json({ message: 'Payment permanently deleted' });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: error.message });
  } finally {
    connection.release();
  }
};
