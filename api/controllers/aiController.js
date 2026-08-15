const https = require('https');
const db = require('../config/database');
const env = require('../config/env');

// ---------------------------------------------------------------------------
// Fetch a rich snapshot of the lab's data to feed as context to the AI
// ---------------------------------------------------------------------------
async function buildLabContext(lab_id) {
  const [[statsRow]] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM patients  WHERE lab_id = ? AND is_active = TRUE)  AS total_patients,
       (SELECT COUNT(*) FROM doctors   WHERE lab_id = ? AND is_active = TRUE)  AS total_doctors,
       (SELECT COUNT(*) FROM tests     WHERE lab_id = ? AND is_active = TRUE)  AS total_tests,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ?)             AS total_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND status = 'pending')           AS pending_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND status = 'completed')         AS completed_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND status = 'in_progress')       AS inprogress_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND status = 'cancelled')         AS cancelled_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND payment_status = 'paid')      AS paid_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND payment_status = 'unpaid')    AS unpaid_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE lab_id = ? AND payment_status = 'partial')   AS partial_orders,
       (SELECT COALESCE(SUM(amount),0) FROM payments pay JOIN patient_test_orders o ON pay.order_id = o.id WHERE o.lab_id = ?) AS total_revenue,
       (SELECT COALESCE(SUM(amount),0) FROM payments pay JOIN patient_test_orders o ON pay.order_id = o.id WHERE o.lab_id = ? AND MONTH(pay.payment_date)=MONTH(NOW()) AND YEAR(pay.payment_date)=YEAR(NOW())) AS revenue_this_month,
       (SELECT COALESCE(SUM(amount),0) FROM payments pay JOIN patient_test_orders o ON pay.order_id = o.id WHERE o.lab_id = ? AND DATE(pay.payment_date)=CURDATE()) AS revenue_today
    `,
    Array(15).fill(lab_id)
  );

  // Recent 5 orders
  const [recentOrders] = await db.query(
    `SELECT o.order_number, p.name AS patient_name, o.status, o.payment_status,
            (o.total_amount - o.discount) AS net_amount, o.created_at
     FROM patient_test_orders o
     JOIN patients p ON o.patient_id = p.id
     WHERE o.lab_id = ?
     ORDER BY o.created_at DESC LIMIT 5`,
    [lab_id]
  );

  // Top 5 tests by order frequency
  const [topTests] = await db.query(
    `SELECT t.name, COUNT(oi.id) AS times_ordered
     FROM patient_test_order_items oi
     JOIN tests t ON oi.test_id = t.id
     JOIN patient_test_orders o ON oi.order_id = o.id
     WHERE o.lab_id = ?
     GROUP BY t.id ORDER BY times_ordered DESC LIMIT 5`,
    [lab_id]
  );

  // Payment method breakdown
  const [methodBreakdown] = await db.query(
    `SELECT pay.payment_method, COALESCE(SUM(pay.amount),0) AS total
     FROM payments pay
     JOIN patient_test_orders o ON pay.order_id = o.id
     WHERE o.lab_id = ?
     GROUP BY pay.payment_method`,
    [lab_id]
  );

  return { statsRow, recentOrders, topTests, methodBreakdown };
}

// ---------------------------------------------------------------------------
// Convert DB snapshot into a readable text block for the AI system prompt
// ---------------------------------------------------------------------------
function formatContext({ statsRow, recentOrders, topTests, methodBreakdown }) {
  const s = statsRow;
  const fmt = n => parseFloat(n || 0).toFixed(2);

  let ctx = `
=== LAB DATABASE SNAPSHOT (live data) ===

PATIENTS & STAFF
- Total active patients : ${s.total_patients}
- Total active doctors  : ${s.total_doctors}
- Total active tests    : ${s.total_tests}

ORDERS
- Total orders          : ${s.total_orders}
- Pending               : ${s.pending_orders}
- In Progress           : ${s.inprogress_orders}
- Completed             : ${s.completed_orders}
- Cancelled             : ${s.cancelled_orders}

PAYMENTS
- Payment status — Paid : ${s.paid_orders}  |  Partial : ${s.partial_orders}  |  Unpaid : ${s.unpaid_orders}
- Revenue today         : Rs.${fmt(s.revenue_today)}
- Revenue this month    : Rs.${fmt(s.revenue_this_month)}
- Total revenue (all)   : Rs.${fmt(s.total_revenue)}

PAYMENT METHOD BREAKDOWN
${methodBreakdown.map(m => `- ${m.payment_method.toUpperCase()}: Rs.${fmt(m.total)}`).join('\n') || '- No payments yet'}

RECENT 5 ORDERS
${recentOrders.map(o =>
  `- ${o.order_number} | ${o.patient_name} | Status: ${o.status} | Payment: ${o.payment_status} | Amount: Rs.${fmt(o.net_amount)} | Date: ${new Date(o.created_at).toLocaleDateString()}`
).join('\n') || '- No orders yet'}

TOP 5 TESTS BY FREQUENCY
${topTests.map(t => `- ${t.name} (ordered ${t.times_ordered} times)`).join('\n') || '- No test data yet'}
`;

  return ctx.trim();
}

// ---------------------------------------------------------------------------
// Fetch platform-wide snapshot for the Super Admin
// ---------------------------------------------------------------------------
async function buildPlatformContext() {
  const [[s]] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM labs)                                                        AS total_labs,
       (SELECT COUNT(*) FROM labs WHERE status = 'approved')                             AS approved_labs,
       (SELECT COUNT(*) FROM labs WHERE status = 'pending')                              AS pending_labs,
       (SELECT COUNT(*) FROM labs WHERE status = 'rejected')                             AS rejected_labs,
       (SELECT COUNT(*) FROM patients  WHERE is_active = TRUE)                           AS total_patients,
       (SELECT COUNT(*) FROM doctors   WHERE is_active = TRUE)                           AS total_doctors,
       (SELECT COUNT(*) FROM tests     WHERE is_active = TRUE)                           AS total_tests,
       (SELECT COUNT(*) FROM patient_test_orders)                                        AS total_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE status = 'pending')               AS pending_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE status = 'completed')             AS completed_orders,
       (SELECT COUNT(*) FROM patient_test_orders WHERE payment_status = 'unpaid')        AS unpaid_orders,
       (SELECT COALESCE(SUM(amount),0) FROM payments)                                    AS total_revenue,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE MONTH(payment_date)=MONTH(NOW()) AND YEAR(payment_date)=YEAR(NOW())) AS revenue_this_month,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE DATE(payment_date)=CURDATE()) AS revenue_today,
       (SELECT COUNT(*) FROM users WHERE is_active = TRUE)                               AS total_users
    `
  );

  const [topLabs] = await db.query(
    `SELECT l.name, COUNT(o.id) AS order_count, COALESCE(SUM(p.amount),0) AS revenue
     FROM labs l
     LEFT JOIN patient_test_orders o ON o.lab_id = l.id
     LEFT JOIN payments p ON p.order_id = o.id
     GROUP BY l.id ORDER BY revenue DESC LIMIT 5`
  );

  return { s, topLabs };
}

function formatPlatformContext({ s, topLabs }) {
  const fmt = n => parseFloat(n || 0).toFixed(2);
  return `
=== MEDIQ PLATFORM SNAPSHOT — SUPER ADMIN VIEW (live data) ===

LABORATORIES
- Total labs       : ${s.total_labs}
- Approved         : ${s.approved_labs}
- Pending approval : ${s.pending_labs}
- Rejected         : ${s.rejected_labs}

PLATFORM-WIDE ENTITIES
- Total patients   : ${s.total_patients}
- Total doctors    : ${s.total_doctors}
- Total tests      : ${s.total_tests}
- Total users      : ${s.total_users}

ORDERS (ALL LABS)
- Total orders     : ${s.total_orders}
- Pending          : ${s.pending_orders}
- Completed        : ${s.completed_orders}
- Unpaid           : ${s.unpaid_orders}

REVENUE (ALL LABS)
- Today            : Rs.${fmt(s.revenue_today)}
- This month       : Rs.${fmt(s.revenue_this_month)}
- All time         : Rs.${fmt(s.total_revenue)}

TOP 5 LABS BY REVENUE
${topLabs.map(l => `- ${l.name}: Rs.${fmt(l.revenue)} (${l.order_count} orders)`).join('\n') || '- No data yet'}
`.trim();
}

// ---------------------------------------------------------------------------
// Call Gemini Flash REST API (no SDK needed — pure HTTPS)
// ---------------------------------------------------------------------------
function callGemini(systemContext, userQuestion, apiKey) {
  return new Promise((resolve, reject) => {
    const systemPrompt = `You are an intelligent assistant for MediQ, a medical laboratory management system.
You have access to the following real-time data from the lab's database. Use it to answer questions accurately and concisely.
Only answer questions related to the lab's operations, patients, orders, payments, tests, doctors, or statistics.
If a question is outside this domain, politely redirect the user.
Do NOT make up numbers; always use the data provided below.
Format monetary values with the "Rs." prefix.
Keep answers concise and friendly.

${systemContext}`;

    const requestBody = JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }]
      },
      contents: [
        { role: 'user', parts: [{ text: userQuestion }] }
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 512
      }
    });

    const options = {
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(requestBody)
      }
    };

    const request = https.request(options, (response) => {
      let data = '';
      response.on('data', chunk => { data += chunk; });
      response.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            return reject(new Error(parsed.error.message || 'Gemini API error'));
          }
          const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) return reject(new Error('Empty response from Gemini'));
          resolve(text.trim());
        } catch (e) {
          reject(new Error('Failed to parse Gemini response'));
        }
      });
    });

    request.on('error', reject);
    request.write(requestBody);
    request.end();
  });
}

// ---------------------------------------------------------------------------
// Route handler  POST /api/ai/ask
// ---------------------------------------------------------------------------
exports.askAi = async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question is required' });
    }
    if (question.trim().length > 500) {
      return res.status(400).json({ error: 'Question too long (max 500 chars)' });
    }

    const apiKey = env.gemini.apiKey;
    console.log('[AI] Received question:', question);
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
      return res.status(503).json({
        error: 'AI feature is not configured. Please add your GEMINI_API_KEY to the backend .env file. Get a free key at https://aistudio.google.com'
      });
    }

    let contextText;
    if (req.isSuperAdmin) {
      const contextData = await buildPlatformContext();
      contextText = formatPlatformContext(contextData);
    } else {
      const contextData = await buildLabContext(req.lab_id);
      contextText = formatContext(contextData);
    }

    const answer = await callGemini(contextText, question.trim(), apiKey);

    res.json({ answer });
  } catch (error) {
    console.error('[AI] Error:', error.message);
    res.status(500).json({ error: 'AI request failed: ' + error.message });
  }
};
