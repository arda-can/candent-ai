import api from './api';

export interface Appointment {
  id: number;
  patient_id: number;
  patient_name: string;
  appointment_date: string;
  status: 'pending' | 'completed' | 'cancelled';
  notes?: string;
}

export const appointmentService = {
  /**
   * Get all doctor's appointments
   * @param status - Filter by status: pending, completed, cancelled
   */
  getAppointments: async (status?: string): Promise<Appointment[]> => {
    try {
      const params: Record<string, any> = {};
      if (status) {
        params.status = status;
      }

      const response = await api.get('/api/appointments', { params });
      return response.data || [];
    } catch (error) {
      console.error('Failed to fetch appointments:', error);
      throw error;
    }
  },

  /**
   * Create new appointment
   * @param patientId - Patient ID
   * @param appointmentDate - ISO format date string: "2026-05-10T14:30:00"
   * @param notes - Optional notes
   */
  createAppointment: async (
    patientId: number,
    appointmentDate: string,
    notes?: string
  ): Promise<Appointment> => {
    try {
      const response = await api.post('/api/appointments', {
        patient_id: patientId,
        appointment_date: appointmentDate,
        notes: notes || null,
      });

      return response.data.appointment;
    } catch (error) {
      console.error('Failed to create appointment:', error);
      throw error;
    }
  },

  /**
   * Update appointment status or notes
   * @param appointmentId - Appointment ID
   * @param status - New status (pending, completed, cancelled)
   * @param notes - Updated notes
   */
  updateAppointment: async (
    appointmentId: number,
    status?: string,
    notes?: string
  ): Promise<Appointment> => {
    try {
      const payload: any = {};
      if (status) payload.status = status;
      if (notes !== undefined) payload.notes = notes;

      const response = await api.put(`/api/appointments/${appointmentId}`, payload);
      return response.data.appointment;
    } catch (error) {
      console.error('Failed to update appointment:', error);
      throw error;
    }
  },

  /**
   * Delete/Cancel appointment
   * @param appointmentId - Appointment ID
   */
  deleteAppointment: async (appointmentId: number): Promise<void> => {
    try {
      await api.delete(`/api/appointments/${appointmentId}`);
    } catch (error) {
      console.error('Failed to delete appointment:', error);
      throw error;
    }
  },
};
