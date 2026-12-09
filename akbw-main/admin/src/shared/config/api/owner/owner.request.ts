import {
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import httpClient from '../httpClient';

/** Loyiha egasi: Touch ID / Face ID (passkey) */
const ENDP = '/owner';

export interface OwnerPasskey {
  id: number;
  device_name: string;
  createdAt: string;
  last_used_at: string | null;
}
export interface OwnerAuditItem {
  id: number;
  action: string;
  target: string;
  ip: string;
  user_agent: string;
  createdAt: string;
}

/** Shu qurilmani (Mac — Touch ID) ega kaliti sifatida ulash */
export async function registerOwnerPasskey(deviceName: string) {
  const { options, challenge_id } = (
    await httpClient.post(`${ENDP}/passkey/register/options`)
  ).data;
  const response = await startRegistration({ optionsJSON: options });
  return (
    await httpClient.post(`${ENDP}/passkey/register/verify`, {
      challenge_id,
      response,
      device_name: deviceName,
    })
  ).data as { ok: boolean; message: string };
}

/** Touch ID bilan admin panelga kirish */
export async function ownerLoginAdmin() {
  const opt = (await httpClient.post(`${ENDP}/login/options`)).data;
  if (!opt.ok)
    throw Object.assign(new Error(opt.message), { response: { data: opt } });
  const { options, challenge_id } = opt;
  const response = await startAuthentication({ optionsJSON: options });
  return (
    await httpClient.post(`${ENDP}/login/verify`, {
      challenge_id,
      response,
      target: 'admin',
    })
  ).data;
}

export const ownerPasskeysRequest = async (): Promise<OwnerPasskey[]> =>
  (await httpClient.get(`${ENDP}/passkeys`)).data.data;
export const ownerDeletePasskeyRequest = async (id: number) =>
  (await httpClient.delete(`${ENDP}/passkeys/${id}`)).data;
export const ownerAuditRequest = async (): Promise<OwnerAuditItem[]> =>
  (await httpClient.get(`${ENDP}/audit`)).data.data;

/** Brauzer passkey ni qo'llaydimi */
export const passkeySupported = () =>
  typeof window !== 'undefined' && !!window.PublicKeyCredential;

/** Google Sheets ulanishi (faqat ega) */
export const ownerSheetsStatus = async (): Promise<{
  connected: boolean;
  hint: string | null;
}> => (await httpClient.get(`${ENDP}/sheets`)).data;
export const ownerSheetsSave = async (url: string) =>
  (await httpClient.put(`${ENDP}/sheets`, { url })).data as {
    message: string;
  };
export const ownerSheetsSync = async () =>
  (await httpClient.post(`${ENDP}/sheets/sync`)).data as { message: string };
