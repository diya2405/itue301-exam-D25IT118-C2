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

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel,
}) {
  const pillStyle = STATUS_COLOR_MAP[status] || {
    backgroundColor: '#f1f5f9',
    color: '#475569',
  };

  return (
    <div className="appointment-card">
      <div>
        <div className="appointment-header">
          <span className="appointment-no">{appointmentNo}</span>
          <span className="status-pill" style={pillStyle}>
            {status}
          </span>
          {visitType === 'video' && <span className="video-tag">VIDEO</span>}
        </div>

        <div className="appointment-doctor">{doctorName}</div>

        <div className="appointment-meta">
          <span>Date: {formatDateDDMMYYYY(date)}</span>
          <span>Time: {timeSlot}</span>
          <span>Visit: {visitType}</span>
        </div>
      </div>

      <div className="appointment-actions">
        <div className="fee-text">₹{fee}</div>
        {status === 'booked' && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => onCancel(appointmentNo)}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
