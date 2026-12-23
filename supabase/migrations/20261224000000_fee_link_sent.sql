-- =====================================================================
-- Task 10: SMS / WhatsApp fee link.
-- Pichli migrations (dashboard tak) ke BAAD chalayein.
--
-- Staff parents ko link ek ek kar ke bhejta hai. link_sent_at se yaad
-- rehta hai ke kis challan ka link bheja ja chuka hai (null = abhi nahi).
-- App sirf yeh column badal sakti hai. RLS (sirf apna school) waise hi hai.
-- =====================================================================

alter table public.fee_invoices add column link_sent_at timestamptz;

grant update (link_sent_at) on public.fee_invoices to authenticated;
