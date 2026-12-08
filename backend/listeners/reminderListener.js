const appointmentEvents = require('../events/appointmentEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload || {};
    console.log(
      `[REMINDER] start | ${new Date().toISOString()} | Appointment ${appointmentNo} with ${doctorName} on ${date} at ${timeSlot}`
    );

    // Simulate asynchronous SMS reminder dispatch taking 2 seconds
    await delay(2000);

    console.log(
      `[REMINDER] done  | ${new Date().toISOString()} | SMS reminder sent for ${appointmentNo}`
    );
  } catch (err) {
    console.error(
      `[REMINDER] error | ${new Date().toISOString()} | Failed to send reminder:`,
      err.message
    );
  }
});
