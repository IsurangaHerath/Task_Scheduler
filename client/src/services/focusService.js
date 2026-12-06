import api from './api';

const focusService = {
    // Save a finished focus session
    recordSession: async ({ taskId = null, startedAt, durationMinutes }) => {
        const response = await api.post('/focus/sessions', { taskId, startedAt, durationMinutes });
        return response.data;
    },

    // { todayMinutes, todaySessions, weekMinutes, days: [{date, minutes}], topTasks: [...] }
    getStats: async () => {
        const response = await api.get('/focus/stats');
        return response.data;
    },
};

export default focusService;
