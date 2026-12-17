// Fiche publique d'un prestataire — design du prototype, données réelles.
// Aucune coordonnée personnelle n'est exposée : le contact passe par le parcours
// centralisé d'All Business (« Contacter ce prestataire »).
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, resolveApiUrl } from '../../api/client';
import { publicProvidersApi, type ProviderReview, type PublicProvider } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { useAvatarUrl } from '../../common/hooks/useAvatarUrl';
import {
  initials,
  providerCompany,
  providerJob,
  providerName,
  PublicFooter,
  PublicHeader,
} from './PublicShell';
import './presentation.css';

const AVAILABILITY_LABELS: Record<string, string> = {
  available: 'Disponible',
  busy: 'En mission',
  unavailable: 'Indisponible',
};

function stars(rating: number): string {
  return `${'★'.repeat(Math.max(0, Math.min(5, Math.round(rating))))}${'☆'.repeat(Math.max(0, 5 - Math.round(rating)))}`;
}

export function ProviderPublicPage() {
  const { publicId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const fromProfil = searchParams.get('from') === 'profil';
  const { user, status: authStatus } = useAuth();
  const [provider, setProvider] = useState<PublicProvider | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<ProviderReview[]>([]);
  const [reviewFormRating, setReviewFormRating] = useState(0);

  /* Le profil s'ouvre toujours à son DÉBUT : retour depuis « Souhaitez-vous contacter ce
     prestataire ? », « Retour à l'annuaire » ou « Voir d'autres profils » (consigne). */
  useEffect(() => { window.scrollTo(0, 0); }, [publicId]);
  const [reviewFormComment, setReviewFormComment] = useState('');
  const [reviewFormState, setReviewFormState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [reviewFormError, setReviewFormError] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  useEffect(() => { setPhotoFailed(false); setPhotoOpen(false); }, [publicId]);
  useEffect(() => {
    if (!photoOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPhotoOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoOpen]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    const request = fromProfil ? publicProvidersApi.preview() : publicProvidersApi.profile(publicId);
    request
      .then((data) => { if (!cancelled) setProvider(data); })
      .catch((err) => {
        if (cancelled) return;
        setProvider(null);
        setNotFound(err instanceof ApiError && err.status === 404);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [publicId, fromProfil]);

  useEffect(() => {
    let cancelled = false;
    publicProvidersApi
      .reviews(publicId)
      .then((data) => { if (!cancelled) setReviews(data.items); })
      .catch(() => { if (!cancelled) setReviews([]); });
    return () => { cancelled = true; };
  }, [publicId]);

  const reviewAverage = reviews.length > 0
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
    : null;

  const submitReview = async () => {
    if (reviewFormRating < 1) {
      setReviewFormError('Choisissez une note de 1 à 5 étoiles.');
      setReviewFormState('error');
      return;
    }
    setReviewFormState('sending');
    setReviewFormError('');
    try {
      await publicProvidersApi.addReview(publicId, {
        rating: reviewFormRating,
        comment: reviewFormComment.trim() || undefined,
      });
      const data = await publicProvidersApi.reviews(publicId);
      setReviews(data.items);
      setReviewFormState('sent');
    } catch (err) {
      setReviewFormState('error');
      setReviewFormError(
        err instanceof ApiError && err.message
          ? err.message
          : "Impossible de publier cet avis pour le moment.",
      );
    }
  };

  const name = provider ? providerName(provider) : '';
  const personName = provider ? `${provider.firstName ?? ''} ${provider.lastName ?? ''}`.trim() : '';
  const company = provider ? providerCompany(provider) : null;
  const ownAvatar = useAvatarUrl(fromProfil ? 'me' : null);
  // La prévisualisation affiche la même photo que la fiche publique ; la photo
  // privée du compte reste un repli si l'URL publique n'est pas disponible.
  const avatar = resolveApiUrl(provider?.avatarUrl ?? null) || ownAvatar;
  const location = provider ? [provider.zone, provider.city].filter(Boolean).join(', ') : '';
  const skills = provider
    ? [...provider.specialties.map((item) => item.name), ...provider.extraSkills]
    : [];
  const professional = provider?.professional;
  const achievements = professional?.achievements?.trim() || '';

  return (
    <div className="ab-pub">
      {!fromProfil ? <PublicHeader active="providers" /> : null}

      <main>
        <div className="ab-pub__wrap ab-profile">
          <Link className="ab-back-link" to={fromProfil ? '/profil' : '/professionnels'}>
            {fromProfil ? '← Retour au profil' : "← Retour à l'annuaire"}
          </Link>

          {loading ? <div className="ab-empty">Chargement du profil…</div> : null}

          {!loading && (notFound || !provider) ? (
            <div className="ab-empty">
              {fromProfil
                ? "Impossible d'afficher votre page publique pour le moment. Vérifiez que votre profil est complet, puis réessayez."
                : "Ce profil n'est pas disponible publiquement."}
              {!fromProfil ? (
                <div style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Link className="ab-btn ab-btn--primary" to="/professionnels">Voir l'annuaire</Link>
                  <Link className="ab-btn ab-btn--outline" to="/">Retour à l'accueil</Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {!loading && provider ? (
            <>
              <article className="ab-profile__hero">
                {avatar && !photoFailed ? (
                  <img className="ab-profile__photo ab-profile__photo--clickable" src={avatar} alt={`Photo de ${name}`} title="Agrandir la photo" onError={() => setPhotoFailed(true)} onClick={() => setPhotoOpen(true)} />
                ) : (
                  <span className="ab-profile__photo ab-profile__photo--fallback" aria-hidden="true">{initials(personName || name)}</span>
                )}
                <div>
                  <span className="ab-profile__label">PROFIL PROFESSIONNEL</span>
                  <h1>{name}</h1>
                  <div className="ab-profile__job">{providerJob(provider)}</div>
                  {location ? <div className="ab-profile__location">⌖ {location}</div> : null}
                  {company ? <div className="ab-profile__company">Entreprise : <b>{company}</b></div> : null}
                  <div className="ab-profile__rating">
                    <span className="ab-stars">{provider.kycStatus === 'approved' ? '✓' : '•'}</span>{' '}
                    {provider.kycStatus === 'approved' ? 'Profil vérifié' : 'Profil en cours de vérification'}
                    {professional?.availability ? ` · ${AVAILABILITY_LABELS[professional.availability] ?? professional.availability}` : ''}
                    {reviewAverage !== null ? (
                      <> · <span className="ab-stars">{stars(reviewAverage)}</span> {reviewAverage.toFixed(1).replace('.', ',')} ({reviews.length} avis)</>
                    ) : reviews.length > 0 ? (
                      <> · {reviews.length} avis client{reviews.length > 1 ? 's' : ''}</>
                    ) : null}
                  </div>
                  {provider.bio ? <p className="ab-profile__bio">{provider.bio}</p> : null}
                </div>
              </article>

              <div className="ab-profile__grid">
                <div className="ab-profile__main">
                  <h2>Présentation professionnelle</h2>
                  <p>
                    {provider.bio
                      || "Ce prestataire n'a pas encore renseigné de présentation détaillée. All Business peut vous accompagner pour préciser votre besoin."}
                  </p>
                  {professional?.specialty ? (
                    <p><b>Spécialité :</b> {professional.specialty}</p>
                  ) : null}
                  {professional?.domain ? (
                    <p><b>Domaine d'intervention :</b> {professional.domain}</p>
                  ) : null}
                  {provider.yearsExperience ? (
                    <p><b>Expérience :</b> {provider.yearsExperience} an{provider.yearsExperience > 1 ? 's' : ''} dans son domaine.</p>
                  ) : null}
                  {provider.serviceAreas.length > 0 ? (
                    <p><b>Zones d'intervention :</b> {provider.serviceAreas.join(', ')}.</p>
                  ) : null}

                  <h2 style={{ marginTop: 27 }}>Compétences et spécialités</h2>
                  {skills.length > 0 ? (
                    <div className="ab-tags">
                      {provider.specialties.map((item) => (
                        <span className="ab-tag" key={`s-${item.id}`}>
                          {item.sector ? <small>{item.sector}</small> : null}
                          {item.name}
                        </span>
                      ))}
                      {provider.extraSkills.map((skill) => (
                        <span className="ab-tag" key={`x-${skill}`}>{skill}</span>
                      ))}
                    </div>
                  ) : (
                    <p>Aucune spécialité renseignée pour le moment.</p>
                  )}

                  {(professional?.qualifications?.length || professional?.certifications?.length || professional?.trainings?.length) ? (
                    <>
                      <h2>Qualifications et certifications</h2>
                      <div className="ab-tags">
                        {[...(professional?.qualifications ?? []), ...(professional?.certifications ?? []), ...(professional?.trainings ?? [])]
                          .map((item, index) => <span className="ab-tag" key={`q-${index}`}>{item}</span>)}
                      </div>
                    </>
                  ) : null}

                  {(achievements || (professional?.experiences?.length ?? 0) > 0 || (provider.realizations?.length ?? 0) > 0) ? (
                    <>
                      <h2 style={{ marginTop: 27 }}>Réalisations</h2>
                      {achievements ? <p>{achievements}</p> : null}
                      {professional?.experiences?.length ? (
                        <ul style={{ color: '#777781', fontSize: 12, lineHeight: 1.9, paddingLeft: 18 }}>
                          {professional.experiences.map((item, index) => <li key={`e-${index}`}>{item}</li>)}
                        </ul>
                      ) : null}
                      {(provider.realizations?.length ?? 0) > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginTop: 12 }}>
                          {provider.realizations!.map((r) => (
                            <figure key={r.id} style={{ margin: 0 }}>
                              <img src={r.photoUrl} alt={r.title} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8 }} />
                              <figcaption style={{ fontSize: 12, marginTop: 4 }}><b>{r.title}</b>{r.description ? ` — ${r.description}` : ''}</figcaption>
                            </figure>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : null}

                  <h2 style={{ marginTop: 27 }}>Avis des clients</h2>
                  {reviews.length > 0 ? (
                    <>
                      {reviewAverage !== null ? (
                        <p><span className="ab-stars">{stars(reviewAverage)}</span> <b>{reviewAverage.toFixed(1).replace('.', ',')}/5</b> · {reviews.length} avis vérifié{reviews.length > 1 ? 's' : ''}</p>
                      ) : null}
                      {reviews.map((review) => (
                        <div className="ab-review" key={review.publicId}>
                          <b>{review.clientName}</b> <span className="ab-stars">{stars(review.rating)}</span>
                          {review.comment ? <p>{review.comment}</p> : null}
                          {review.providerReply ? (
                            <p style={{ marginLeft: 12, paddingLeft: 10, borderLeft: '2px solid #f0c5c5' }}>
                              <b>Réponse du prestataire :</b> {review.providerReply}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </>
                  ) : (
                    <p>
                      Les avis publiés sur All Business proviennent uniquement de missions réellement réalisées.
                      Ce prestataire n'a pas encore reçu d'avis public.
                    </p>
                  )}

                  {!fromProfil ? <h2 style={{ marginTop: 27 }}>Laisser un avis</h2> : null}
                  {!fromProfil && authStatus === 'authenticated' && user ? (
                    reviewFormState === 'sent' ? (
                      <div className="ab-note" role="status">Merci ! Votre avis a été publié.</div>
                    ) : (
                      <div>
                        {reviewFormState === 'error' && reviewFormError ? (
                          <div className="ab-error" role="alert">{reviewFormError}</div>
                        ) : null}
                        <div className="ab-field">
                          <label htmlFor="ab-review-rating">Votre note</label>
                          <div role="radiogroup" aria-label="Note" style={{ display: 'flex', gap: 4 }}>
                            {[1, 2, 3, 4, 5].map((value) => (
                              <button
                                key={value}
                                type="button"
                                role="radio"
                                aria-checked={reviewFormRating === value}
                                aria-label={`${value} étoile${value > 1 ? 's' : ''}`}
                                onClick={() => setReviewFormRating(reviewFormRating === value ? 0 : value)}
                                style={{
                                  background: 'none', border: 0, padding: '2px 4px', fontSize: 22,
                                  color: reviewFormRating >= value ? '#e4a126' : '#c9c9cf', cursor: 'pointer',
                                }}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="ab-field">
                          <label htmlFor="ab-review-comment">Commentaire (facultatif)</label>
                          <textarea
                            id="ab-review-comment"
                            rows={3}
                            maxLength={1000}
                            value={reviewFormComment}
                            onChange={(event) => setReviewFormComment(event.target.value)}
                            placeholder="Comment s'est déroulée la prestation ?"
                          />
                        </div>
                        <button
                          type="button"
                          className="ab-btn ab-btn--primary"
                          disabled={reviewFormState === 'sending'}
                          onClick={() => void submitReview()}
                        >
                          {reviewFormState === 'sending' ? 'Publication…' : 'Publier mon avis'}
                        </button>
                      </div>
                    )
                  ) : fromProfil ? null : (
                    <p>
                      Vous avez fait réaliser une mission par ce prestataire ?{' '}
                      <Link to={`/login?redirect=${encodeURIComponent(`/professionnels/${publicId}`)}`} className="ab-inline-link">
                        Connectez-vous
                      </Link>{' '}
                      pour publier un avis vérifié.
                    </p>
                  )}
                </div>

                {!fromProfil ? (
                <aside className="ab-profile__side">
                  <h2>Contacter ce prestataire</h2>
                  <p>
                    Vous souhaitez faire appel à ce professionnel ? Transmettez votre demande à All Business.
                    Notre équipe vous accompagne dans la prise en charge et le suivi de la prestation.
                  </p>
                  <Link className="ab-btn ab-btn--primary" to={`/contacter/${provider.publicId}`}>
                    Contacter ce prestataire
                  </Link>
                  <Link className="ab-btn ab-btn--outline" to="/professionnels" style={{ marginTop: 8 }}>
                    Voir d'autres profils
                  </Link>
                  <p className="ab-no-contact">
                    Les coordonnées personnelles du prestataire ne sont pas affichées publiquement.
                  </p>
                </aside>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </main>

      {!fromProfil ? <PublicFooter /> : null}

      {photoOpen && avatar && !photoFailed ? (
        <div className="ab-photo-modal" role="dialog" aria-modal="true" aria-label={`Photo de ${name}`} onClick={() => setPhotoOpen(false)}>
          <img src={avatar} alt={`Photo de ${name}`} onClick={(e) => e.stopPropagation()} />
          <button type="button" className="ab-photo-modal__close" aria-label="Fermer la photo" onClick={() => setPhotoOpen(false)}>X</button>
        </div>
      ) : null}
    </div>
  );
}
