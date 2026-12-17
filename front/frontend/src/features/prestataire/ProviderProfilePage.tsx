// Profil professionnel du prestataire — informations publiques, photo recadrée,
// réalisations, adresse physique, disponibilité, identification KYC et mot de passe.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, EyeOff, ImagePlus, MapPin, ShieldCheck, Trash2 } from 'lucide-react';
import { profileApi, providersApi, usersApi, type ProviderProfile } from '../../api/endpoints';
import { Button, PageHeader, Spinner } from '../../components/ui';
import { StatusBadge } from '../client-particulier/client-ui';
import { CONGO_CITIES } from '@shared/geo';
import { useAvatarUrl } from '../../common/hooks/useAvatarUrl';
import './prestataire.css';

function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <div className="error-msg">{children}</div>;
}
function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Erreur inconnue';
}
function displayName(p: ProviderProfile | null): string {
  if (!p) return 'Profil';
  return `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.businessName || p.publicId || 'Profil';
}
function initials(first?: string | null, last?: string | null): string {
  const a = (first ?? '').trim().charAt(0);
  const b = (last ?? '').trim().charAt(0);
  return (a + b).toUpperCase() || 'P';
}

const CROP_FRAME = 256;

export function ProviderProfilePage() {
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [me, setMe] = useState<any>(null);
  const [publicForm, setPublicForm] = useState({
    isVisible: true,
    fullName: '',
    professionalTitle: '',
    businessName: '',
    specialty: '',
    city: '',
    zone: '',
    bio: '',
  });
  const [savingPublic, setSavingPublic] = useState(false);
  const [publicMsg, setPublicMsg] = useState('');
  const [addressValue, setAddressValue] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressMsg, setAddressMsg] = useState('');
  const [realizations, setRealizations] = useState<any[]>([]);
  const [realForm, setRealForm] = useState({ title: '', description: '', file: null as File | null });
  const [realFileLabel, setRealFileLabel] = useState('');
  const [editingRealId, setEditingRealId] = useState<number | null>(null);
  const [editRealTitle, setEditRealTitle] = useState('');
  const [editRealDesc, setEditRealDesc] = useState('');
  const [savingReal, setSavingReal] = useState(false);
  const [addingReal, setAddingReal] = useState(false);
  const [realMsg, setRealMsg] = useState('');
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState('');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const cropImageRef = useRef<HTMLImageElement | null>(null);
  const avatarUrl = useAvatarUrl(me?.user?.avatarUrl ?? null);

  const refreshMe = async () => {
    try {
      const [raw, r]: any[] = await Promise.all([
        providersApi.me(),
        providersApi.realizations().catch(() => ({ realizations: [] })),
      ]);
      setMe(raw);
      const u: any = raw?.user ?? {};
      const prof: any = raw?.professional ?? {};
      const p: any = raw?.profile ?? {};
      setAddressValue(String(u?.address ?? ''));
      setPublicForm({
        isVisible: Boolean(raw?.isVisible ?? true),
        fullName: `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim(),
        professionalTitle: String(prof?.professionalTitle ?? ''),
        businessName: String(u?.businessName ?? ''),
        specialty: String(prof?.specialty ?? ''),
        city: String(u?.city ?? ''),
        zone: String(u?.zone ?? ''),
        bio: String(p?.bio ?? ''),
      });
      setProfile({
        publicId: String(u?.publicId ?? ''),
        firstName: u?.firstName ?? null,
        lastName: u?.lastName ?? null,
        businessName: u?.businessName ?? null,
        legalName: p?.legal_name ?? null,
        bio: p?.bio ?? null,
        status: String(p?.status ?? 'active'),
        accountType: 'provider',
        kycStatus: raw?.kycStatus ?? null,
        specialties: Array.isArray(raw?.specialties) ? raw.specialties : [],
        serviceAreas: Array.isArray(raw?.serviceAreas) ? raw.serviceAreas.map((a: any) => String(a.area_name)) : [],
        address: u?.address ?? null,
        city: u?.city ?? null,
        zone: u?.zone ?? null,
        availability: prof?.availability ?? null,
        professional: prof,
        extraSkills: Array.isArray(raw?.extraSkills) ? raw.extraSkills : [],
      });
      setRealizations(Array.isArray(r?.realizations) ? r.realizations : []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    setLoading(true);
    refreshMe().finally(() => setLoading(false));
  }, []);

  const name = useMemo(() => displayName(profile), [profile]);
  const kycStatus = profile?.kycStatus;

  /* ---------- Disponibilité ---------- */
  const [editingAvailability, setEditingAvailability] = useState(false);
  const [editingAvailabilityError, setEditingAvailabilityError] = useState('');
  const availabilityOptions = [
    { value: 'available', label: 'Disponible' },
    { value: 'busy', label: 'Occupé' },
    { value: 'unavailable', label: 'Indisponible' },
  ] as const;
  const [availabilityChoice, setAvailabilityChoice] = useState<string>('');
  const currentAvailability = useMemo(() => {
    const raw = profile?.availability ?? '';
    return availabilityOptions.find((option) => option.value === raw) ?? null;
  }, [profile]);
  useEffect(() => {
    setAvailabilityChoice(currentAvailability?.value ?? 'available');
  }, [currentAvailability]);

  const saveAvailability = async (next: typeof availabilityOptions[number]) => {
    if (!profile?.publicId) return;
    setSaving(true);
    setEditingAvailabilityError('');
    try {
      await providersApi.updateMe({ availability: next.value });
      await refreshMe();
      setProfile((p) => (p ? { ...p, availability: next.value } : p));
      setEditingAvailability(false);
    } catch (err) {
      setEditingAvailabilityError(errMessage(err) ?? 'Impossible de modifier la disponibilité.');
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Mot de passe ---------- */
  const [changingPassword, setChangingPassword] = useState(false);
  const [changePasswordForm, setChangePasswordForm] = useState({ current: '', password: '', confirm: '' });
  const [changePasswordError, setChangePasswordError] = useState('');
  const [pwdVisible, setPwdVisible] = useState({ current: false, password: false, confirm: false });

  const submitPasswordChange = async () => {
    setChangePasswordError('');
    if (!changePasswordForm.current || !changePasswordForm.password || changePasswordForm.password !== changePasswordForm.confirm) {
      setChangePasswordError('Vérifiez vos informations.');
      return;
    }
    setChangingPassword(true);
    try {
      await profileApi.changePassword(changePasswordForm.current, changePasswordForm.password);
      setChangePasswordForm({ current: '', password: '', confirm: '' });
      setChangingPassword(false);
    } catch (err) {
      setChangePasswordError(errMessage(err) ?? 'Impossible de modifier le mot de passe.');
      setChangingPassword(false);
    }
  };

  const savePublic = async () => {
    setSavingPublic(true);
    setPublicMsg('');
    try {
      const parts = publicForm.fullName.trim().split(/\s+/).filter(Boolean);
      const firstName = parts[0] ?? '';
      const lastName = parts.slice(1).join(' ') || parts[0] || '';
      if (!firstName || !publicForm.professionalTitle.trim()) {
        setPublicMsg('Le nom et prénom et le métier sont obligatoires.');
        setSavingPublic(false);
        return;
      }
      await usersApi.updateMe({ firstName, lastName });
      await providersApi.updateMe({
        isVisible: publicForm.isVisible,
        businessName: publicForm.businessName,
        city: publicForm.city,
        zone: publicForm.zone,
        bio: publicForm.bio,
        professionalTitle: publicForm.professionalTitle,
        specialty: publicForm.specialty,
      });
      await refreshMe();
      setPublicMsg('Informations enregistrées.');
    } catch (err) {
      setPublicMsg(errMessage(err) ?? 'Erreur');
    } finally {
      setSavingPublic(false);
    }
  };

  const saveAddress = async () => {
    setSavingAddress(true);
    setAddressMsg('');
    try {
      await usersApi.updateMe({ address: addressValue.trim() });
      await refreshMe();
      setEditingAddress(false);
      setAddressMsg('Adresse enregistrée.');
    } catch (err) {
      setAddressMsg(errMessage(err) ?? 'Erreur');
    } finally {
      setSavingAddress(false);
    }
  };

  /* ---------- Photo de profil (recadrage, repositionnement, zoom) ---------- */
  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCropSrc(url);
    setCropZoom(1);
    setCropX(0);
    setCropY(0);
    setCropOpen(true);
  };

  const closeCrop = () => {
    setCropOpen(false);
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc('');
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const onCropPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, baseX: cropX, baseY: cropY };
  };
  const onCropPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const nx = drag.baseX + (event.clientX - drag.startX);
    const ny = drag.baseY + (event.clientY - drag.startY);
    setCropX(Math.max(-140, Math.min(140, nx)));
    setCropY(Math.max(-140, Math.min(140, ny)));
  };
  const onCropPointerUp = () => { dragRef.current = null; };

  const saveCroppedAvatar = async () => {
    if (!cropImageRef.current) return;
    setSaving(true);
    setError('');
    try {
      const image = cropImageRef.current;
      const size = 512;
      const ratio = size / CROP_FRAME;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');
      // Même cadrage que l'aperçu : l'image couvre le cadre, puis zoom + déplacement.
      const cover = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const drawWidth = image.naturalWidth * cover * cropZoom;
      const drawHeight = image.naturalHeight * cover * cropZoom;
      const x = (size - drawWidth) / 2 + cropX * ratio;
      const y = (size - drawHeight) / 2 + cropY * ratio;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(image, x, y, drawWidth, drawHeight);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Recadrage impossible');
      const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      await usersApi.uploadAvatar(file);
      await refreshMe();
      closeCrop();
    } catch (err) {
      setError(errMessage(err) ?? 'Impossible de mettre à jour la photo.');
    } finally {
      setSaving(false);
    }
  };

  const removeAvatar = async () => {
    setSaving(true);
    try {
      await usersApi.removeAvatar();
      await refreshMe();
    } catch (err) {
      setError(errMessage(err) ?? 'Impossible de retirer la photo.');
    } finally {
      setSaving(false);
    }
  };

  /* ---------- Réalisations ---------- */
  const addRealization = async () => {
    if (!realForm.title.trim()) { setRealMsg('Titre obligatoire'); return; }
    if (realizations.length >= 8) { setRealMsg('Maximum 8 réalisations'); return; }
    setAddingReal(true);
    setRealMsg('');
    try {
      await providersApi.addRealization(realForm.title.trim(), realForm.description.trim() || undefined, realForm.file);
      setRealForm({ title: '', description: '', file: null });
      setRealFileLabel('');
      await refreshMe();
      setRealMsg('Réalisation ajoutée.');
    } catch (err) {
      setRealMsg(errMessage(err) ?? 'Erreur');
    } finally {
      setAddingReal(false);
    }
  };

  const deleteRealization = async (id: number) => {
    try {
      await providersApi.deleteRealization(id);
      await refreshMe();
    } catch (err) {
      setRealMsg(errMessage(err) ?? 'Erreur');
    }
  };

  const startEditRealization = (r: any) => {
    setEditingRealId(Number(r.id));
    setEditRealTitle(String(r.title ?? ''));
    setEditRealDesc(String(r.description ?? ''));
    setRealMsg('');
  };

  const cancelEditRealization = () => {
    setEditingRealId(null);
    setEditRealTitle('');
    setEditRealDesc('');
  };

  const saveRealization = async (id: number) => {
    if (!editRealTitle.trim()) { setRealMsg('Titre obligatoire'); return; }
    setSavingReal(true);
    setRealMsg('');
    try {
      await providersApi.updateRealization(id, editRealTitle.trim(), editRealDesc.trim() || undefined);
      cancelEditRealization();
      await refreshMe();
      setRealMsg('Réalisation mise à jour.');
    } catch (err) {
      setRealMsg(errMessage(err) ?? 'Erreur');
    } finally {
      setSavingReal(false);
    }
  };

  const publicId = me?.user?.publicId ?? profile?.publicId ?? '';
  const publicLink = `${window.location.origin}/professionnels/${publicId}`;
  const cityOptions = useMemo(() => {
    const set = new Set<string>(CONGO_CITIES);
    if (publicForm.city) set.add(publicForm.city);
    return [...set].sort((a, b) => a.localeCompare(b, 'fr'));
  }, [publicForm.city]);

  if (loading) return <Spinner label="Chargement du profil..." />;
  if (error && !profile) return <ErrorMessage>{error}</ErrorMessage>;

  return (
    <div className="provider-profile">
      <PageHeader title="Mon profil professionnel">
        <div className="provider-profile__actions">
          <Button variant="secondary" onClick={() => window.location.replace('/parametres-compte')}>
            <Edit3 size={14} /> Paramètres du compte
          </Button>
        </div>
      </PageHeader>

      <div className="provider-profile__blocks">
        {/* ---------- Informations publiques ---------- */}
        <section className="card provider-public-card">
          <div className="provider-public-card__head">
            <div>
              <h3>Informations publiques</h3>
              <p className="provider-card-note">
                Ces informations sont affichées sur votre fiche publique dans l&apos;annuaire.
              </p>
            </div>
            <label className="provider-switch">
              <input
                type="checkbox"
                checked={publicForm.isVisible}
                onChange={(e) => setPublicForm({ ...publicForm, isVisible: e.target.checked })}
              />
              <span>Profil visible dans l&apos;annuaire</span>
            </label>
          </div>

          <div className="provider-public-card__body">
            <div className="provider-public-card__fields">
              <div className="provider-form-grid">
                <label className="field">
                  <span>Nom et prénom *</span>
                  <input
                    value={publicForm.fullName}
                    onChange={(e) => setPublicForm({ ...publicForm, fullName: e.target.value })}
                    placeholder="Nom et prénom"
                    required
                  />
                </label>
                <label className="field">
                  <span>Métier *</span>
                  <input
                    value={publicForm.professionalTitle}
                    onChange={(e) => setPublicForm({ ...publicForm, professionalTitle: e.target.value })}
                    placeholder="Ex. : Électricien, Développeur web"
                    required
                  />
                </label>
                <label className="field">
                  <span>Nom de l’entreprise</span>
                  <input
                    value={publicForm.businessName}
                    onChange={(e) => setPublicForm({ ...publicForm, businessName: e.target.value })}
                    placeholder="Nom de l'entreprise (facultatif)"
                  />
                </label>
                <label className="field">
                  <span>Spécialité</span>
                  <input
                    value={publicForm.specialty}
                    onChange={(e) => setPublicForm({ ...publicForm, specialty: e.target.value })}
                    placeholder="Spécialité"
                  />
                </label>
                <label className="field">
                  <span>Ville</span>
                  <select
                    value={publicForm.city}
                    onChange={(e) => setPublicForm({ ...publicForm, city: e.target.value })}
                  >
                    <option value="">-- choisir --</option>
                    {cityOptions.map((v) => <option key={v} value={v}>{v}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Quartier / arrondissement</span>
                  <input
                    value={publicForm.zone}
                    onChange={(e) => setPublicForm({ ...publicForm, zone: e.target.value })}
                    placeholder="Ex. : Moungali"
                  />
                </label>
                <label className="field provider-form-grid__full">
                  <span>Brève présentation</span>
                  <textarea
                    value={publicForm.bio}
                    onChange={(e) => setPublicForm({ ...publicForm, bio: e.target.value })}
                    rows={3}
                    placeholder="Présentez votre activité en quelques lignes."
                  />
                </label>
              </div>
              <div className="provider-public-card__save">
                <button className="btn btn--primary" disabled={savingPublic} onClick={() => void savePublic()}>
                  {savingPublic ? 'Enregistrement...' : 'Enregistrer les informations'}
                </button>
                {publicMsg ? <span className="provider-save-msg">{publicMsg}</span> : null}
              </div>
            </div>

            <aside className="provider-photo-panel">
              <span className="provider-photo-panel__label">Photo de profil</span>
              <div className="provider-photo-panel__avatar">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={`Photo de ${name}`} />
                ) : (
                  <span aria-hidden="true">{initials(profile?.firstName, profile?.lastName)}</span>
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => void uploadAvatar(e.target.files?.[0])}
              />
              <div className="provider-photo-panel__actions">
                <button type="button" className="btn btn--secondary" onClick={() => avatarInputRef.current?.click()}>
                  <ImagePlus size={14} /> {avatarUrl ? 'Modifier la photo' : 'Ajouter une photo'}
                </button>
                {avatarUrl ? (
                  <button type="button" className="btn btn--secondary provider-photo-panel__remove" disabled={saving} onClick={() => void removeAvatar()}>
                    <Trash2 size={14} /> Retirer la photo
                  </button>
                ) : null}
              </div>
              <div className="provider-photo-panel__link">{publicLink}</div>
              <div className="provider-photo-panel__link-actions">
                <button type="button" className="btn btn--secondary" onClick={() => navigator.clipboard.writeText(publicLink)}>
                  Copier le lien
                </button>
                <Link className="btn btn--primary provider-profile__public-link" to={`/professionnels/${publicId}?from=profil`}>
                  Voir ma page
                </Link>
              </div>
            </aside>
          </div>
        </section>

        {/* ---------- Réalisations ---------- */}
        <section className="card provider-realizations">
          <h3>Réalisations</h3>
          <p className="provider-card-note">Présentez jusqu&apos;à 8 réalisations avec une photo, un titre et une description.</p>

          {realizations.length > 0 ? (
            <div className="provider-realizations__list">
              {realizations.map((r) => (
                editingRealId === Number(r.id) ? (
                  <div key={r.id} className="provider-realization provider-realization--edit">
                    <label className="field">
                      <span>Titre</span>
                      <input value={editRealTitle} onChange={(e) => setEditRealTitle(e.target.value)} placeholder="Titre (obligatoire)" />
                    </label>
                    <label className="field">
                      <span>Description</span>
                      <textarea value={editRealDesc} onChange={(e) => setEditRealDesc(e.target.value)} placeholder="Description (facultative)" rows={2} />
                    </label>
                    <div className="provider-realization__actions">
                      <button className="btn btn--primary" disabled={savingReal} onClick={() => void saveRealization(Number(r.id))}>
                        {savingReal ? 'Enregistrement...' : 'Enregistrer'}
                      </button>
                      <button className="btn btn--secondary" onClick={cancelEditRealization}>Annuler</button>
                    </div>
                  </div>
                ) : (
                  <div key={r.id} className="provider-realization">
                    {r.photoFileId ? (
                      <img className="provider-realization__thumb" src={`/api/v1/providers/realizations/${r.id}/photo`} alt={r.title} />
                    ) : (
                      <span className="provider-realization__thumb provider-realization__thumb--empty" aria-hidden="true">—</span>
                    )}
                    <div className="provider-realization__body">
                      <strong>{r.title}</strong>
                      {r.description ? <p>{r.description}</p> : null}
                    </div>
                    <div className="provider-realization__actions">
                      <button className="btn btn--secondary" onClick={() => startEditRealization(r)}>Modifier</button>
                      <button className="btn btn--secondary" onClick={() => void deleteRealization(r.id)}>Supprimer</button>
                    </div>
                  </div>
                )
              ))}
            </div>
          ) : (
            <p className="provider-card-note">Aucune réalisation pour le moment.</p>
          )}

          <div className="provider-realization-form">
            <h4>Ajouter une réalisation</h4>
            <div className="provider-form-grid">
              <label className="field provider-form-grid__full">
                <span>Photo de la réalisation</span>
                <span className="provider-file-input">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setRealForm({ ...realForm, file });
                      setRealFileLabel(file ? file.name : '');
                    }}
                  />
                  <span className="provider-file-input__label">{realFileLabel || 'Choisir une image'}</span>
                </span>
              </label>
              <label className="field">
                <span>Titre</span>
                <input placeholder="Titre (obligatoire)" value={realForm.title} onChange={(e) => setRealForm({ ...realForm, title: e.target.value })} />
              </label>
              <label className="field">
                <span>Description</span>
                <textarea placeholder="Description (facultative)" value={realForm.description} onChange={(e) => setRealForm({ ...realForm, description: e.target.value })} rows={2} />
              </label>
            </div>
            <div className="provider-realization-form__foot">
              <button className="btn btn--primary provider-realization-form__submit" disabled={addingReal} onClick={() => void addRealization()}>
                <ImagePlus size={15} /> {addingReal ? 'Ajout...' : 'Ajouter une réalisation'}
              </button>
              {realMsg ? <span className="provider-save-msg">{realMsg}</span> : null}
            </div>
          </div>
        </section>
      </div>

      <div className="provider-profile__grid">
        {/* ---------- Colonne de gauche : identité + présentation ---------- */}
        <section className="provider-profile__left">
          <div className="provider-profile__identity">
            <div className="provider-profile__avatar-row">
              <div className="provider-profile__avatar">
                {avatarUrl ? <img src={avatarUrl} alt={`Photo de ${name}`} /> : initials(profile?.firstName, profile?.lastName)}
              </div>
              <div>
                <h2 className="provider-profile__name">{name}</h2>
                <p className="provider-profile__meta">{profile?.businessName ?? ''}</p>
              </div>
            </div>

            <dl className="provider-profile__info">
              <div>
                <dt>Entreprise</dt>
                <dd>{profile?.businessName ?? '—'}</dd>
              </div>
              <div>
                <dt>Spécialité</dt>
                <dd>{profile?.professional?.specialty ?? profile?.specialties?.[0]?.name ?? '—'}</dd>
              </div>

              <div>
                <dt>Localisation</dt>
                <dd>{[profile?.zone, profile?.city].filter(Boolean).join(', ') || '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="provider-profile__summary card">
            <h3 className="provider-profile__section-title">Présentation professionnelle</h3>
            <p className="provider-profile__bio">{profile?.bio || 'Aucune présentation renseignée.'}</p>
          </div>
        </section>

        {/* ---------- Colonne de droite : adresse, disponibilité, KYC, mot de passe ---------- */}
        <aside className="provider-profile__right">
          <div className="provider-profile__card provider-address-card">
            <div className="provider-address-card__head">
              <span className="provider-address-card__icon" aria-hidden="true"><MapPin size={16} /></span>
              <div>
                <h3 className="provider-profile__section-title">Adresse physique</h3>
                <p className="provider-card-note">Adresse renseignée sur votre compte.</p>
              </div>
            </div>
            {editingAddress ? (
              <div className="provider-address-card__edit">
                <input
                  className="provider-profile__field-input"
                  value={addressValue}
                  onChange={(e) => setAddressValue(e.target.value)}
                  placeholder="Ex. : 25 avenue de la Paix, Brazzaville"
                />
                <div className="provider-profile__availability-actions">
                  <Button variant="secondary" onClick={() => { setAddressValue(profile?.address ?? ''); setEditingAddress(false); }}>Annuler</Button>
                  <Button variant="primary" disabled={savingAddress} onClick={() => void saveAddress()}>
                    {savingAddress ? 'Enregistrement...' : 'Enregistrer'}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="provider-address-card__value">
                  {profile?.address || 'Aucune adresse renseignée'}
                </div>
                <button type="button" className="btn btn--secondary provider-address-card__link" onClick={() => setEditingAddress(true)}>
                  <Edit3 size={14} /> Modifier l&apos;adresse
                </button>
              </>
            )}
            {addressMsg ? <span className="provider-save-msg">{addressMsg}</span> : null}
          </div>

          <div className="provider-profile__card">
            <div className="provider-profile__availability">
              {editingAvailability ? (
                <div className="provider-profile__availability-edit">
                  <div className="provider-profile__radio-group">
                    {availabilityOptions.map((opt) => (
                      <label key={opt.value} className="provider-profile__radio">
                        <input
                          type="radio"
                          name="availability"
                          value={opt.value}
                          checked={availabilityChoice === opt.value}
                          onChange={() => setAvailabilityChoice(opt.value)}
                          disabled={saving}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="provider-profile__availability-actions">
                    <Button variant="secondary" onClick={() => setEditingAvailability(false)}>Annuler</Button>
                    <Button
                      variant="primary"
                      onClick={() => {
                        const selected = availabilityOptions.find((o) => o.value === availabilityChoice) ?? availabilityOptions[0];
                        void saveAvailability(selected);
                      }}
                      disabled={saving}
                    >
                      {saving ? 'Enregistrement...' : 'Enregistrer'}
                    </Button>
                  </div>
                  {editingAvailabilityError ? <ErrorMessage>{editingAvailabilityError}</ErrorMessage> : null}
                </div>
              ) : (
                <div className="provider-profile__availability-read">
                  <div className="provider-profile__availability-row">
                    <span className="provider-profile__label">Disponibilité</span>
                    {currentAvailability ? (
                      <span className="provider-profile__availability-value">{currentAvailability.label}</span>
                    ) : (
                      <span className="provider-profile__availability-value muted">Non déclaré</span>
                    )}
                  </div>
                  <Button variant="secondary" onClick={() => setEditingAvailability(true)}>Modifier</Button>
                </div>
              )}
            </div>
          </div>

          {/* Identification KYC : informations KYC uniquement */}
          <div className="provider-profile__card provider-kyc-card">
            <div className="provider-kyc-card__head">
              <span className="provider-kyc-card__icon" aria-hidden="true"><ShieldCheck size={16} /></span>
              <h3 className="provider-profile__section-title">Identification KYC</h3>
            </div>
            <div className="provider-profile__dossier">
              <StatusBadge status={kycStatus ?? ''} />
              <span className="provider-profile__dossier-text">
                {kycStatus === 'approved'
                  ? 'Dossier KYC validé'
                  : kycStatus === 'rejected'
                    ? 'Dossier KYC rejeté'
                    : 'Vérification KYC en cours'}
              </span>
            </div>
            <Link className="btn btn--secondary provider-kyc-card__link" to="/kyc">
              Voir mon identification KYC
            </Link>
          </div>

          {/* Mot de passe : une seule entrée */}
          <div className="provider-profile__card">
            <h3 className="provider-profile__section-title">Mot de passe</h3>
            {changingPassword ? (
              <div className="provider-profile__password-form">
                <div className="provider-profile__field">
                  <label className="provider-profile__field-label">Mot de passe actuel</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={pwdVisible.current ? 'text' : 'password'}
                      className="provider-profile__field-input"
                      style={{ paddingRight: 40 }}
                      value={changePasswordForm.current}
                      onChange={(e) => setChangePasswordForm((f) => ({ ...f, current: e.target.value }))}
                      autoComplete="current-password"
                    />
                    <button type="button" onClick={() => setPwdVisible((v) => ({ ...v, current: !v.current }))} aria-label={pwdVisible.current ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--cl-muted, #667085)', padding: 4 }}>{pwdVisible.current ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                </div>
                <div className={`provider-profile__field ${changePasswordForm.password !== changePasswordForm.confirm ? 'provider-profile__field--error' : ''}`}>
                  <label className="provider-profile__field-label">Nouveau mot de passe</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={pwdVisible.password ? 'text' : 'password'}
                      className="provider-profile__field-input"
                      style={{ paddingRight: 40 }}
                      value={changePasswordForm.password}
                      onChange={(e) => setChangePasswordForm((f) => ({ ...f, password: e.target.value }))}
                      autoComplete="new-password"
                      placeholder="Au moins 10 caractères"
                    />
                    <button type="button" onClick={() => setPwdVisible((v) => ({ ...v, password: !v.password }))} aria-label={pwdVisible.password ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--cl-muted, #667085)', padding: 4 }}>{pwdVisible.password ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  {changePasswordForm.password && changePasswordForm.password.length < 10 && (
                    <small className="provider-profile__field-error">Au moins 10 caractères</small>
                  )}
                </div>
                <div className={`provider-profile__field ${changePasswordForm.password !== changePasswordForm.confirm ? 'provider-profile__field--error' : ''}`}>
                  <label className="provider-profile__field-label">Confirmer le nouveau mot de passe</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={pwdVisible.confirm ? 'text' : 'password'}
                      className="provider-profile__field-input"
                      style={{ paddingRight: 40 }}
                      value={changePasswordForm.confirm}
                      onChange={(e) => setChangePasswordForm((f) => ({ ...f, confirm: e.target.value }))}
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={() => setPwdVisible((v) => ({ ...v, confirm: !v.confirm }))} aria-label={pwdVisible.confirm ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--cl-muted, #667085)', padding: 4 }}>{pwdVisible.confirm ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  {changePasswordForm.confirm && changePasswordForm.password !== changePasswordForm.confirm && (
                    <small className="provider-profile__field-error">Les mots de passe ne sont pas identiques</small>
                  )}
                </div>
                <div className="provider-profile__password-actions">
                  <Button variant="secondary" onClick={() => { setChangingPassword(false); setChangePasswordForm({ current: '', password: '', confirm: '' }); }}>
                    Annuler
                  </Button>
                  <Button variant="primary" onClick={submitPasswordChange} disabled={changingPassword}>
                    {changingPassword ? 'Modification...' : 'Modifier'}
                  </Button>
                </div>
                {changePasswordError ? <ErrorMessage>{changePasswordError}</ErrorMessage> : null}
              </div>
            ) : (
              <button type="button" className="provider-profile__password-button" onClick={() => setChangingPassword(true)}>
                <Edit3 size={14} /> Changer le mot de passe
              </button>
            )}
          </div>
        </aside>
      </div>

      {error ? <ErrorMessage>{error}</ErrorMessage> : null}

      {cropOpen ? (
        <div className="provider-profile__crop-overlay" role="dialog" aria-modal="true" aria-label="Recadrer la photo">
          <div className="provider-profile__crop-modal">
            <h3>Recadrer la photo</h3>
            <p className="provider-card-note">Glissez l&apos;image pour la repositionner, puis ajustez le zoom.</p>
            <div
              className="provider-profile__crop-frame"
              onPointerDown={onCropPointerDown}
              onPointerMove={onCropPointerMove}
              onPointerUp={onCropPointerUp}
              onPointerCancel={onCropPointerUp}
            >
              {cropSrc ? (
                <img
                  ref={cropImageRef}
                  src={cropSrc}
                  alt="Aperçu"
                  draggable={false}
                  style={{ transform: `translate(${cropX}px, ${cropY}px) scale(${cropZoom})`, transformOrigin: 'center center' }}
                />
              ) : null}
            </div>
            <label className="provider-crop-slider">Zoom
              <input type="range" min="1" max="3" step="0.05" value={cropZoom} onChange={(e) => setCropZoom(Number(e.target.value))} />
            </label>
            <label className="provider-crop-slider">Horizontal
              <input type="range" min="-140" max="140" step="1" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} />
            </label>
            <label className="provider-crop-slider">Vertical
              <input type="range" min="-140" max="140" step="1" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} />
            </label>
            <div className="provider-profile__crop-actions">
              <button type="button" className="btn btn--secondary" onClick={closeCrop}>Annuler</button>
              <button type="button" className="btn btn--primary" onClick={() => void saveCroppedAvatar()} disabled={saving}>
                {saving ? 'Enregistrement...' : 'Enregistrer la photo'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
