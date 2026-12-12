-- =====================================================================
-- SCÉNARIO 1 — Client particulier : demande + prise en charge + échange
-- =====================================================================
INSERT INTO service_requests
  (public_id, reference, client_user_id, category_id, title, description, location,
   desired_start_date, desired_end_date, constraints_text, budget_fcfa, contact_phone,
   status, assigned_agent_id)
SELECT 'REQ-SIM-001', 'REQ-SIM-001', @client, c.id,
       'Remise en état du tableau électrique — appartement Moungali',
       'Coupures répétées du tableau électrique et deux prises hors service dans le séjour. Le client souhaite un diagnostic complet, le remplacement des disjoncteurs défectueux et une attestation de conformité. Accès libre en journée, immeuble avec gardien.',
       'Brazzaville — Moungali, rue de la Paix, immeuble R+2',
       (CURRENT_DATE + INTERVAL '2 days'), (CURRENT_DATE + INTERVAL '4 days'),
       'Intervention possible entre 8 h et 16 h. Le client fournit les disjoncteurs neufs.',
       250000, '+242060000112', 'in_review', @agent
FROM service_categories c
WHERE c.slug = 'electricite'
  AND NOT EXISTS (SELECT 1 FROM service_requests WHERE public_id = 'REQ-SIM-001')
ON CONFLICT DO NOTHING;

INSERT INTO request_assignments (request_id, agent_id, assigned_by, note)
SELECT r.id, @agent, @agent, 'Prise en charge du dossier — qualification technique en cours'
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM request_assignments a WHERE a.request_id = r.id AND a.agent_id = @agent
  )
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, NULL, 'submitted', 'Demande créée depuis l’espace client particulier', @client
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM request_status_history h
    WHERE h.request_id = r.id AND h.to_status = 'submitted'
  )
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, 'submitted', 'in_review', 'Demande qualifiée par le centre d’appels et affectée à l’agent Daniel Ngoma', @agent
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM request_status_history h
    WHERE h.request_id = r.id AND h.to_status = 'in_review'
  )
ON CONFLICT DO NOTHING;

INSERT INTO conversations (public_id, subject, request_id, mission_id, created_by)
SELECT 'CV-SIM-001', 'Suivi de la demande REQ-SIM-001 — tableau électrique', r.id, NULL, @client
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-001'
  AND NOT EXISTS (SELECT 1 FROM conversations WHERE public_id = 'CV-SIM-001')
ON CONFLICT DO NOTHING;

INSERT INTO conversation_participants (conversation_id, user_id)
SELECT c.id, @client FROM conversations c WHERE c.public_id = 'CV-SIM-001'
ON CONFLICT DO NOTHING;

INSERT INTO conversation_participants (conversation_id, user_id)
SELECT c.id, @agent FROM conversations c WHERE c.public_id = 'CV-SIM-001'
ON CONFLICT DO NOTHING;

INSERT INTO messages (conversation_id, sender_id, body, is_internal)
SELECT c.id, @client,
       'Bonjour, le tableau électrique disjoncte plusieurs fois par jour. Pouvez-vous me confirmer qu’un agent a bien reçu ma demande et me donner le délai d’intervention ?',
       0
FROM conversations c
WHERE c.public_id = 'CV-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = @client
  );

INSERT INTO messages (conversation_id, sender_id, body, is_internal)
SELECT c.id, @agent,
       'Bonjour Madame Mukendi, votre demande REQ-SIM-001 est prise en charge. Un électricien agréé interviendra sous 48 h après validation du devis de 250 000 FCFA. Je reste votre interlocuteur pour toute question.',
       0
FROM conversations c
WHERE c.public_id = 'CV-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = @agent AND m.is_internal = 0
  );

INSERT INTO messages (conversation_id, sender_id, body, is_internal)
SELECT c.id, @agent,
       'Note interne : vérifier la disponibilité de l’électricien avant envoi de l’ordre de mission. Le client a transmis les photos des prises endommagées.',
       1
FROM conversations c
WHERE c.public_id = 'CV-SIM-001'
  AND NOT EXISTS (
    SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.is_internal = 1
  );

-- =====================================================================
-- SCÉNARIO 2 — Client entreprise : demande structure + retour visible
-- =====================================================================
INSERT INTO service_requests
  (public_id, reference, client_user_id, category_id, title, description, location,
   desired_start_date, desired_end_date, constraints_text, budget_fcfa, contact_phone,
   status, assigned_agent_id)
SELECT 'REQ-SIM-002', 'REQ-SIM-002', @entp, c.id,
       'Nettoyage de fin de chantier — siège BCG Services (3 niveaux)',
       'Nettoyage complet après travaux sur trois niveaux : dépoussiérage des cloisons, vitres intérieures, décapage des sols et évacuation des gravats légers. Le site dispose de l’eau et de l’électricité. Une équipe de quatre personnes est attendue.',
       'Pointe-Noire — Centre-ville, avenue Général de Gaulle',
       (CURRENT_DATE + INTERVAL '5 days'), (CURRENT_DATE + INTERVAL '7 days'),
       'Accès par le parking arrière. Prestataire assuré et déclaré exigé.',
       1200000, '+242060000108', 'assigned', @agent
FROM service_categories c
WHERE c.slug = 'menage'
  AND NOT EXISTS (SELECT 1 FROM service_requests WHERE public_id = 'REQ-SIM-002')
ON CONFLICT DO NOTHING;

INSERT INTO request_assignments (request_id, agent_id, assigned_by, note)
SELECT r.id, @agent, @agent, 'Dossier entreprise affecté au centre d’appels — devis transmis au client'
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-002'
  AND NOT EXISTS (
    SELECT 1 FROM request_assignments a WHERE a.request_id = r.id AND a.agent_id = @agent
  )
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, NULL, 'submitted', 'Demande déposée au nom de BCG Services SARL', @entp
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-002'
  AND NOT EXISTS (
    SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'submitted'
  )
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, 'submitted', 'assigned', 'Demande étudiée et affectée : devis de 1 200 000 FCFA communiqué à l’entreprise', @agent
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-002'
  AND NOT EXISTS (
    SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'assigned'
  )
ON CONFLICT DO NOTHING;

INSERT INTO conversations (public_id, subject, request_id, mission_id, created_by)
SELECT 'CV-SIM-002', 'Retour entreprise — nettoyage fin de chantier REQ-SIM-002', r.id, NULL, @agent
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-002'
  AND NOT EXISTS (SELECT 1 FROM conversations WHERE public_id = 'CV-SIM-002')
ON CONFLICT DO NOTHING;

INSERT INTO conversation_participants (conversation_id, user_id)
SELECT c.id, @entp FROM conversations c WHERE c.public_id = 'CV-SIM-002'
ON CONFLICT DO NOTHING;

INSERT INTO conversation_participants (conversation_id, user_id)
SELECT c.id, @agent FROM conversations c WHERE c.public_id = 'CV-SIM-002'
ON CONFLICT DO NOTHING;

INSERT INTO messages (conversation_id, sender_id, body, is_internal)
SELECT c.id, @agent,
       'Bonjour BCG Services, votre demande est validée. Le devis de 1 200 000 FCFA prévoit une équipe de quatre agents sur deux jours, assurance et déclaration du personnel incluses. Le devis signé est à retourner avant le ' ,
       0
FROM conversations c
WHERE c.public_id = 'CV-SIM-002'
  AND NOT EXISTS (
    SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = @agent
  );

INSERT INTO messages (conversation_id, sender_id, body, is_internal)
SELECT c.id, @entp,
       'Bonjour, nous confirmons le devis. Merci de prévoir une intervention le matin et de nous envoyer la liste des agents avant le chantier.',
       0
FROM conversations c
WHERE c.public_id = 'CV-SIM-002'
  AND NOT EXISTS (
    SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = @entp
  );

-- =====================================================================
-- SCÉNARIO 3 — Attribution et exécution d’une mission (ordre PDF)
-- Mission SANS acompte pour que le parcours prestataire → client soit
-- réalisable directement depuis les deux interfaces.
-- =====================================================================
INSERT INTO service_requests
  (public_id, reference, client_user_id, category_id, title, description, location,
   desired_start_date, desired_end_date, constraints_text, budget_fcfa, contact_phone,
   status, assigned_agent_id)
SELECT 'REQ-SIM-003', 'REQ-SIM-003', @client, c.id,
       'Réparation d’une fuite sous l’évier + pose d’un lave-vaisselle',
       'Fuite persistante sous l’évier de la cuisine et raccordement d’un lave-vaisselle neuf. Le client demande un diagnostic, le remplacement du siphon et la pose du flexible d’arrivée d’eau.',
       'Brazzaville — Poto-Poto, rue des Manguiers',
       (CURRENT_DATE + INTERVAL '1 days'), (CURRENT_DATE + INTERVAL '2 days'),
       'Intervention en matinée. Le lave-vaisselle est déjà livré sur place.',
       600000, '+242060000112', 'mission_created', @ops
FROM service_categories c
WHERE c.slug = 'plomberie'
  AND NOT EXISTS (SELECT 1 FROM service_requests WHERE public_id = 'REQ-SIM-003')
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, NULL, 'submitted', 'Demande créée depuis l’espace client particulier', @client
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'submitted')
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, 'submitted', 'mission_created', 'Ordre de mission préparé et envoyé au prestataire', @ops
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'mission_created')
ON CONFLICT DO NOTHING;

INSERT INTO missions
  (public_id, request_id, client_user_id, provider_user_id, category_id, title, description,
   location, start_date, end_date, currency, amount, deposit_amount, commission_rate_bp,
   status, started_at, end_submitted_at, auto_close_at, created_by)
SELECT 'MSI-SIM-003', r.id, @client, @prov, r.category_id, r.title, r.description,
       r.location, r.desired_start_date, r.desired_end_date, 'XAF', 600000, 0, 1000,
       'order_sent', NULL, NULL, NULL, @ops
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM missions WHERE public_id = 'MSI-SIM-003')
ON CONFLICT DO NOTHING;

INSERT INTO mission_orders (mission_id, version, content, sent_at, created_by)
SELECT m.id, 1,
       jsonb_build_object(
         'missionReference', 'MSI-SIM-003',
         'requestReference', 'REQ-SIM-003',
         'service', jsonb_build_object(
           'title', 'Réparation d’une fuite sous l’évier + pose d’un lave-vaisselle',
           'description', 'Diagnostic de la fuite, remplacement du siphon et raccordement du lave-vaisselle neuf. Preuves photos attendues avant et après intervention.'
         ),
         'location', 'Brazzaville — Poto-Poto, rue des Manguiers',
         'dates', jsonb_build_object('start', DATE_FORMAT((CURRENT_DATE + INTERVAL '1 days'), '%Y-%m-%d'), 'end', DATE_FORMAT((CURRENT_DATE + INTERVAL '2 days'), '%Y-%m-%d')),
         'amount', 600000,
         'depositAmount', 0,
         'commissionRatePct', 10,
         'providerNet', 540000,
         'paymentTerms', 'Règlement du solde après confirmation de l’exécution par le client.',
         'obligations', 'Intervention par un plombier qualifié, photos avant/après, garantie 30 jours sur la pose.',
         'startConditions', 'Accès au logement en matinée, lave-vaisselle disponible sur place.',
         'closureConditions', 'Confirmation du client après réception des preuves d’exécution.',
         'incidentTerms', 'Tout imprévu doit être signalé dans la messagerie du dossier sous 24 h.'
       ),
       NOW(), @ops
FROM missions m
WHERE m.public_id = 'MSI-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM mission_orders o WHERE o.mission_id = m.id AND o.version = 1)
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'draft_order', 'order_sent', 'Ordre de mission envoyé au prestataire par le responsable des opérations', @ops
FROM missions m
WHERE m.public_id = 'MSI-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'order_sent')
ON CONFLICT DO NOTHING;

INSERT INTO payment_schedules (mission_id, label, kind, amount, due_date, trigger_condition, amount_paid, status)
SELECT m.id, 'Solde après exécution', 'balance', 600000, m.end_date, 'on_completion', 0, 'pending'
FROM missions m
WHERE m.public_id = 'MSI-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM payment_schedules s WHERE s.mission_id = m.id AND s.kind = 'balance')
ON CONFLICT DO NOTHING;

INSERT INTO conversations (public_id, subject, request_id, mission_id, created_by)
SELECT 'CV-SIM-003', 'Mission MSI-SIM-003 — consignes d’intervention', r.id, m.id, @ops
FROM missions m JOIN service_requests r ON r.id = m.request_id
WHERE m.public_id = 'MSI-SIM-003'
  AND NOT EXISTS (SELECT 1 FROM conversations WHERE public_id = 'CV-SIM-003')
ON CONFLICT DO NOTHING;

INSERT INTO conversation_participants (conversation_id, user_id)
SELECT c.id, u.id FROM conversations c
JOIN users u ON u.email IN ('client@allbusiness', 'prestataire@allbusiness', 'resp.operation@allbusiness')
WHERE c.public_id = 'CV-SIM-003'
ON CONFLICT DO NOTHING;

-- =====================================================================
-- SCÉNARIO 4 — Paiement 700 000 FCFA, commission 20 %, reversement 560 000
-- Mission clôturée avec deux paiements confirmés, commissions et reçus.
-- =====================================================================
INSERT INTO service_requests
  (public_id, reference, client_user_id, category_id, title, description, location,
   desired_start_date, desired_end_date, constraints_text, budget_fcfa, contact_phone,
   status, assigned_agent_id)
SELECT 'REQ-SIM-004', 'REQ-SIM-004', @entp, c.id,
       'Installation électrique d’un open space — BCG Services',
       'Mise en conformité et extension du réseau électrique d’un open space de 120 m² : huit prises supplémentaires, deux circuits dédiés et remplacement du tableau secondaire. Mission réalisée avec preuves et réception par l’entreprise.',
       'Pointe-Noire — Centre-ville, avenue Général de Gaulle',
       (CURRENT_DATE - INTERVAL '15 days'), (CURRENT_DATE - INTERVAL '8 days'),
       'Travaux hors heures d’ouverture. Attestation de conformité exigée.',
       700000, '+242060000108', 'closed', @agent
FROM service_categories c
WHERE c.slug = 'electricite'
  AND NOT EXISTS (SELECT 1 FROM service_requests WHERE public_id = 'REQ-SIM-004')
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, NULL, 'submitted', 'Demande déposée au nom de BCG Services SARL', @entp
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'submitted')
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, 'submitted', 'mission_created', 'Ordre de mission préparé par le centre d’appels — commission ALL BUSINESS fixée à 20 %', @agent
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'mission_created')
ON CONFLICT DO NOTHING;

INSERT INTO request_status_history (request_id, from_status, to_status, reason, actor_id)
SELECT r.id, 'mission_created', 'closed', 'Prestation réceptionnée, solde réglé et dossier clôturé', @admin
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM request_status_history h WHERE h.request_id = r.id AND h.to_status = 'closed')
ON CONFLICT DO NOTHING;

INSERT INTO missions
  (public_id, request_id, client_user_id, provider_user_id, category_id, title, description,
   location, start_date, end_date, currency, amount, deposit_amount, commission_rate_bp,
   status, started_at, end_submitted_at, auto_close_at, client_confirmed_at, completed_at, closed_at, created_by)
SELECT 'MSI-SIM-004', r.id, @entp, @prov, r.category_id, r.title, r.description,
       r.location, r.desired_start_date, r.desired_end_date, 'XAF', 700000, 210000, 2000,
       'closed',
       (NOW() - INTERVAL '14 days'), (NOW() - INTERVAL '9 days'),
       (NOW() + INTERVAL '3 days'), (NOW() - INTERVAL '8 days'),
       (NOW() - INTERVAL '8 days'), (NOW() - INTERVAL '7 days'), @agent
FROM service_requests r
WHERE r.public_id = 'REQ-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM missions WHERE public_id = 'MSI-SIM-004')
ON CONFLICT DO NOTHING;

INSERT INTO mission_orders (mission_id, version, content, sent_at, created_by)
SELECT m.id, 1,
       jsonb_build_object(
         'missionReference', 'MSI-SIM-004',
         'requestReference', 'REQ-SIM-004',
         'service', jsonb_build_object(
           'title', 'Installation électrique d’un open space — BCG Services',
           'description', 'Huit prises supplémentaires, deux circuits dédiés et remplacement du tableau secondaire. Attestation de conformité remise au client.'
         ),
         'location', 'Pointe-Noire — Centre-ville, avenue Général de Gaulle',
         'dates', jsonb_build_object('start', DATE_FORMAT((CURRENT_DATE - INTERVAL '15 days'), '%Y-%m-%d'), 'end', DATE_FORMAT((CURRENT_DATE - INTERVAL '8 days'), '%Y-%m-%d')),
         'amount', 700000,
         'depositAmount', 210000,
         'commissionRatePct', 20,
         'providerNet', 560000,
         'paymentTerms', 'Acompte de 30 % à l’acceptation, solde après confirmation de l’entreprise.',
         'obligations', 'Personnel habilité, attestation de conformité, photos des tableaux avant/après.',
         'startConditions', 'Acompte confirmé et accès au site hors heures d’ouverture.',
         'closureConditions', 'Réception écrite du client et versement du solde.',
         'incidentTerms', 'Signalement immédiat via la messagerie du dossier.'
       ),
       (NOW() - INTERVAL '15 days'), @agent
FROM missions m
WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_orders o WHERE o.mission_id = m.id AND o.version = 1)
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'draft_order', 'order_sent', 'Ordre de mission transmis au prestataire', @agent
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'order_sent')
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'order_sent', 'accepted', 'Mission acceptée par le prestataire', @prov
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'accepted')
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'accepted', 'in_progress', 'Démarrage de la prestation signalé', @prov
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'in_progress')
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'in_progress', 'evidence_submitted', 'Preuves d’exécution déposées (photos et attestation)', @prov
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'evidence_submitted')
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'evidence_submitted', 'completed', 'Exécution confirmée par le client entreprise', @entp
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'completed')
ON CONFLICT DO NOTHING;

INSERT INTO mission_status_history (mission_id, from_status, to_status, reason, actor_id)
SELECT m.id, 'completed', 'closed', 'Dossier clôturé après règlement du solde', @admin
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_status_history h WHERE h.mission_id = m.id AND h.to_status = 'closed')
ON CONFLICT DO NOTHING;

INSERT INTO mission_evidences (mission_id, kind, note, created_by)
SELECT m.id, 'start_note', 'Démarrage confirmé sur site à 18 h 30.', @prov
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_evidences e WHERE e.mission_id = m.id AND e.kind = 'start_note')
ON CONFLICT DO NOTHING;

INSERT INTO mission_evidences (mission_id, kind, note, created_by)
SELECT m.id, 'end_proof', 'Tableaux avant/après photographiés, attestation de conformité signée et remise au client.', @prov
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM mission_evidences e WHERE e.mission_id = m.id AND e.kind = 'end_proof')
ON CONFLICT DO NOTHING;

INSERT INTO payment_schedules (mission_id, label, kind, amount, due_date, trigger_condition, amount_paid, status)
SELECT m.id, 'Acompte 30 %', 'deposit', 210000, (CURRENT_DATE - INTERVAL '14 days'), 'before_start', 210000, 'paid'
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM payment_schedules s WHERE s.mission_id = m.id AND s.kind = 'deposit')
ON CONFLICT DO NOTHING;

INSERT INTO payment_schedules (mission_id, label, kind, amount, due_date, trigger_condition, amount_paid, status)
SELECT m.id, 'Solde 70 %', 'balance', 490000, (CURRENT_DATE - INTERVAL '8 days'), 'on_completion', 490000, 'paid'
FROM missions m WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM payment_schedules s WHERE s.mission_id = m.id AND s.kind = 'balance')
ON CONFLICT DO NOTHING;

INSERT INTO payments
  (public_id, mission_id, schedule_id, payer_user_id, beneficiary, beneficiary_user_id, amount,
   method, external_reference, status, confirmation_mode, confirmed_at, confirmed_by, registered_by)
SELECT 'PAY-SIM-004-DEP', m.id, s.id, @entp, 'platform', NULL, 210000,
       'mtn_momo', 'SIMUL-MTN-SIM004-DEP', 'confirmed', 'manual',
       (NOW() - INTERVAL '14 days'), @fin, @admin
FROM missions m JOIN payment_schedules s ON s.mission_id = m.id AND s.kind = 'deposit'
WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM payments WHERE public_id = 'PAY-SIM-004-DEP')
ON CONFLICT DO NOTHING;

INSERT INTO payments
  (public_id, mission_id, schedule_id, payer_user_id, beneficiary, beneficiary_user_id, amount,
   method, external_reference, status, confirmation_mode, confirmed_at, confirmed_by, registered_by)
SELECT 'PAY-SIM-004-SOL', m.id, s.id, @entp, 'platform', NULL, 490000,
       'bank_transfer', 'SIMUL-BNK-SIM004-SOL', 'confirmed', 'manual',
       (NOW() - INTERVAL '8 days'), @fin, @admin
FROM missions m JOIN payment_schedules s ON s.mission_id = m.id AND s.kind = 'balance'
WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM payments WHERE public_id = 'PAY-SIM-004-SOL')
ON CONFLICT DO NOTHING;

INSERT INTO commissions (payment_id, mission_id, rate_bp, amount, kind)
SELECT p.id, p.mission_id, 2000, 42000, 'charge'
FROM payments p WHERE p.public_id = 'PAY-SIM-004-DEP'
  AND NOT EXISTS (SELECT 1 FROM commissions c WHERE c.payment_id = p.id AND c.kind = 'charge')
ON CONFLICT DO NOTHING;

INSERT INTO commissions (payment_id, mission_id, rate_bp, amount, kind)
SELECT p.id, p.mission_id, 2000, 98000, 'charge'
FROM payments p WHERE p.public_id = 'PAY-SIM-004-SOL'
  AND NOT EXISTS (SELECT 1 FROM commissions c WHERE c.payment_id = p.id AND c.kind = 'charge')
ON CONFLICT DO NOTHING;

INSERT INTO receipts (reference, type, status, content, mission_id, payment_id, issued_at, issued_by)
SELECT 'REC-SIM-004-DEP', 'PAY', 'issued',
       jsonb_build_object(
         'missionReference', 'MSI-SIM-004',
         'requestReference', 'REQ-SIM-004',
         'service', 'Installation électrique d’un open space — BCG Services',
         'amount', 210000,
         'currency', 'XAF',
         'method', 'MTN Mobile Money (simulation)',
         'externalReference', 'SIMUL-MTN-SIM004-DEP',
         'commissionRetained', 42000,
         'netPaid', 168000,
         'client', 'BCG Services SARL',
         'provider', 'Atelier Papy — plomberie & électricité',
         'issuedAt', DATE_FORMAT((NOW() - INTERVAL '14 days'), '%Y-%m-%d %H:%i:%s')
       ),
       m.id, p.id, (NOW() - INTERVAL '14 days'), 'resp.financier@allbusiness'
FROM payments p JOIN missions m ON m.id = p.mission_id
WHERE p.public_id = 'PAY-SIM-004-DEP'
  AND NOT EXISTS (SELECT 1 FROM receipts WHERE reference = 'REC-SIM-004-DEP')
ON CONFLICT DO NOTHING;

INSERT INTO receipts (reference, type, status, content, mission_id, payment_id, issued_at, issued_by)
SELECT 'REC-SIM-004-SOL', 'PAY', 'issued',
       jsonb_build_object(
         'missionReference', 'MSI-SIM-004',
         'requestReference', 'REQ-SIM-004',
         'service', 'Installation électrique d’un open space — BCG Services',
         'amount', 490000,
         'currency', 'XAF',
         'method', 'Virement bancaire (simulation)',
         'externalReference', 'SIMUL-BNK-SIM004-SOL',
         'commissionRetained', 98000,
         'netPaid', 392000,
         'client', 'BCG Services SARL',
         'provider', 'Atelier Papy — plomberie & électricité',
         'issuedAt', DATE_FORMAT((NOW() - INTERVAL '8 days'), '%Y-%m-%d %H:%i:%s')
       ),
       m.id, p.id, (NOW() - INTERVAL '8 days'), 'resp.financier@allbusiness'
FROM payments p JOIN missions m ON m.id = p.mission_id
WHERE p.public_id = 'PAY-SIM-004-SOL'
  AND NOT EXISTS (SELECT 1 FROM receipts WHERE reference = 'REC-SIM-004-SOL')
ON CONFLICT DO NOTHING;

INSERT INTO payouts
  (public_id, mission_id, provider_user_id, amount, commission_amount, method,
   external_reference, status, prepared_by, validated_by, paid_at)
SELECT 'PO-SIM-004', m.id, @prov, 560000, 140000, 'mtn_momo',
       'SIMUL-PO-SIM004', 'paid', @admin, @fin, (NOW() - INTERVAL '7 days')
FROM missions m
WHERE m.public_id = 'MSI-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM payouts WHERE public_id = 'PO-SIM-004')
ON CONFLICT DO NOTHING;

INSERT INTO receipts (reference, type, status, content, mission_id, payout_id, issued_at, issued_by)
SELECT 'REC-SIM-004-PO', 'PAY', 'issued',
       jsonb_build_object(
         'missionReference', 'MSI-SIM-004',
         'payoutReference', 'PO-SIM-004',
         'amount', 560000,
         'currency', 'XAF',
         'method', 'MTN Mobile Money (simulation)',
         'commissionRetained', 140000,
         'netPaid', 560000,
         'provider', 'Atelier Papy — plomberie & électricité',
         'issuedAt', DATE_FORMAT((NOW() - INTERVAL '7 days'), '%Y-%m-%d %H:%i:%s')
       ),
       m.id, po.id, (NOW() - INTERVAL '7 days'), 'resp.financier@allbusiness'
FROM payouts po JOIN missions m ON m.id = po.mission_id
WHERE po.public_id = 'PO-SIM-004'
  AND NOT EXISTS (SELECT 1 FROM receipts WHERE reference = 'REC-SIM-004-PO')
ON CONFLICT DO NOTHING;

-- =====================================================================
-- SCÉNARIO 5 — Vendeur : demande de publication → examen → annonce
-- Le produit P-SIM-005 part en « pending_review » ; l’administrateur
-- l’approuve depuis /publications, le vendeur le retrouve publié.
-- =====================================================================
INSERT INTO products
  (public_id, owner_user_id, category_id, name, description, image_url, price_fcfa,
   promo_price_fcfa, ownership, status)
SELECT 'P-SIM-005', @vend, c.id,
       'Lot de cravates en soie — collection 2026',
       'Coffret de trois cravates en soie (bleu marine, bordeaux, vert profond), finition main, vendues avec pochette assortie. Idéal pour cérémonies et usage professionnel.',
       '/img/produits/cravate.svg', 18000, 15000, 'shop', 'pending_review'
FROM service_categories c
WHERE c.slug = 'mode-couture'
  AND NOT EXISTS (SELECT 1 FROM products WHERE public_id = 'P-SIM-005')
ON CONFLICT DO NOTHING;

-- =====================================================================
-- Notifications : chaque acteur retrouve les alertes de SON scénario.
-- =====================================================================
INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @client, 'request.assigned', 'in_app',
       'Votre demande est prise en charge',
       'REQ-SIM-001 a été qualifiée et affectée à Daniel Ngoma (centre d’appels). Vous pouvez échanger dans la messagerie du dossier.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @client AND n.event = 'request.assigned'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @agent, 'request.assigned', 'in_app',
       'Nouvelle demande affectée',
       'Le client particulier Chloé Mukendi vous a été affecté pour REQ-SIM-001 (budget 250 000 FCFA).',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @agent AND n.event = 'request.assigned'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @entp, 'request.company_update', 'in_app',
       'Retour sur votre demande entreprise',
       'REQ-SIM-002 : devis de 1 200 000 FCFA validé, dossier affecté au centre d’appels. Le détail est dans la messagerie du dossier.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @entp AND n.event = 'request.company_update'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @prov, 'mission.order_sent', 'in_app',
       'Nouvel ordre de mission',
       'Ordre MSI-SIM-003 à examiner : réparation de fuite et pose d’un lave-vaisselle. Montant 600 000 FCFA, commission ALL BUSINESS 10 %.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @prov AND n.event = 'mission.order_sent'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @client, 'mission.order_sent', 'in_app',
       'Ordre de mission émis',
       'Votre ordre de mission MSI-SIM-003 a été envoyé au prestataire. Téléchargez le PDF depuis le dossier mission.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @client AND n.event = 'mission.order_sent'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @entp, 'mission.completed', 'in_app',
       'Mission MSI-SIM-004 réceptionnée',
       'Paiement de 700 000 FCFA confirmé : 140 000 FCFA de commission ALL BUSINESS et 560 000 FCFA reversés au prestataire.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @entp AND n.event = 'mission.completed'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @prov, 'payout.paid', 'in_app',
       'Reversement exécuté',
       'Reversement PO-SIM-004 de 560 000 FCFA exécuté pour la mission MSI-SIM-004 (commission 140 000 FCFA retenue).',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @prov AND n.event = 'payout.paid'
);

INSERT INTO notifications (user_id, event, channel, title, body, status, sent_at)
SELECT @vend, 'product.submitted', 'in_app',
       'Publication en attente de validation',
       'Votre annonce « Lot de cravates en soie — collection 2026 » (P-SIM-005) a été déposée. Elle sera visible après validation de l’administrateur principal.',
       'delivered', NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM notifications n WHERE n.user_id = @vend AND n.event = 'product.submitted'
);
