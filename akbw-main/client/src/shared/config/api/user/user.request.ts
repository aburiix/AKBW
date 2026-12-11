import httpClient from '../httpClient';
import {
  IUser,
  IUpdateUserRequest,
  IFamilyMember,
  IFamilyMemberInput,
} from './user.model';

export const userRequest = {
  getMe: async () => {
    const response = await httpClient.get<{ data: IUser; ok: boolean }>(
      '/user/me',
    );
    return response.data;
  },
  /** Akkauntni o'chirish (DELETE /user/me) */
  deleteMe: async () => {
    const response = await httpClient.delete<{ ok: boolean }>('/user/me');
    return response.data;
  },
  updateProfile: async (data: IUpdateUserRequest) => {
    const response = await httpClient.put<{
      message: string;
      data: IUser;
      ok: boolean;
    }>('/user/me', data);
    return response.data;
  },
  /** «Oilam» */
  getFamily: async () =>
    (
      await httpClient.get<{ ok: boolean; data: IFamilyMember[] }>(
        '/user/me/family',
      )
    ).data,
  createMember: async (data: IFamilyMemberInput) =>
    (
      await httpClient.post<{ ok: boolean; data: IFamilyMember }>(
        '/user/me/family',
        data,
      )
    ).data,
  updateMember: async (id: number, data: IFamilyMemberInput) =>
    (
      await httpClient.put<{ ok: boolean; data: IFamilyMember }>(
        `/user/me/family/${id}`,
        data,
      )
    ).data,
  deleteMember: async (id: number) =>
    (await httpClient.delete<{ ok: boolean }>(`/user/me/family/${id}`)).data,
};
