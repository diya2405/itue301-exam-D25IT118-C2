const mongoose = require('mongoose');
const { ALLOWED_TIME_SLOTS, ALLOWED_VISIT_TYPES } = require('../utils/constants');

const parseUtcMidnightDate = (dateInput) => {
  if (!dateInput || typeof dateInput !== 'string') return null;

  const isoDateMatch = dateInput.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]);
    const day = Number(isoDateMatch[3]);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    if (
      utcDate.getUTCFullYear() !== year ||
      utcDate.getUTCMonth() !== month - 1 ||
      utcDate.getUTCDate() !== day
    ) {
      return null;
    }
    return utcDate;
  }

  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType = 'in-person' } = req.body;

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid doctorId is required.',
    });
  }

  const normalizedDate = parseUtcMidnightDate(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'A valid appointment date (YYYY-MM-DD) is required.',
    });
  }

  const now = new Date();
  const todayUtcMidnight = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  );

  if (normalizedDate < todayUtcMidnight) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.',
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}`,
    });
  }

  if (!ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed types: ${ALLOWED_VISIT_TYPES.join(', ')}`,
    });
  }

  req.normalizedDate = normalizedDate;
  req.body.visitType = visitType;
  return next();
};

module.exports = validateAppointment;
