import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

export default function DoctorPanel() {
  const { token, role, logout } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;
    let active = true;
    async function loadQueue() {
      try {
        const res = await apiRequest('/appointments', { token });
        if (active) setAppointments(res.data || []);
      } catch (err) {
        if (err.status === 401) {
          logout();
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadQueue();
    return () => {
      active = false;
    };
  }, [token, role, logout]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const handleAdvanceStatus = async (id) => {
    setMessage('');
    try {
      const res = await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        token,
      });
      const updated = res.data;
      setAppointments((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setMessage(`Updated ${updated.appointmentNo} to "${updated.status}"`);
    } catch (err) {
      setMessage(err.message || 'Failed to update status');
    }
  };

  return (
    <div className="container">
      <div className="card">
        <h1>Doctor Consultation Panel</h1>
        <p className="subtitle">
          Manage patient visit progression (booked → checked-in → in-consultation → completed).
        </p>

        {message && <div className="alert alert-success">{message}</div>}

        {loading ? (
          <div className="loading-box">Loading clinic queue…</div>
        ) : appointments.length === 0 ? (
          <div className="empty-box">
            Status updates queue is ready. No active appointments found yet.
          </div>
        ) : (
          <div className="appointments-grid">
            {appointments.map((appt) => {
              const nextStatus = NEXT_STATUS[appt.status];
              return (
                <div key={appt._id} className="appointment-card">
                  <div>
                    <div className="appointment-header">
                      <span className="appointment-no">{appt.appointmentNo}</span>
                      <span className="status-pill" style={{ backgroundColor: '#e2e8f0' }}>
                        {appt.status}
                      </span>
                    </div>
                    <div className="appointment-doctor">
                      Patient: {appt.patientId?.name || 'Patient'} — {appt.doctorId?.name}
                    </div>
                    <div className="appointment-meta">
                      <span>Slot: {appt.timeSlot}</span>
                      <span>Type: {appt.visitType}</span>
                    </div>
                  </div>
                  {nextStatus && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleAdvanceStatus(appt._id)}
                    >
                      Move to {nextStatus}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
