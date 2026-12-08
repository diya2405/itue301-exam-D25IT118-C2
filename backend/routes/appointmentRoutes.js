const express = require('express');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');
const { NEXT_STATUS_MAP } = require('../utils/constants');

const router = express.Router();

const generateAppointmentNo = () => {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findDoctorProfileForUser(userId) {
  const doctorUser = await User.findById(userId).select('name role');
  if (!doctorUser) return null;
  return Doctor.findOne({
    name: new RegExp(`^${escapeRegex(doctorUser.name.trim())}$`, 'i'),
  });
}

// POST /api/v1/appointments (Patient only)
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, timeSlot, visitType } = req.body;
      const date = req.normalizedDate;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor) {
        return res.status(400).json({
          success: false,
          message: 'Selected doctor does not exist.',
        });
      }

      if (!doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'Selected doctor is currently unavailable.',
        });
      }

      const existingClash = await Appointment.findOne({
        doctorId,
        date,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (existingClash) {
        return res.status(409).json({
          success: false,
          message: 'This time slot is already booked for the selected doctor.',
        });
      }

      // Compute fee on server; ignore any fee supplied by client
      const computedFee =
        visitType === 'video'
          ? Math.round(doctor.consultationFee * 0.8)
          : doctor.consultationFee;

      const appointment = await Appointment.create({
        appointmentNo: generateAppointmentNo(),
        patientId: req.user.id,
        doctorId,
        date,
        timeSlot,
        visitType,
        fee: computedFee,
        status: 'booked',
      });

      await appointment.populate('doctorId', 'name specialization');

      // Fire-and-forget asynchronous reminder event
      appointmentEvents.emit('appointment-booked', {
        appointmentNo: appointment.appointmentNo,
        doctorName: doctor.name,
        date: date.toISOString().split('T')[0],
        timeSlot,
      });

      return res.status(201).json({
        success: true,
        message: 'Appointment booked successfully.',
        data: appointment,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/v1/appointments/my (Patient only)
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/appointments (Doctor only - list only the logged-in doctor's appointments)
router.get('/', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const doctorProfile = await findDoctorProfileForUser(req.user.id);
    if (!doctorProfile) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const appointments = await Appointment.find({ doctorId: doctorProfile._id })
      .sort({ date: -1, timeSlot: 1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/cancel (Owner only)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status "${appointment.status}".`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/v1/appointments/:id/status (Doctor only - forward-only workflow)
router.patch(
  '/:id/status',
  authGuard,
  authorize('doctor'),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid appointment ID format.',
        });
      }

      const appointment = await Appointment.findById(id);
      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: 'Appointment not found.',
        });
      }

      const doctorProfile = await findDoctorProfileForUser(req.user.id);
      if (
        !doctorProfile ||
        appointment.doctorId.toString() !== doctorProfile._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only update appointments assigned to you.',
        });
      }

      const expectedNextStatus = NEXT_STATUS_MAP[appointment.status];
      if (!expectedNextStatus) {
        return res.status(400).json({
          success: false,
          message: `Appointment with status "${appointment.status}" cannot be advanced further.`,
        });
      }

      if (req.body?.status !== undefined && req.body.status !== expectedNextStatus) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from "${appointment.status}" to "${req.body.status}". Expected "${expectedNextStatus}".`,
        });
      }

      appointment.status = expectedNextStatus;
      await appointment.save();
      await appointment.populate('doctorId', 'name specialization');

      return res.status(200).json({
        success: true,
        message: `Appointment status updated to "${expectedNextStatus}".`,
        data: appointment,
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
