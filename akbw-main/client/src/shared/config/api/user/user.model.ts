export interface IUser {
  id: string;
  /** loyiha egasi (telefoni ega-admin raqami bilan bir xil) */
  is_owner?: boolean;
  phone: string;
  name: string;
  lastName: string;
  gender: string;
  profile_picture: string;
  createdAt: string;
  updatedAt: string;
  reviews?: any[];
  orders?: any[];
  referralCode?: string;
  birthDate?: string | null;
  region?: string | null;
  district?: string | null;
  email?: string | null;
  /** byudjet: qulay narx toifalari (bo'sh — hammasi) */
  budget_tiers?: ('BUDGET' | 'MID' | 'PREMIUM')[];
}

export interface IUpdateUserRequest {
  name?: string;
  lastName?: string;
  gender?: string;
  phone?: string;
  profile_picture?: string;
  birthDate?: string;
  region?: string;
  district?: string;
  email?: string;
  budget_tiers?: ('BUDGET' | 'MID' | 'PREMIUM')[];
}

export type FamilyRelation = 'SPOUSE' | 'CHILD' | 'PARENT' | 'OTHER';

/** «Oilam» a'zosi (is_self — mijozning o'zi) */
export interface IFamilyMember {
  id: number;
  is_self: boolean;
  name: string;
  relation: FamilyRelation | null;
  gender: 'FEMALE' | 'MALE';
  birth_year: number | null;
  birth_month: number | null;
  height_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  clothing_size: string | null;
  shoe_size: string | null;
  /** "AKBW" — VIP menejer o'lchagan */
  measured_by: string | null;
  measured_at: string | null;
}

export type IFamilyMemberInput = Partial<
  Omit<IFamilyMember, 'id' | 'measured_by' | 'measured_at'>
>;
