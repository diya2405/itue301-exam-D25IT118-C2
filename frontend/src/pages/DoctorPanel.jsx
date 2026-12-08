import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function DoctorPanel() {
  const { role } = useAuth();

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  return (
    <div className="container">
      <div className="card">
        <h1>Doctor Consultation Panel</h1>
        <p className="subtitle">
          Welcome to the MediSlot doctor workspace.
        </p>

        <div className="empty-box">
          Appointment status updates (booked → checked-in → in-consultation → completed)
          will be managed here.
        </div>
      </div>
    </div>
  );
}
