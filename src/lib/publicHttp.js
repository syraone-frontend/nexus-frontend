import axios from 'axios';
import { API_BASE_URL } from './apiBase';

// Client for endpoints that need no sign-in (shared report links). It has
// none of http.js's interceptors on purpose: no Authorization header, and a
// 401 must not send an anonymous visitor to /login.
export const publicApi = axios.create({ baseURL: API_BASE_URL });
