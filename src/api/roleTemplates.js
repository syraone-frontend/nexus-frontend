import api from '@/lib/http';

/** One role template with its context values and dimension requirements. GET /role-templates/{id} */
export async function getRoleTemplate(templateId) {
  const { data } = await api.get(`/role-templates/${encodeURIComponent(templateId)}`);
  return data;
}
