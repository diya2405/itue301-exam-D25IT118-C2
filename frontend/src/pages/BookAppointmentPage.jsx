import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedConfirmation, setBookedConfirmation] = useState(null);

  useEffect(() => {
    let active = true;

    async function fetchDoctors() {
      try {
        setLoadingDoctors(true);
        const res = await apiRequest('/doctors');
        if (!active) return;
        const list = res.data || [];
        setDoctors(list);
        if (list.length > 0) {
          const firstAvailable = list.find((d) => d.isAvailable) || list[0];
          setDoctorId(firstAvailable._id);
        }
      } catch {
        if (active) {
          setError('Unable to load doctors list. Please try again.');
        }
      } finally {
        if (active) setLoadingDoctors(false);
      }
    }

    fetchDoctors();
    return () => {
      active = false;
    };
  }, []);

  // Derived during render from selected doctor and visitType (not stored in separate state)
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedConfirmation(null);
    setSubmitting(true);

    try {
      const res = await apiRequest('/appointments', {
        method: 'POST',
        token,
        body: { doctorId, date, timeSlot, visitType },
      });

      setBookedConfirmation(res.data);
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="card">
        <h1>Book an Appointment</h1>
        <p className="subtitle">
          Choose your doctor, preferred date, slot, and visit mode (20% off for video visits).
        </p>

        {loadingDoctors ? (
          <div className="loading-box">Loading available doctors…</div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <div className="alert alert-error">{error}</div>}

            {bookedConfirmation && (
              <div className="alert alert-success">
                Appointment confirmed! Your Appointment No is{' '}
                <strong>{bookedConfirmation.appointmentNo}</strong> (Fee: ₹
                {bookedConfirmation.fee}).
              </div>
            )}

            <div className="form-group">
              <label htmlFor="doctor">Select Doctor</label>
              <select
                id="doctor"
                className="form-control"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
              >
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="date">Appointment Date</label>
              <input
                id="date"
                type="date"
                className="form-control"
                value={date}
                min={getTodayDateString()}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="timeSlot">Time Slot</label>
              <select
                id="timeSlot"
                className="form-control"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                required
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Visit Type</label>
              <div className="radio-group">
                <label
                  className={`radio-option ${visitType === 'in-person' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="visitType"
                    value="in-person"
                    checked={visitType === 'in-person'}
                    onChange={(e) => setVisitType(e.target.value)}
                  />
                  In-Person (100%)
                </label>

                <label
                  className={`radio-option ${visitType === 'video' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="visitType"
                    value="video"
                    checked={visitType === 'video'}
                    onChange={(e) => setVisitType(e.target.value)}
                  />
                  Video Consultation (20% off)
                </label>
              </div>
            </div>

            <div className="fee-banner">
              <span>Payable fee: ₹{payableFee}</span>
              {selectedDoctor && (
                <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>
                  Base fee ₹{selectedDoctor.consultationFee}
                  {visitType === 'video' ? ' × 80%' : ''}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting || !doctorId}>
              {submitting ? 'Booking...' : 'Confirm Appointment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
