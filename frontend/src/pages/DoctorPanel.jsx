import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const STATUS_COLOR_MAP = {
  booked: { backgroundColor: '#dbeafe', color: '#1d4ed8' },
  'checked-in': { backgroundColor: '#ccfbf1', color: '#0f766e' },
  'in-consultation': { backgroundColor: '#ffedd5', color: '#c2410c' },
  completed: { backgroundColor: '#dcfce7', color: '#15803d' },
  cancelled: { backgroundColor: '#f1f5f9', color: '#475569' },
};

function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '';
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput);
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export default function DoctorPanel() {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;
    let active = true;

    async function loadAppointments() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest('/appointments', { token });
        if (active) {
          setAppointments(res.data || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (active) {
          setError(err.message || 'Unable to load clinic appointments.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAppointments();
    return () => {
      active = false;
    };
  }, [token, role, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const handleAdvanceStatus = async (appt) => {
    const nextStatus = NEXT_STATUS_MAP[appt.status];
    if (!nextStatus) return;

    setError('');
    setStatusMessage('');
    setUpdatingId(appt._id);

    try {
      const res = await apiRequest(`/appointments/${appt._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });

      const updated = res.data;
      setAppointments((prev) =>
        prev.map((item) => (item._id === updated._id ? { ...item, status: updated.status } : item))
      );
      setStatusMessage(
        `Appointment ${updated.appointmentNo} moved to "${updated.status}".`
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Failed to update appointment status.');
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <div className="container">
      <div className="card">
        <h1>Doctor Consultation Panel</h1>
        <p className="subtitle">
          {user?.name ? `${user.name} — ` : ''}Manage your patients&apos; visit progression (booked → checked-in → in-consultation → completed).
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {statusMessage && <div className="alert alert-success">{statusMessage}</div>}

        {loading ? (
          <div className="loading-box">Loading clinic appointments…</div>
        ) : appointments.length === 0 ? (
          <div className="empty-box">No appointments scheduled yet.</div>
        ) : (
          <div className="appointments-grid">
            {appointments.map((appt) => {
              const nextStatus = NEXT_STATUS_MAP[appt.status];
              const pillStyle = STATUS_COLOR_MAP[appt.status] || {
                backgroundColor: '#f1f5f9',
                color: '#475569',
              };

              return (
                <div key={appt._id} className="appointment-card">
                  <div>
                    <div className="appointment-header">
                      <span className="appointment-no">{appt.appointmentNo}</span>
                      <span className="status-pill" style={pillStyle}>
                        {appt.status}
                      </span>
                      {appt.visitType === 'video' && <span className="video-tag">VIDEO</span>}
                    </div>

                    <div className="appointment-doctor">
                      Patient: {appt.patientId?.name || 'Patient'} — {appt.doctorId?.name || 'Doctor'}
                    </div>

                    <div className="appointment-meta">
                      <span>Date: {formatDateDDMMYYYY(appt.date)}</span>
                      <span>Time: {appt.timeSlot}</span>
                      <span>Visit: {appt.visitType}</span>
                      <span>Fee: ₹{appt.fee}</span>
                    </div>
                  </div>

                  <div className="appointment-actions">
                    {nextStatus && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={updatingId === appt._id}
                        onClick={() => handleAdvanceStatus(appt)}
                      >
                        {updatingId === appt._id ? 'Updating...' : `Move to ${nextStatus}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
