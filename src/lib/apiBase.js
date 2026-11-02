// API base URL, shared by the signed-in client (http.js) and the public one
// (publicHttp.js).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://nexus.syra.global/api/v1').trim();
export const API_ROOT_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
