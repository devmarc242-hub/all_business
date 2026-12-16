// Profil professionnel du prestataire — informations personnelles, présentation,
// disponibilité, avis reçus et note/commentaire dès qu'une mission est terminée.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Edit3, Eye, EyeOff } from 'lucide-react';
import { profileApi, providersApi, usersApi, type ProviderProfile, type ProviderRow } from '../../api/endpoints';
import { Button, PageHeader, Spinner } from '../../components/ui';
import { StatusBadge } from '../client-particulier/client-ui';
function ErrorMessage({ children }: { children: React.ReactNode }) { return <div className="error-msg">{children}</div>; }
function errMessage(err: unknown): string { return err instanceof Error ? err.message : 'Erreur inconnue'; }
import './prestataire.css';
import { useAvatarUrl } from '../../common/hooks/useAvatarUrl';

function displayName(p: ProviderProfile | null): string {
  if (!p) return 'Profil';
  return `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.businessName || p.publicId || 'Profil';
}

export function ProviderProfilePage() {
  const { id } = useParams<{ id?: string }>();
  const currentPublicId: string | null = null;

  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [row, setRow] = useState<ProviderRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [me, setMe] = useState<any>(null);
  const [publicForm, setPublicForm] = useState({ isVisible: true, professionalTitle: '', businessName: '', specialty: '', domain: '', city: '', zone: '', bio: '' });
  const [savingPublic, setSavingPublic] = useState(false);
  const [publicMsg, setPublicMsg] = useState('');
  const [realizations, setRealizations] = useState<any[]>([]);
  const [realForm, setRealForm] = useState({ title: '', description: '', file: null as File | null });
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
  const cropImageRef = useRef<HTMLImageElement | null>(null);
  const avatarUrl = useAvatarUrl(me?.user?.avatarUrl ?? null);

  const refreshMe = async () => {
    try {
      const raw = await providersApi.me();
      setMe(raw);
      const p: any = (raw as any)?.user ?? {};
      const prof: any = (raw as any)?.professional ?? {};
      setPublicForm({
        isVisible: Boolean((raw as any)?.isVisible ?? true),
        professionalTitle: String(prof?.professionalTitle ?? ''),
        businessName: String(p?.businessName ?? ''),
        specialty: String(prof?.specialty ?? ''),
        domain: String(prof?.domain ?? ''),
        city: String(p?.city ?? ''),
        zone: String(p?.zone ?? ''),
        bio: String((raw as any)?.profile?.bio ?? ''),
      });
      const r = await providersApi.realizations();
      setRealizations(Array.isArray((r as any)?.realizations) ? (r as any).realizations : []);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([
      id ? providersApi.profile(id).catch(() => null) : profileApi.me().then((r) => r as unknown as ProviderProfile).catch(() => null),
      id ? providersApi.search({ q: id ?? '' }).then((d) => (Array.isArray(d?.items) ? d.items[0] ?? null : null)).catch(() => null) : Promise.resolve(null),
    ]).then(([prof, rowData]) => {
      if (prof) setProfile(prof as ProviderProfile);
      if (rowData) setRow(rowData as ProviderRow);
      setLoading(false);
    }).catch(() => setLoading(false));
    if (!id) refreshMe();
  }, [id, currentPublicId]);

  const avatar = useMemo(() => null, [profile, row]);
  const name = useMemo(() => displayName(profile ?? (row as unknown as ProviderProfile | null)), [profile, row]);
  const kycStatus = profile?.kycStatus ?? row?.kyc_status;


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
    const raw = profile?.availability ?? row?.work_mode ?? '';
    if (raw === 'available' || raw === 'fulltime') return availabilityOptions[0];
    if (raw === 'busy' || raw === 'parttime') return availabilityOptions[1];
    if (raw === 'unavailable' || raw === 'on_demandé') return availabilityOptions[2];
    return null;
  }, [profile, row]);
  useEffect(() => {
    setAvailabilityChoice(currentAvailability?.value ?? 'available');
  }, [currentAvailability]);

  const saveAvailability = async (next: typeof availabilityOptions[number]) => {
    if (!profile?.publicId) return;
    setSaving(true);
    setEditingAvailabilityError('');
    try {
      await profileApi.update({ availability: next.value });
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
      await providersApi.updateMe({
        isVisible: publicForm.isVisible,
        businessName: publicForm.businessName,
        city: publicForm.city,
        zone: publicForm.zone,
        bio: publicForm.bio,
        professionalTitle: publicForm.professionalTitle,
        specialty: publicForm.specialty,
        domain: publicForm.domain,
      });
      await refreshMe();
      setPublicMsg('Informations enregistrées.');
    } catch (err) {
      setPublicMsg(errMessage(err) ?? 'Erreur');
    } finally {
      setSavingPublic(false);
    }
  };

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

  const saveCroppedAvatar = async () => {
    if (!cropImageRef.current) return;
    setSaving(true);
    setError('');
    try {
      const image = cropImageRef.current;
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');
      const scale = cropZoom;
      const drawWidth = image.naturalWidth * scale;
      const drawHeight = image.naturalHeight * scale;
      const x = (size - drawWidth) / 2 + cropX;
      const y = (size - drawHeight) / 2 + cropY;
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

  const addRealization = async () => {
    if (!realForm.title.trim()) { setRealMsg('Titre obligatoire'); return; }
    if (realizations.length >= 8) { setRealMsg('Maximum 8 réalisations'); return; }
    setAddingReal(true);
    setRealMsg('');
    try {
      await providersApi.addRealization(realForm.title.trim(), realForm.description.trim() || undefined, realForm.file);
      setRealForm({ title: '', description: '', file: null });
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

  if (loading) return <Spinner label="Chargement du profil..." />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;

  return (
    <div className="provider-profile">
      <PageHeader title="Mon profil professionnel">
        <div className="provider-profile__actions">
          <Button variant="secondary" onClick={() => window.location.replace('/parametres-compte')}>
            <Edit3 size={14} /> Paramètres du compte
          </Button>
        </div>
      </PageHeader>

      <div className="provider-profile__blocks" style={{ display: 'grid', gap: 16, marginBottom: 24 }}>
        {/* Bloc 1 + 3 : Informations publiques + photo/lien */}
        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <h3>Informations publiques</h3>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
                <input type="checkbox" checked={publicForm.isVisible} onChange={(e) => setPublicForm({ ...publicForm, isVisible: e.target.checked })} />
                Profil visible dans l'annuaire
              </label>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Profil</span>
                <input value={publicForm.professionalTitle} onChange={(e) => setPublicForm({ ...publicForm, professionalTitle: e.target.value })} placeholder="Profil professionnel" />
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Entreprise</span>
                <input value={publicForm.businessName} onChange={(e) => setPublicForm({ ...publicForm, businessName: e.target.value })} placeholder="Nom de l'entreprise" />
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Spécialité</span>
                <input value={publicForm.specialty} onChange={(e) => setPublicForm({ ...publicForm, specialty: e.target.value })} placeholder="Spécialité" />
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Domaine</span>
                <input value={publicForm.domain} onChange={(e) => setPublicForm({ ...publicForm, domain: e.target.value })} placeholder="Domaine d'intervention" />
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Ville</span>
                <select value={publicForm.city} onChange={(e) => setPublicForm({ ...publicForm, city: e.target.value })}>
                  <option value="">-- choisir --</option>
                  {['Brazzaville','Pointe-Noire','Dolisie','Kayi','Ouesso','Oyo','Mvoundou','Madzingo','Sibiti','Nkala','Djambala','Ewo','Gomboma','Mossendjo'].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Quartier / arrondissement</span>
                <input value={publicForm.zone} onChange={(e) => setPublicForm({ ...publicForm, zone: e.target.value })} />
              </div>
              <div className="field" style={{ marginBottom: 8 }}>
                <span>Présentation</span>
                <textarea value={publicForm.bio} onChange={(e) => setPublicForm({ ...publicForm, bio: e.target.value })} rows={2} />
              </div>
              <button className="btn btn--primary" disabled={savingPublic} onClick={() => void savePublic()}>{savingPublic ? 'Enregistrement...' : 'Enregistrer'}</button>
              {publicMsg && <p style={{ marginTop: 8 }}>{publicMsg}</p>}
            </div>
            {/* Bloc 3 : photo + lien */}
            <div style={{ minWidth: 220, textAlign: 'center' }}>
              <div style={{ width: 88, height: 88, borderRadius: '50%', overflow: 'hidden', margin: '0 auto 8px', background: 'var(--cl-surface-2)', border: '1px solid var(--cl-line)' }}>
                {avatarUrl ? <img src={avatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ lineHeight: '96px', fontSize: 32 }}>{(profile?.firstName ?? 'P').charAt(0)}</span>}
              </div>
              <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => void uploadAvatar(e.target.files?.[0])} />
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
                <button className="btn btn--secondary" onClick={() => avatarInputRef.current?.click()}>Ajouter/Modifier photo</button>
                <button className="btn btn--secondary" onClick={() => void removeAvatar()}>Retirer</button>
              </div>
              <div style={{ fontSize: 12, wordBreak: 'break-all', marginBottom: 8 }}>{publicLink}</div>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button className="btn btn--secondary" onClick={() => navigator.clipboard.writeText(publicLink)}>Copier le lien</button>
                <Link className="btn btn--primary provider-profile__public-link" to={`/professionnels/${publicId}?from=profil`}>Voir ma page</Link>
              </div>
            </div>
          </div>
        </section>

        {/* Bloc 2 : Réalisations */}
        <section className="card" style={{ padding: 16 }}>
          <h3>Réalisations</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            {realizations.map((r) => (
              editingRealId === Number(r.id) ? (
                <div key={r.id} style={{ border: '1px solid var(--cl-line)', borderRadius: 10, padding: 8, display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--cl-surface-2)' }}>
                  <input value={editRealTitle} onChange={(e) => setEditRealTitle(e.target.value)} placeholder="Titre (obligatoire)" />
                  <textarea value={editRealDesc} onChange={(e) => setEditRealDesc(e.target.value)} placeholder="Description (facultative)" rows={2} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn--primary" disabled={savingReal} onClick={() => void saveRealization(Number(r.id))}>{savingReal ? 'Enregistrement...' : 'Enregistrer'}</button>
                    <button className="btn btn--secondary" onClick={cancelEditRealization}>Annuler</button>
                  </div>
                </div>
              ) : (
                <div key={r.id} style={{ border: '1px solid var(--cl-line)', borderRadius: 10, padding: 8, display: 'flex', gap: 8, alignItems: 'center', background: 'var(--cl-surface-2)' }}>
                  {r.photoFileId && <img src={`/api/v1/providers/realizations/${r.id}/photo`} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 6 }} />}
                  <div style={{ flex: 1 }}>
                    <strong>{r.title}</strong>
                    {r.description && <p style={{ margin: 0, fontSize: 13 }}>{r.description}</p>}
                  </div>
                  <button className="btn btn--secondary" onClick={() => startEditRealization(r)}>Modifier</button>
                  <button className="btn btn--secondary" onClick={() => void deleteRealization(r.id)}>Supprimer</button>
                </div>
              )
            ))}
          </div>
          <details>
            <summary>Ajouter une réalisation</summary>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
              <input type="file" accept="image/*" onChange={(e) => setRealForm({ ...realForm, file: e.target.files?.[0] ?? null })} />
              <input placeholder="Titre (obligatoire)" value={realForm.title} onChange={(e) => setRealForm({ ...realForm, title: e.target.value })} />
              <textarea placeholder="Description (facultative)" value={realForm.description} onChange={(e) => setRealForm({ ...realForm, description: e.target.value })} rows={2} />
              <button className="btn btn--primary" disabled={addingReal} onClick={() => void addRealization()}>{addingReal ? 'Ajout...' : 'Ajouter la réalisation'}</button>
              {realMsg && <p>{realMsg}</p>}
            </div>
          </details>
        </section>
      </div>

      <div className="provider-profile__grid">
        {/* ---------- Colonne de gauche : identité + présentation ---------- */}
        <section className="provider-profile__left">
          <div className="provider-profile__identity">
            <div className="provider-profile__avatar-row">
              <div className="provider-profile__avatar">{name.charAt(0)}</div>
              <div>
                <h2 className="provider-profile__name">{name}</h2>
                <p className="provider-profile__meta">
                  {profile?.businessName ?? row?.business_name ?? ''}
                </p>
              </div>
            </div>

            <dl className="provider-profile__info">
              <div>
                <dt>Entreprise</dt>
                <dd>{profile?.businessName ?? row?.business_name ?? '—'}</dd>
              </div>
              <div>
                <dt>Spécialité</dt>
                <dd>{profile?.specialties?.[0]?.name ?? row?.specialties?.[0] ?? '—'}</dd>
              </div>
              <div>
                <dt>Domaines d\u2019intervention</dt>
                <dd>
                  {(profile?.specialties?.slice(1)?.map((s) => s.name).join(', ') ?? row?.specialties ?? '—') ||
                    (profile?.serviceAreas?.[0] ?? row?.service_areas?.[0] ?? '—')}
                </dd>
              </div>
              <div>
                <dt>Localisation</dt>
                <dd>
                  {profile?.serviceAreas?.[0] ?? row?.service_areas?.[0] ?? '—'}
                  {profile?.serviceAreas?.length ? profile.serviceAreas.length : row?.service_areas ? row.service_areas.split(' · ').length : 0} zone
                  {profile?.serviceAreas?.length ? profile.serviceAreas.length - 1 : row?.service_areas ? row.service_areas.split(' · ').length - 1 : 0 > 0 ? `(${profile?.serviceAreas?.length ? profile.serviceAreas.length - 1 : row?.service_areas ? row.service_areas.split(' · ').length - 1 : 0} autres)` : ''}
                </dd>
              </div>
            </dl>
          </div>

          <div className="provider-profile__summary card">
            <h3 className="provider-profile__section-title">Présentation professionnelle</h3>
            <p className="provider-profile__bio">{profile?.bio ?? row?.bio ?? 'Aucune présentation renseignée.'}</p>
            <div className="provider-profile__dossier">
              <StatusBadge status={kycStatus ?? ''} />
              <span className="provider-profile__dossier-text">
                {kycStatus === 'approved' ? 'Dossier KYC validé' : kycStatus === 'rejected' ? 'Dossier KYC rejeté' : 'Vérification KYC en cours'}
              </span>
            </div>
          </div>

          {/* Partie facultative : justificatif de formation/compétence */}
          <div className="provider-profile__proof card">
            <h3 className="provider-profile__section-title">Justificatif professionnel</h3>
            <p className="provider-profile__help">Importez une image ou un document attestant d\u2019une formation ou d\u2019une compétence professionnelle.</p>
            <input
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              className="provider-profile__proof-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!profile?.publicId) return;
                setSaving(true);
                setError('');
                profileApi.uploadProof(file)
                  .then(() => setError(''))
                  .catch((err) => setError(errMessage(err) ?? 'Impossible d\u2019importer le justificatif.'))
                  .finally(() => setSaving(false));
              }}
            />
            {saving ? <Spinner label="Importation..." /> : error ? <ErrorMessage>{error}</ErrorMessage> : null}
          </div>
        </section>

        {/* ---------- Colonne de droite : disponibilité, adresse et mot de passe ---------- */}
        <aside className="provider-profile__right">
          <div className="provider-profile__card">
            <div className="provider-profile__row">
              <div className="provider-profile__field">
                <label className="provider-profile__field-label">Adresse physique</label>
                <input
                  className="provider-profile__field-input"
                  value={profile?.address ?? ''}
                  readOnly
                  placeholder="Ex. : 25 avenue de la Paix, Brazzaville"
                />
              </div>
              <div className="provider-profile__field provider-profile__field--sm">
                <Button variant="secondary" onClick={() => window.location.replace('/parametres-compte')}>
                  <Edit3 size={14} /> Changer de mot de passe
                </Button>
              </div>
            </div>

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
                    <Button variant="secondary" onClick={() => setEditingAvailability(false)}>
                      Annuler
                    </Button>
                    <Button
                      variant="primary"
                     
                      onClick={() => {
                        const selected = availabilityOptions.find((o) => o.value === availabilityChoice) ?? availabilityOptions[0];
                        saveAvailability(selected);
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
                  <Button
                    variant="secondary"
                   
                    onClick={() => setEditingAvailability(true)}
                  >
                    Modifier
                  </Button>
                </div>
              )}
            </div>
          </div>


          {/* ---------- Mot de passe ---------- */}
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
                      placeholder="Au moins 10 caractères, majuscule + chiffre"
                    />
                    <button type="button" onClick={() => setPwdVisible((v) => ({ ...v, password: !v.password }))} aria-label={pwdVisible.password ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--cl-muted, #667085)', padding: 4 }}>{pwdVisible.password ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                  {changePasswordForm.password && !/^[A-Za-z0-9]{10,}$/.test(changePasswordForm.password) && (
                    <small className="provider-profile__field-error">
                      Au moins 10 caractères
                    </small>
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

      {cropOpen ? (
        <div className="provider-profile__crop-overlay" role="dialog" aria-modal="true">
          <div className="provider-profile__crop-modal">
            <h3>Recadrer la photo</h3>
            <div className="provider-profile__crop-frame">
              {cropSrc ? (
                <img
                  ref={cropImageRef}
                  src={cropSrc}
                  alt="Aperçu"
                  style={{ transform: `translate(${cropX}px, ${cropY}px) scale(${cropZoom})`, transformOrigin: 'center center' }}
                />
              ) : null}
            </div>
            <label>Zoom <input type="range" min="1" max="3" step="0.05" value={cropZoom} onChange={(e) => setCropZoom(Number(e.target.value))} /></label>
            <label>Horizontal <input type="range" min="-128" max="128" step="1" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} /></label>
            <label>Vertical <input type="range" min="-128" max="128" step="1" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} /></label>
            <div className="provider-profile__crop-actions">
              <button type="button" className="btn btn--secondary" onClick={closeCrop}>Annuler</button>
              <button type="button" className="btn btn--primary" onClick={() => void saveCroppedAvatar()} disabled={saving}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
