import { api } from "../api/api";
import type { Password, User } from "../types/user";

export async function getUserById(id: string | number) {
  const response = await api.get<User>(`/users/${id}`);
  return response.data;
}

export async function createUser(data: User) {
  return api.post("/users", data);
}

export async function resetPassword(token: string, data: Password) {
  return api.put("/users/reset-password", data, { params: { token } });
}
