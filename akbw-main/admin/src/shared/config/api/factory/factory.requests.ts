import httpClient from '../httpClient';
import {
  FactoryStatus,
  ICreateFactory,
  IFactory,
  IFactoryListResponse,
  IssuedCredentials,
} from './factory.model';
import { ENDP_FACTORY } from '../URLs';

export const createFactoryRequest = async (
  factory: ICreateFactory,
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.post(ENDP_FACTORY, factory)).data;
};

export const getFactoriesRequest = async (): Promise<IFactoryListResponse> => {
  return (await httpClient.get(ENDP_FACTORY)).data;
};

export const updateFactoryRequest = async (
  id: number,
  factory: ICreateFactory,
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.patch(`${ENDP_FACTORY}/${id}`, factory)).data;
};

export const deleteFactoryRequest = async (
  id: number,
): Promise<{ ok: boolean }> => {
  return (await httpClient.delete(`${ENDP_FACTORY}/${id}`)).data;
};

/** Arizani tasdiqlash / rad etish / bloklash */
export const setFactoryStatusRequest = async (
  id: number,
  status: FactoryStatus,
  reason?: string,
): Promise<{
  ok: boolean;
  factory: IFactory;
  credentials?: IssuedCredentials;
}> => {
  return (
    await httpClient.patch(`${ENDP_FACTORY}/${id}/status`, { status, reason })
  ).data;
};

/** Login-parolni qayta yaratib SMS bilan yuborish */
export const resendCredentialsRequest = async (
  id: number,
): Promise<{ ok: boolean; credentials: IssuedCredentials }> => {
  return (await httpClient.post(`${ENDP_FACTORY}/${id}/credentials`)).data;
};

/** Verifikatsiya: komissiya şartnomasi imzolandi / bekor */
export const setFactoryContractRequest = async (
  id: number,
  body: { signed: boolean; number?: string },
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.patch(`${ENDP_FACTORY}/${id}/contract`, body)).data;
};
