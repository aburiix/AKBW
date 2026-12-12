import httpClient from '../httpClient';
import { ENDP_ADMIN } from '../URLs';
import type { Level } from '@/shared/lib/access';

export interface IStaff {
  id: number;
  name: string;
  lastName: string;
  phone: string;
  login: string | null;
  level: Level;
  permissions: string[];
  is_owner: boolean;
  createdById: number | null;
  createdBy: { id: number; name: string; lastName: string } | null;
  createdAt: string;
}

export interface IStaffMeta {
  sections: { key: string; label: string }[];
  /** bölim → shu xodim bera oladigan eng yuqori huquq */
  grantable: Record<string, 'view' | 'edit'>;
  /** shu xodim bera oladigan darajalar */
  levels: Level[];
  presets: Record<'MANAGER' | 'WORKER', string[]>;
}

export interface IStaffInput {
  name: string;
  lastName: string;
  phone: string;
  level: Level;
  permissions: string[];
  password?: string;
  login?: string;
}

export const getStaff = async () =>
  (await httpClient.get(ENDP_ADMIN)).data as IStaff[];

export const getStaffMeta = async () =>
  (await httpClient.get(`${ENDP_ADMIN}/staff/meta`)).data as IStaffMeta;

export const createStaff = async (body: IStaffInput) =>
  (await httpClient.post(ENDP_ADMIN, body)).data as {
    ok: boolean;
    admin: IStaff;
  };

export const updateStaff = async (id: number, body: Partial<IStaffInput>) =>
  (await httpClient.put(`${ENDP_ADMIN}/${id}`, body)).data as {
    ok: boolean;
    admin: IStaff;
  };

export const deleteStaff = async (id: number) =>
  (await httpClient.delete(`${ENDP_ADMIN}/${id}`)).data;
