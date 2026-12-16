DROP POLICY "Signed in users read config" ON public.game_config;

CREATE POLICY "Signed in users read public game settings"
ON public.game_config
FOR SELECT
TO authenticated
USING (
  key IN (
    'rarity_probabilities',
    'cultivation_rates',
    'evolution_costs',
    'difficulty',
    'store_prices',
    'base_upgrade'
  )
);