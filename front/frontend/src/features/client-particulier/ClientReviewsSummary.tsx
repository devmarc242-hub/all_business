// Résumé des avis du client affiché dans son profil.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, Star } from 'lucide-react';
import { productsApi, type ProductReview } from '../../api/endpoints';
import { CAlert, CPanel, CSpinner, errorMessage, formatDate } from './client-ui';

function Stars({ value }: { value: number }) {
  return (
    <span className="cp-review-stars" aria-label={`Note ${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={13} fill={n <= value ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

export function ClientReviewsSummary({ reviewsPath }: { reviewsPath: string }) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    productsApi.reviewsMine()
      .then((list) => { if (active) setReviews(Array.isArray(list) ? list : []); })
      .catch((err) => { if (active) setError(errorMessage(err, 'Avis indisponibles.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const count = reviews.length;
  const average = count ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / count : 0;
  const latest = [...reviews].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 3);

  return (
    <CPanel
      title="Mes avis"
      subtitle="Vos notes et commentaires sur les produits commandés."
      action={<Link className="cp-btn cp-btn--secondary cp-btn--sm" to={reviewsPath}>Voir mes avis</Link>}
    >
      {loading ? <CSpinner label="Chargement des avis…" /> : error ? (
        <CAlert kind="error">{error}</CAlert>
      ) : count === 0 ? (
        <div className="cp-reviews-empty">
          <span className="cp-reviews-empty__icon"><MessageSquareText size={18} /></span>
          <div>
            <strong>Aucun avis déposé</strong>
            <p className="cp-hint">Après une commande livrée, vous pourrez noter le produit et partager votre expérience.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="cp-reviews-summary">
            <div className="cp-reviews-summary__score">
              <strong>{average.toFixed(1)}</strong>
              <Stars value={Math.round(average)} />
              <span className="cp-hint">sur 5</span>
            </div>
            <div className="cp-reviews-summary__meta">
              <strong>{count} avis {count > 1 ? 'publiés' : 'publié'}</strong>
              <span className="cp-hint">Dernière activité : {formatDate(latest[0]?.createdAt)}</span>
            </div>
            <Link className="cp-btn cp-btn--primary cp-btn--sm" to={reviewsPath}>Gérer mes avis</Link>
          </div>
          <div className="cp-reviews-list">
            {latest.map((review) => (
              <article key={review.publicId} className="cp-review-item">
                <header>
                  <div>
                    <strong>{review.productName || 'Produit'}</strong>
                    <span className="cp-hint">{review.sellerName ? `Vendeur : ${review.sellerName}` : 'Vendeur'} · {formatDate(review.createdAt)}</span>
                  </div>
                  <div className="cp-review-item__side">
                    <Stars value={Number(review.rating) || 0} />
                    <span className="cp-badge cp-badge--info">{review.status === 'published' ? 'Publié' : review.status === 'pending_review' ? 'En attente' : 'Avis'}</span>
                  </div>
                </header>
                <p>{review.comment || 'Aucun commentaire.'}</p>
                {review.vendorReply ? (
                  <div className="cp-review-reply">
                    <strong>Réponse du vendeur</strong>
                    <span>{review.vendorReply}</span>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </>
      )}
    </CPanel>
  );
}
