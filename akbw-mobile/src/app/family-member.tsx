import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { askPush } from '@/lib/push';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Chip, Label, Screen } from '@/components/ui';
import { api } from '@/lib/api';
import { AGE_LABEL } from '@/lib/audience';
import { memberAgeGroup } from '@/lib/family';
import { ageText, RELATION_LABEL, useFamilyStore, useMembers, type Member } from '@/lib/familyStore';
import { notifyError } from '@/lib/notify';
import { useT } from '@/lib/i18n';
import { DS, label, useColors, useStyles, type Palette } from '@/lib/theme';
import type { FamilyMemberInput, FamilyRelation } from '@/lib/types';

const RELATIONS: FamilyRelation[] = ['SPOUSE', 'CHILD', 'PARENT', 'OTHER'];
const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const num = (s: string) => (s.trim() ? Number(s) : null);
const str = (v: number | null | undefined) => (v ? String(v) : '');
const digits = (v: string, n: number) => v.replace(/\D/g, '').slice(0, n);

/**
 * «Oilam» a'zosi: /family-member?key=new | self | <id>.
 * «Men» uchun ism, jins va tug'ilgan sana profildan olinadi — faqat o'lchamlar.
 */
export default function FamilyMemberScreen() {
  const t = useT();
  const c = useColors();
  const s = useStyles(mk);
  const nav = useNavigation();
  const { key } = useLocalSearchParams<{ key?: string }>();
  const { all } = useMembers();
  const load = useFamilyStore((st) => st.load);
  const member: Member | null = useMemo(() => all.find((m) => m.key === key) ?? null, [all, key]);
  const self = key === 'self';

  const [name, setName] = useState(member?.name ?? '');
  const [relation, setRelation] = useState<FamilyRelation | null>(member?.relation ?? null);
  const [gender, setGender] = useState<'FEMALE' | 'MALE' | null>(member?.gender ?? null);
  const [month, setMonth] = useState(str(member?.birth_month));
  const [year, setYear] = useState(str(member?.birth_year));
  const [height, setHeight] = useState(str(member?.height_cm));
  const [chest, setChest] = useState(str(member?.chest_cm));
  const [waist, setWaist] = useState(str(member?.waist_cm));
  const [hips, setHips] = useState(str(member?.hips_cm));
  const [clothing, setClothing] = useState(member?.clothing_size ?? '');
  const [shoe, setShoe] = useState(member?.shoe_size ?? '');
  const [fold, setFold] = useState(!!(member?.clothing_size || member?.shoe_size || member?.chest_cm));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    nav.setOptions({ title: self ? t('MEN') : member ? member.name.toUpperCase() : t("YANGI A'ZO") });
  }, [nav, self, member, t]);

  const preview = year.length === 4 && gender ? { gender, birth_year: Number(year), birth_month: num(month) } : null;
  const group = preview ? memberAgeGroup(preview) : null;
  const kid = group && group !== 'ADULT';
  const inputProps = { placeholderTextColor: c.mute2, keyboardAppearance: c.scheme } as const;
  const thisYear = new Date().getFullYear();
  const canSave = self || (!!name.trim() && !!gender && Number(year) >= 1920 && Number(year) <= thisYear);

  const save = async () => {
    const measures: FamilyMemberInput = {
      height_cm: num(height),
      chest_cm: num(chest),
      waist_cm: num(waist),
      hips_cm: num(hips),
      clothing_size: clothing || null,
      shoe_size: shoe.trim() || null,
    };
    const data: FamilyMemberInput = self
      ? { ...measures, name: member?.name || t('Men'), gender: member!.gender }
      : { ...measures, name: name.trim(), relation, gender: gender!, birth_year: Number(year), birth_month: num(month) };
    setBusy(true);
    try {
      if (member?.id) await api.updateMember(member.id, data);
      else await api.createMember(self ? { ...data, is_self: true } : data);
      await load();
      router.back();
      // oila profili bor — mos yangi kiyimlar haqida xabar beraylikmi?
      setTimeout(() => void askPush('family'), 600);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert(t("«{name}» ro'yxatdan o'chirilsinmi?", { name: member?.name ?? '' }), undefined, [
      { text: t('Bekor'), style: 'cancel' },
      {
        text: t("O'chirish"),
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteMember(member!.id!);
            await load();
            router.back();
          } catch (e) {
            notifyError(e);
          }
        },
      },
    ]);

  const cm = (v: string, set: (v: string) => void, title: string) => (
    <View style={[s.field, { flex: 1, flexBasis: 0, minWidth: 0 }]}>
      <Label size={10}>{title}</Label>
      <TextInput value={v} onChangeText={(x) => set(digits(x, 3))} keyboardType="number-pad" style={[s.input, { textAlign: 'center', paddingHorizontal: 8, minWidth: 0 }]} {...inputProps} />
    </View>
  );

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {self ? (
            <Text style={s.hint}>{t('Jins va tug\'ilgan sana — profilingizdan olinadi.')}</Text>
          ) : (
            <>
              <View style={s.field}>
                <Label>{t('Ismi')} *</Label>
                <TextInput value={name} onChangeText={setName} maxLength={40} placeholder="Ali" style={s.input} {...inputProps} />
              </View>
              <View style={s.field}>
                <Label>{t('Kim bo\'ladi')}</Label>
                <View style={s.wrap}>
                  {RELATIONS.map((r) => (
                    <Chip key={r} label={t(RELATION_LABEL[r]!)} active={relation === r} onPress={() => setRelation(relation === r ? null : r)} />
                  ))}
                </View>
              </View>
              <View style={s.field}>
                <Label>{t('Jinsi')} *</Label>
                <View style={s.wrap}>
                  <Chip label={t('Qiz / Ayol')} active={gender === 'FEMALE'} onPress={() => setGender('FEMALE')} />
                  <Chip label={t("O'g'il / Erkak")} active={gender === 'MALE'} onPress={() => setGender('MALE')} />
                </View>
              </View>
              <View style={s.field}>
                <Label>{t("Tug'ilgan oy va yil")} *</Label>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput value={month} onChangeText={(v) => setMonth(digits(v, 2))} placeholder={t('Oy')} keyboardType="number-pad" style={[s.input, s.center]} {...inputProps} />
                  <TextInput value={year} onChangeText={(v) => setYear(digits(v, 4))} placeholder={t('Yil')} keyboardType="number-pad" style={[s.input, s.center, { flex: 1.4 }]} {...inputProps} />
                </View>
                {preview && group && (
                  <Text style={s.hint}>
                    → {ageText(preview, t)} · {t('«{group}» kiyimlari', { group: t(AGE_LABEL[group]) })}
                  </Text>
                )}
              </View>
            </>
          )}

          <View style={s.field}>
            <Label>{t("Bo'yi, sm")}</Label>
            <TextInput value={height} onChangeText={(v) => setHeight(digits(v, 3))} placeholder="128" keyboardType="number-pad" style={s.input} {...inputProps} />
            {kid && <Text style={s.hint}>{t("Bolalar kiyimi bo'y bo'yicha tanlanadi — eng muhim o'lchov.")}</Text>}
          </View>

          <Pressable onPress={() => setFold((v) => !v)} style={s.fold}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: c.text, fontSize: 16 }}>{t("O'lchamlar")}</Text>
              <Text style={{ color: c.mute, fontSize: 12 }}>{t('ixtiyoriy · aniqroq tavsiya uchun')}</Text>
            </View>
            <Text style={{ color: c.mute, fontSize: 16 }}>{fold ? '▴' : '▾'}</Text>
          </Pressable>
          {fold && (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {cm(chest, setChest, `${t("Ko'krak")}, ${t('sm')}`)}
                {cm(waist, setWaist, `${t('Bel')}, ${t('sm')}`)}
                {cm(hips, setHips, `${t('Son')}, ${t('sm')}`)}
              </View>
              <View style={s.field}>
                <Label>{t("Kiyim o'lchami")}</Label>
                <View style={s.wrap}>
                  {LETTERS.map((l) => (
                    <Chip key={l} label={l} active={clothing === l} onPress={() => setClothing(clothing === l ? '' : l)} />
                  ))}
                </View>
              </View>
              <View style={s.field}>
                <Label>{t('Poyabzal')}</Label>
                <TextInput value={shoe} onChangeText={(v) => setShoe(v.replace(/[^\d.,]/g, '').slice(0, 4))} placeholder="31" keyboardType="decimal-pad" style={s.input} {...inputProps} />
              </View>
            </>
          )}

          {!!member?.measured_by && (
            <View style={s.badge}>
              <Text style={[label(10), { color: c.star }]}>✦ {t("AKBW o'lchagan")}</Text>
            </View>
          )}

          <Button title={t('Saqlash')} loading={busy} disabled={!canSave} onPress={save} style={{ marginTop: 8 }} />
          {!!member?.id && !self && <Button title={t("O'chirish")} variant="ghost" onPress={remove} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const mk = (c: Palette) =>
  StyleSheet.create({
    field: { gap: 10 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    hint: { color: c.mute, fontSize: 14, lineHeight: 20, marginLeft: 6 },
    center: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'center', paddingHorizontal: 8 },
    fold: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line },
    badge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: c.star },
    input: {
      height: DS.input,
      borderRadius: 999,
      backgroundColor: c.s1,
      borderWidth: 1,
      borderColor: c.line2,
      paddingHorizontal: 22,
      fontSize: 16,
      color: c.text,
    },
  });
