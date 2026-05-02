const BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export const api = {
  goals: {
    list: () => request<any[]>('/goals'),
    get: (id: number) => request<any>(`/goals/${id}`),
    create: (data: any) => request<any>('/goals', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => request<any>(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request<any>(`/goals/${id}`, { method: 'DELETE' }),
    reorder: (goal_ids: number[]) => request<{ success: boolean }>('/goals/reorder', { method: 'POST', body: JSON.stringify({ goal_ids }) }),
  },
  taskTemplates: {
    list: (goalId?: number) => request<any[]>(`/task-templates${goalId ? `?goal_id=${goalId}` : ''}`),
    get: (id: number) => request<any>(`/task-templates/${id}`),
    create: (data: any) => request<any>('/task-templates', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => request<any>(`/task-templates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request<any>(`/task-templates/${id}`, { method: 'DELETE' }),
    reorder: (goal_id: number, template_ids: number[]) =>
      request<{ success: boolean }>('/task-templates/reorder', { method: 'POST', body: JSON.stringify({ goal_id, template_ids }) }),
  },
  taskInstances: {
    list: (date?: string, goalId?: number) => {
      const params = new URLSearchParams();
      if (date) params.set('date', date);
      if (goalId) params.set('goal_id', String(goalId));
      const qs = params.toString();
      return request<any[]>(`/task-instances${qs ? `?${qs}` : ''}`);
    },
    get: (id: number) => request<any>(`/task-instances/${id}`),
    create: (data: any) => request<any>('/task-instances', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: any) => request<any>(`/task-instances/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) => request<any>(`/task-instances/${id}`, { method: 'DELETE' }),
    increment: (id: number, amount?: number) => request<any>(`/task-instances/${id}/increment`, { method: 'POST', body: JSON.stringify({ amount: amount || 1 }) }),
  },
  analytics: {
    get: () => request<any>('/analytics'),
  },
  hourlyLogs: {
    list: (date: string) => request<{ hour: number; text: string }[]>(`/hourly-logs?date=${encodeURIComponent(date)}`),
    save: (date: string, hour: number, text: string) =>
      request<{ success: boolean }>('/hourly-logs', { method: 'PUT', body: JSON.stringify({ date, hour, text }) }),
  },
  cachedTasks: {
    list: () => request<any[]>('/cached-tasks'),
    create: (title: string, color?: string) => request<any>('/cached-tasks', { method: 'POST', body: JSON.stringify({ title, color }) }),
    update: (id: number, title: string, color?: string) => request<any>(`/cached-tasks/${id}`, { method: 'PUT', body: JSON.stringify({ title, color }) }),
    delete: (id: number) => request<any>(`/cached-tasks/${id}`, { method: 'DELETE' }),
    reorder: (items: { id: number; sort_order: number }[]) => request<any>('/cached-tasks/reorder', { method: 'PUT', body: JSON.stringify(items) }),
  },
  prayerTimes: {
    get: (date: string) => request<{ date: string; fajr: string; dhuhr: string; asr: string; maghrib: string; isha: string }>(`/prayer-times?date=${encodeURIComponent(date)}`),
  },
  dailyMetrics: {
    list: (date: string) => request<{ metric_key: string; value_number: number | null; value_bool: number | null }[]>(`/daily-metrics?date=${encodeURIComponent(date)}`),
    save: (data: { date: string; metric_key: string; value_number?: number | null; value_bool?: boolean | null }) =>
      request<{ success: boolean }>('/daily-metrics', { method: 'PUT', body: JSON.stringify(data) }),
  },
};
