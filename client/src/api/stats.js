import { api } from './client';

export const fetchPublicStats = () => api.get('/stats/public').then((r) => r.data.data);
export const fetchMyStats = () => api.get('/stats/me').then((r) => r.data.data);